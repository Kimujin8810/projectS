"""Session and render endpoints for API v1."""

import json
from types import SimpleNamespace
from typing import Any, Literal
from uuid import uuid4

import cv2
import numpy as np
from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, Field
from starlette.datastructures import UploadFile
from starlette.responses import Response

from lib.image_processing.controller import processImage
from .operation_definitions import get_operation
from services.session_store import (
    SessionData,
    SessionStoreFullError,
    session_store,
    StoredImage,
    StoredRender,
)

router = APIRouter(prefix="/sessions", tags=["sessions"])

MAX_FILE_BYTES = 10 * 1024 * 1024
MAX_SESSION_BYTES = 25 * 1024 * 1024
MAX_IMAGE_PIXELS = 25_000_000
MAX_PREVIEW_NODES = 10
IMAGE_SIGNATURES = {
    b"\x89PNG\r\n\x1a\n": ("image/png", ".png"),
    b"\xff\xd8\xff": ("image/jpeg", ".jpg"),
    b"BM": ("image/bmp", ".bmp"),
}


class SessionCreated(BaseModel):
    session_id: str = Field(serialization_alias="sessionId")


class RenderRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    seq: int = Field(ge=1)
    mode: Literal["preview", "full"]
    params_by_node: dict[str, dict[str, Any]] = Field(default_factory=dict, alias="paramsByNode")
    preview_node_ids: list[str] = Field(default_factory=list, alias="previewNodeIds")


class RenderFile(BaseModel):
    id: str
    kind: Literal["output", "preview"]
    node_id: str | None = Field(default=None, serialization_alias="nodeId")
    mime_type: str = Field(serialization_alias="mimeType")
    file_name: str = Field(serialization_alias="fileName")


class RenderResponse(BaseModel):
    seq: int
    render_id: str = Field(serialization_alias="renderId")
    warnings: list[dict[str, Any]] = Field(default_factory=list)
    files: list[RenderFile]


def _fail(
    status_code: int,
    code: str,
    message: str,
    reason: str | None = None,
) -> None:
    detail: dict[str, Any] = {"code": code, "message": message}
    if reason:
        detail["details"] = {"reason": reason}
    raise HTTPException(status_code=status_code, detail=detail)


def _decode_upload(data: bytes, field: str) -> StoredImage:
    image_format = next(
        (value for signature, value in IMAGE_SIGNATURES.items() if data.startswith(signature)),
        None,
    )
    if image_format is None:
        _fail(415, "UNSUPPORTED_MEDIA_TYPE", f"{field} must be PNG, JPEG, or BMP")

    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_UNCHANGED)
    if image is None:
        _fail(422, "INVALID_WORKFLOW", f"{field} is a corrupt image", "CORRUPT_IMAGE")
    if image.shape[0] * image.shape[1] > MAX_IMAGE_PIXELS:
        _fail(413, "PAYLOAD_TOO_LARGE", f"{field} exceeds the pixel limit")
    if len(image.shape) == 3 and image.shape[2] not in (3, 4):
        _fail(422, "INVALID_WORKFLOW", f"{field} has an unsupported color format", "CORRUPT_IMAGE")
    mime_type, extension = image_format
    return StoredImage(data=data, mime_type=mime_type, extension=extension)


