from fastapi import APIRouter

from . import modules, operations, sessions, workspaces

router = APIRouter(prefix="/api/v1")
router.include_router(operations.router)
router.include_router(sessions.router)
router.include_router(workspaces.router)
router.include_router(modules.router)

__all__ = ["router"]
