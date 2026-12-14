"""Workspace CRUD endpoints backed by Firestore."""

import os
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query, Response, status
from pydantic import BaseModel, ConfigDict, Field

from lib.firebase.errors import DocumentNotFoundError, RevisionConflictError
from lib.firebase.workspace_repository import (
    create_workspace,
    delete_workspace,
    get_workspace_for_user,
    list_workspaces,
    update_workspace,
)

router = APIRouter(prefix="/workspaces", tags=["workspaces"])

# All unauthenticated local requests share this development owner.
LOCAL_DEVELOPMENT_UID = os.getenv("LOCAL_DEVELOPMENT_UID", "local-dev")


class WorkspaceCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=2000)
    graph: dict[str, Any]
    layout: dict[str, Any] = Field(default_factory=dict)


class WorkspaceUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    revision: int = Field(ge=1)
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    visibility: Literal["private", "public"] | None = None
    graph: dict[str, Any] | None = None
    layout: dict[str, Any] | None = None


def _raise_api_error(status_code: int, code: str, message: str, details: dict | None = None):
    raise HTTPException(
        status_code=status_code,
        detail={"code": code, "message": message, "details": details or {}},
    )


def _repository_error(exc: Exception) -> None:
    if isinstance(exc, DocumentNotFoundError):
        _raise_api_error(404, "NOT_FOUND", "Workspace not found")
    if isinstance(exc, RevisionConflictError):
        _raise_api_error(409, "REVISION_CONFLICT", str(exc), {"currentRevision": exc.current_revision})
    if isinstance(exc, ValueError):
        _raise_api_error(422, "INVALID_REQUEST", str(exc))
    raise exc


@router.post("", status_code=status.HTTP_201_CREATED)
def create_workspace_endpoint(body: WorkspaceCreate):
    uid = LOCAL_DEVELOPMENT_UID
    try:
        workspace_id = create_workspace(
            body.title,
            body.graph,
            body.layout,
            owner_uid=uid,
            description=body.description,
        )
        return get_workspace_for_user(workspace_id, requester_uid=uid)
    except (ValueError, DocumentNotFoundError, RevisionConflictError) as exc:
        _repository_error(exc)


@router.get("")
def list_workspaces_endpoint(
    scope: Literal["mine", "public"] = Query(default="mine"),
    limit: int = Query(default=20, ge=1, le=100),
    cursor: str | None = None,
):
    uid = LOCAL_DEVELOPMENT_UID
    try:
        return list_workspaces(requester_uid=uid, scope=scope, page_size=limit, cursor=cursor)
    except ValueError as exc:
        _repository_error(exc)


@router.get("/{workspace_id}")
def get_workspace_endpoint(workspace_id: str):
    uid = LOCAL_DEVELOPMENT_UID
    try:
        workspace = get_workspace_for_user(workspace_id, requester_uid=uid)
    except ValueError as exc:
        _repository_error(exc)
    if workspace is None:
        _raise_api_error(404, "NOT_FOUND", "Workspace not found")
    return workspace


@router.patch("/{workspace_id}")
def update_workspace_endpoint(
    workspace_id: str,
    body: WorkspaceUpdate,
):
    uid = LOCAL_DEVELOPMENT_UID
    changes = body.model_dump(exclude={"revision"}, exclude_unset=True)
    try:
        return update_workspace(
            workspace_id,
            requester_uid=uid,
            expected_revision=body.revision,
            **changes,
        )
    except (ValueError, DocumentNotFoundError, RevisionConflictError) as exc:
        _repository_error(exc)


@router.delete("/{workspace_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_workspace_endpoint(
    workspace_id: str,
    response: Response,
) -> None:
    uid = LOCAL_DEVELOPMENT_UID
    try:
        delete_workspace(workspace_id, requester_uid=uid)
    except (ValueError, DocumentNotFoundError) as exc:
        _repository_error(exc)
    response.status_code = status.HTTP_204_NO_CONTENT