async def _read_create_request(request: Request) -> tuple[dict[str, Any], dict[str, StoredImage]]:
    try:
        async with request.form(
            max_files=32,
            max_fields=64,
            max_part_size=MAX_SESSION_BYTES,
        ) as form:
            raw_request = form.get("request")
            if not isinstance(raw_request, str):
                _fail(422, "INVALID_WORKFLOW", "Multipart field 'request' is required")
            try:
                payload = json.loads(raw_request)
            except json.JSONDecodeError as exc:
                _fail(422, "INVALID_WORKFLOW", f"request is invalid JSON: {exc.msg}")

            if not isinstance(payload, dict):
                _fail(422, "INVALID_WORKFLOW", "request must be a JSON object")
            workflow = payload.get("workflow")
            inputs = payload.get("inputs")
            if (
                not isinstance(workflow, dict)
                or not isinstance(workflow.get("nodes"), list)
                or not isinstance(workflow.get("edges"), list)
                or not isinstance(inputs, dict)
            ):
                _fail(422, "INVALID_WORKFLOW", "request must include workflow.nodes, workflow.edges, and inputs")

            images: dict[str, StoredImage] = {}
            total_size = 0
            for node_id, input_spec in inputs.items():
                if not isinstance(input_spec, dict):
                    _fail(422, "INVALID_WORKFLOW", f"Input '{node_id}' must be an object")
                if input_spec.get("kind") == "lesson":
                    _fail(422, "INVALID_WORKFLOW", "Lesson catalog inputs are not implemented yet")
                if input_spec.get("kind") != "upload":
                    _fail(422, "INVALID_WORKFLOW", f"Input '{node_id}' has an unknown kind")

                field_name = input_spec.get("field")
                if not isinstance(field_name, str) or not field_name:
                    _fail(422, "INVALID_WORKFLOW", f"Input '{node_id}' has no upload field")
                upload = form.get(field_name)
                if not isinstance(upload, UploadFile):
                    _fail(422, "INVALID_WORKFLOW", f"Upload field '{field_name}' is missing")
                data = await upload.read(MAX_FILE_BYTES + 1)
                if len(data) > MAX_FILE_BYTES:
                    _fail(413, "PAYLOAD_TOO_LARGE", f"Upload '{field_name}' exceeds 10 MiB")
                total_size += len(data)
                if total_size > MAX_SESSION_BYTES:
                    _fail(413, "PAYLOAD_TOO_LARGE", "Total session uploads exceed 25 MiB")
                images[node_id] = _decode_upload(data, field_name)

            if not images:
                _fail(422, "INVALID_WORKFLOW", "At least one uploaded input image is required")
            return {"workflow": workflow, "inputs": inputs}, images
    except HTTPException:
        raise
    except Exception as exc:
        _fail(422, "INVALID_WORKFLOW", f"Invalid multipart request: {exc}")


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=SessionCreated,
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                "multipart/form-data": {
                    "schema": {
                        "type": "object",
                        "required": ["request"],
                        "properties": {
                            "request": {"type": "string", "description": "workflowとinputsを含むJSON文字列"},
                            "file_a": {"type": "string", "format": "binary", "description": "inputsでfieldに指定した画像"},
                        },
                    }
                }
            },
        }
    },
)
async def create_session(request: Request) -> SessionCreated:
    payload, images = await _read_create_request(request)
    _validate_workflow(payload["workflow"], images)
    session_id = str(uuid4())
    try:
        session_store.create(
            SessionData(
                session_id=session_id,
                workflow=payload["workflow"],
                inputs=images,
            )
        )
    except SessionStoreFullError as exc:
        _fail(429, "TOO_MANY_REQUESTS", str(exc))
    return SessionCreated(session_id=session_id)


def _port_node_id(ref: Any) -> str:
    if not isinstance(ref, str) or "." not in ref:
        _fail(422, "INVALID_WORKFLOW", f"Invalid port reference: {ref}", "PORT_NOT_FOUND")
    node_id, port_id = ref.split(".", 1)
    if not node_id or not port_id:
        _fail(422, "INVALID_WORKFLOW", f"Invalid port reference: {ref}", "PORT_NOT_FOUND")
    return node_id


def _validate_operation_params(node_id: str, params: Any, operation_type: str) -> None:
    if not isinstance(params, dict):
        _fail(422, "INVALID_WORKFLOW", f"Node '{node_id}' params must be an object", "PARAM_TYPE_MISMATCH")
    operation = get_operation(operation_type)
    if operation is None:
        _fail(422, "INVALID_WORKFLOW", f"Unknown operation: {operation_type}", "UNKNOWN_OPERATION")
    for name, value in params.items():
        spec = operation.params.get(name)
        if spec is None:
            _fail(422, "INVALID_WORKFLOW", f"Unknown parameter '{name}' for node '{node_id}'", "PARAM_TYPE_MISMATCH")
        parameter_type = spec.get("type")
        valid_type = {
            "integer": lambda item: isinstance(item, int) and not isinstance(item, bool),
            "number": lambda item: isinstance(item, (int, float)) and not isinstance(item, bool),
            "boolean": lambda item: isinstance(item, bool),
            "string": lambda item: isinstance(item, str),
        }.get(parameter_type, lambda item: True)
        if not valid_type(value):
            _fail(422, "INVALID_WORKFLOW", f"Parameter '{name}' must be {parameter_type}", "PARAM_TYPE_MISMATCH")
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            if "min" in spec and value < spec["min"]:
                _fail(422, "INVALID_WORKFLOW", f"Parameter '{name}' must be at least {spec['min']}", "PARAM_OUT_OF_RANGE")
            if "max" in spec and value > spec["max"]:
                _fail(422, "INVALID_WORKFLOW", f"Parameter '{name}' must be at most {spec['max']}", "PARAM_OUT_OF_RANGE")


