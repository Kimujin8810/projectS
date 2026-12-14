from .health import router as health_router
from .image_processing import router as previous_router
from .v1 import router as api_v1_router

__all__ = ["health_router", "previous_router", "api_v1_router"]
