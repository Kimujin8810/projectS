"""Module CRUD endpoints backed by Firestore."""

import os
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query, Response, status
from pydantic import BaseModel, ConfigDict, Field

from lib.firebase.errors import DocumentNotFoundError, RevisionConflictError
from lib.firebase.module_repository import (
    create_module,
    delete_module,
    get_module_for_user,
    list_modules,
    update_module,
)

router = APIRouter(prefix="/modules", tags=["modules"])
LOCAL_DEVELOPMENT_UID = os.getenv("LOCAL_DEVELOPMENT_UID", "local-dev")


class ModuleCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=2000)
    graph: dict[str, Any]
    interface: dict[str, Any]


class ModuleUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    revision: int = Field(ge=1)
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    visibility: Literal["private", "public"] | None = None
    graph: dict[str, Any] | None = None
    interface: dict[str, Any] | None = None


def _fail(status_code: int, code: str, message: str, details: dict | None = None) -> None:
    raise HTTPException(
        status_code=status_code,
        detail={"code": code, "message": message, "details": details or {}},
    )


def _handle_repository_error(exc: Exception) -> None:
    if isinstance(exc, DocumentNotFoundError):
        _fail(404, "NOT_FOUND", "Module not found")
    if isinstance(exc, RevisionConflictError):
        _fail(
            409,
            "REVISION_CONFLICT",
            str(exc),
            {"currentRevision": exc.current_revision},
        )
    if isinstance(exc, ValueError):
        _fail(422, "INVALID_REQUEST", str(exc))
    raise exc


@router.post("", status_code=status.HTTP_201_CREATED)
def create_module_endpoint(body: ModuleCreate):
    uid = LOCAL_DEVELOPMENT_UID
    try:
        module_id = create_module(
            body.title,
            body.graph,
            body.interface,
            owner_uid=uid,
            description=body.description,
        )
        module = get_module_for_user(module_id, requester_uid=uid)
    except (ValueError, DocumentNotFoundError, RevisionConflictError) as exc:
        _handle_repository_error(exc)
    if module is None:
        _fail(404, "NOT_FOUND", "Module not found")
    return module


@router.get("")
def list_modules_endpoint(
    scope: Literal["mine", "public"] = Query(default="mine"),
    limit: int = Query(default=20, ge=1, le=100),
    cursor: str | None = None,
):
    uid = LOCAL_DEVELOPMENT_UID
    try:
        return list_modules(requester_uid=uid, scope=scope, page_size=limit, cursor=cursor)
    except ValueError as exc:
        _handle_repository_error(exc)


@router.get("/{module_id}")
def get_module_endpoint(module_id: str):
    uid = LOCAL_DEVELOPMENT_UID
    try:
        module = get_module_for_user(module_id, requester_uid=uid)
    except ValueError as exc:
        _handle_repository_error(exc)
    if module is None:
        _fail(404, "NOT_FOUND", "Module not found")
    return module


@router.patch("/{module_id}")
def update_module_endpoint(
    module_id: str,
    body: ModuleUpdate,
):
    uid = LOCAL_DEVELOPMENT_UID
    changes = body.model_dump(exclude={"revision"}, exclude_unset=True)
    try:
        return update_module(
            module_id,
            requester_uid=uid,
            expected_revision=body.revision,
            **changes,
        )
    except (ValueError, DocumentNotFoundError, RevisionConflictError) as exc:
        _handle_repository_error(exc)


@router.delete("/{module_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_module_endpoint(
    module_id: str,
    response: Response,
) -> None:
    uid = LOCAL_DEVELOPMENT_UID
    try:
        delete_module(module_id, requester_uid=uid)
    except (ValueError, DocumentNotFoundError) as exc:
        _handle_repository_error(exc)
    response.status_code = status.HTTP_204_NO_CONTENT