def _validate_workflow(workflow: dict[str, Any], images: dict[str, StoredImage]) -> None:
    nodes = workflow.get("nodes")
    edges = workflow.get("edges")
    if not isinstance(nodes, list) or not isinstance(edges, list):
        _fail(422, "INVALID_WORKFLOW", "workflow.nodes and workflow.edges must be arrays")

    by_id: dict[str, dict[str, Any]] = {}
    for node in nodes:
        if not isinstance(node, dict) or not isinstance(node.get("id"), str):
            _fail(422, "INVALID_WORKFLOW", "Each workflow node requires a string id")
        if node["id"] in by_id:
            _fail(422, "INVALID_WORKFLOW", f"Duplicate node id: {node['id']}")
        by_id[node["id"]] = node
    if not by_id:
        _fail(422, "INVALID_WORKFLOW", "Workflow must contain at least one node")
    if not set(images).issubset(by_id):
        _fail(422, "INVALID_WORKFLOW", "An uploaded input does not match a workflow node")

    incoming: dict[str, list[str]] = {node_id: [] for node_id in by_id}
    outgoing: dict[str, list[str]] = {node_id: [] for node_id in by_id}
    for edge in edges:
        if not isinstance(edge, dict):
            _fail(422, "INVALID_WORKFLOW", "Each workflow edge must be an object")
        source_ref = edge.get("from")
        target_ref = edge.get("to")
        source = _port_node_id(source_ref)
        target = _port_node_id(target_ref)
        if source not in by_id or target not in by_id:
            _fail(422, "INVALID_WORKFLOW", "Edge references an unknown node", "PORT_NOT_FOUND")
        source_port = source_ref.split(".", 1)[1]
        target_port = target_ref.split(".", 1)[1]
        if source in images:
            valid_outputs = {"image"}
        else:
            source_type = by_id[source].get("type")
            source_operation = get_operation(source_type) if isinstance(source_type, str) else None
            valid_outputs = {port["id"] for port in source_operation.outputs} if source_operation else set()
        target_type = by_id[target].get("type")
        target_operation = get_operation(target_type) if isinstance(target_type, str) else None
        valid_inputs = {port["id"] for port in target_operation.inputs} if target_operation else set()
        if source_port not in valid_outputs or target_port not in valid_inputs:
            _fail(422, "INVALID_WORKFLOW", "Edge references an unknown port", "PORT_NOT_FOUND")
        outgoing[source].append(target)
        incoming[target].append(source)

    degrees = {node_id: len(incoming[node_id]) for node_id in by_id}
    ready = [node_id for node_id, degree in degrees.items() if degree == 0]
    visited: list[str] = []
    while ready:
        node_id = ready.pop(0)
        visited.append(node_id)
        for target in outgoing[node_id]:
            degrees[target] -= 1
            if degrees[target] == 0:
                ready.append(target)
    if len(visited) != len(by_id):
        _fail(422, "INVALID_WORKFLOW", "Workflow contains a cycle", "CYCLE_DETECTED")

    for node_id, node in by_id.items():
        if node_id in images:
            continue
        if len(incoming[node_id]) != 1:
            _fail(422, "INVALID_WORKFLOW", f"Node '{node_id}' must have exactly one image input", "PORT_NOT_FOUND")
        operation_type = node.get("type")
        operation = get_operation(operation_type) if isinstance(operation_type, str) else None
        if operation is None:
            _fail(422, "INVALID_WORKFLOW", f"Unknown operation: {operation_type}", "UNKNOWN_OPERATION")
        params = node.get("params", {})
        _validate_operation_params(node_id, params, operation_type)

    output = workflow.get("output")
    if not isinstance(output, dict):
        _fail(422, "INVALID_WORKFLOW", "workflow.output is required")
    output_node_id = _port_node_id(output.get("source"))
    if output_node_id not in by_id:
        _fail(422, "INVALID_WORKFLOW", "Output references an unknown node", "PORT_NOT_FOUND")
    format_source_id = output.get("formatSourceInputId")
    if format_source_id is not None and format_source_id not in images:
        _fail(422, "INVALID_WORKFLOW", "formatSourceInputId must identify an uploaded input", "PORT_NOT_FOUND")


