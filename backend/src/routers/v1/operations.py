"""Operation metadata exposed to the frontend block editor."""

from fastapi import APIRouter
from typing import Any

from .operation_definitions import list_operations as get_operation_definitions

router = APIRouter(prefix="/operations", tags=["operations"])


@router.get("")
def list_operations() -> dict[str, list[dict[str, Any]]]:
    """Return supported operations and their block-editor metadata."""
    return {"operations": get_operation_definitions()}


__all__ = ["router"]