def _run_workflow(
    session: SessionData,
    params_by_node: dict[str, dict[str, Any]],
) -> tuple[dict[str, np.ndarray], str]:
    workflow = session.workflow
    nodes = workflow["nodes"]
    edges = workflow["edges"]
    by_id: dict[str, dict[str, Any]] = {}
    for node in nodes:
        if not isinstance(node, dict) or not isinstance(node.get("id"), str):
            _fail(422, "INVALID_WORKFLOW", "Each workflow node requires a string id")
        if node["id"] in by_id:
            _fail(422, "INVALID_WORKFLOW", f"Duplicate node id: {node['id']}")
        by_id[node["id"]] = node

    incoming: dict[str, list[str]] = {node_id: [] for node_id in by_id}
    outgoing: dict[str, list[str]] = {node_id: [] for node_id in by_id}
    for edge in edges:
        if not isinstance(edge, dict):
            _fail(422, "INVALID_WORKFLOW", "Each workflow edge must be an object")
        source = _port_node_id(edge.get("from"))
        target = _port_node_id(edge.get("to"))
        if source not in by_id or target not in by_id:
            _fail(422, "INVALID_WORKFLOW", "Edge references an unknown node", "PORT_NOT_FOUND")
        outgoing[source].append(target)
        incoming[target].append(source)

    degrees = {node_id: len(incoming[node_id]) for node_id in by_id}
    ready = [node_id for node_id, degree in degrees.items() if degree == 0]
    order: list[str] = []
    while ready:
        node_id = ready.pop(0)
        order.append(node_id)
        for target in outgoing[node_id]:
            degrees[target] -= 1
            if degrees[target] == 0:
                ready.append(target)
    if len(order) != len(by_id):
        _fail(422, "INVALID_WORKFLOW", "Workflow contains a cycle", "CYCLE_DETECTED")

    results: dict[str, np.ndarray] = {}
    for node_id, stored_image in session.inputs.items():
        image = cv2.imdecode(np.frombuffer(stored_image.data, np.uint8), cv2.IMREAD_UNCHANGED)
        if image is None:
            _fail(422, "INVALID_WORKFLOW", "Stored input image is corrupt", "CORRUPT_IMAGE")
        if len(image.shape) == 3 and image.shape[2] == 4:
            image = cv2.cvtColor(image, cv2.COLOR_BGRA2BGR)
        results[node_id] = image

    for node_id in order:
        if node_id in session.inputs:
            continue
        sources = incoming[node_id]
        if len(sources) != 1 or sources[0] not in results:
            _fail(422, "INVALID_WORKFLOW", f"Node '{node_id}' must have one available image input", "PORT_NOT_FOUND")
        node = by_id[node_id]
        operation = node.get("type")
        node_params = node.get("params", {})
        if not isinstance(node_params, dict):
            _fail(422, "INVALID_WORKFLOW", f"Node '{node_id}' params must be an object", "PARAM_TYPE_MISMATCH")
        params = {**node_params, **params_by_node.get(node_id, {})}
        if not isinstance(operation, str):
            _fail(422, "INVALID_WORKFLOW", f"Unknown operation: {operation}", "UNKNOWN_OPERATION")
        definition = get_operation(operation)
        if definition is None:
            _fail(422, "INVALID_WORKFLOW", f"Unknown operation: {operation}", "UNKNOWN_OPERATION")
        _validate_operation_params(node_id, params, operation)
        try:
            success, processed_image, _ = processImage(
                SimpleNamespace(
                    image=results[sources[0]].copy(),
                    operation=definition.controller_operation,
                    arguments=params,
                )
            )
            if not success or processed_image is None:
                _fail(422, "INVALID_WORKFLOW", f"Operation '{operation}' failed")
            results[node_id] = processed_image
        except ValueError as exc:
            _fail(422, "INVALID_WORKFLOW", str(exc), "PARAM_OUT_OF_RANGE")

    output = workflow.get("output")
    if not isinstance(output, dict):
        _fail(422, "INVALID_WORKFLOW", "workflow.output is required")
    output_node_id = _port_node_id(output.get("source"))
    if output_node_id not in results:
        _fail(422, "INVALID_WORKFLOW", "Output node is unavailable", "PORT_NOT_FOUND")
    format_image = session.inputs.get(output.get("formatSourceInputId"))
    return results, format_image.extension if format_image else ".png"


def _encode(image: np.ndarray, extension: str) -> bytes:
    success, encoded = cv2.imencode(extension, image)
    if not success:
        _fail(500, "INTERNAL_ERROR", "Could not encode render image")
    return encoded.tobytes()


def _preview(image: np.ndarray) -> np.ndarray:
    height, width = image.shape[:2]
    scale = min(1.0, 512 / max(height, width))
    if scale >= 1.0:
        return image
    return cv2.resize(image, (round(width * scale), round(height * scale)), interpolation=cv2.INTER_AREA)


@router.post("/{sid}/renders", response_model=RenderResponse, response_model_by_alias=True)
def create_render(sid: str, body: RenderRequest) -> RenderResponse:
    session = session_store.get(sid)
    if session is None:
        _fail(404, "NOT_FOUND", "Session was not found or has expired")
    if len(body.preview_node_ids) > MAX_PREVIEW_NODES:
        _fail(422, "INVALID_WORKFLOW", f"At most {MAX_PREVIEW_NODES} preview nodes are allowed")

    results, extension = _run_workflow(session, body.params_by_node)
    output_node_id = _port_node_id(session.workflow["output"].get("source"))
    render_id = uuid4().hex
    stored_files: dict[str, StoredRender] = {}
    response_files: list[RenderFile] = []

    output = results[output_node_id]
    if body.mode == "preview":
        output = _preview(output)
        extension = ".png"
    output_mime = {".png": "image/png", ".bmp": "image/bmp", ".jpg": "image/jpeg"}.get(extension, "image/jpeg")
    output_file = _encode(output, extension)
    stored_files["output"] = StoredRender(output_file, output_mime, f"output{extension}")
    response_files.append(RenderFile(id="output", kind="output", mime_type=output_mime, file_name=f"output{extension}"))

    if body.mode == "preview":
        for node_id in body.preview_node_ids:
            if node_id not in results:
                _fail(422, "INVALID_WORKFLOW", f"Unknown preview node: {node_id}", "PORT_NOT_FOUND")
            file_id = uuid4().hex
            file_name = f"preview-{len(response_files)}.png"
            data = _encode(_preview(results[node_id]), ".png")
            stored_files[file_id] = StoredRender(data, "image/png", file_name)
            response_files.append(RenderFile(
                id=file_id,
                kind="preview",
                node_id=node_id,
                mime_type="image/png",
                file_name=file_name,
            ))

    try:
        session_store.add_render(sid, render_id, stored_files)
    except KeyError:
        _fail(404, "NOT_FOUND", "Session was not found or has expired")
    except SessionStoreFullError as exc:
        _fail(429, "TOO_MANY_REQUESTS", str(exc))

    return RenderResponse(seq=body.seq, render_id=render_id, files=response_files)


@router.get("/{sid}/renders/{rid}/files/{fid}")
def get_render_file(sid: str, rid: str, fid: str) -> Response:
    stored_file = session_store.get_render_file(sid, rid, fid)
    if stored_file is None:
        _fail(404, "NOT_FOUND", "Render file was not found or has expired")
    return Response(
        content=stored_file.data,
        media_type=stored_file.mime_type,
        headers={
            "Cache-Control": "no-store",
            "Content-Disposition": f'inline; filename="{stored_file.file_name}"',
        },
    )


@router.delete("/{sid}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(sid: str) -> Response:
    if not session_store.delete(sid):
        _fail(404, "NOT_FOUND", "Session was not found or has expired")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
