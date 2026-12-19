from contextlib import asynccontextmanager
import logging
from uuid import uuid4
import os
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import JSONResponse

from routers import health_router, previous_router, api_v1_router

logger = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("API Docs     : http://localhost:8000/docs")
    logger.info("Health Check : http://localhost:8000/health")
    yield


def create_app() -> FastAPI:
    app = FastAPI(
        title="画像処理学習教材ツール API",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=os.getenv(
        "CORS_ORIGINS", "http://localhost:5173"
        ).split(","),
        allow_methods=["*"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
        expose_headers=["X-Request-ID"],
    )

    @app.middleware("http")
    async def request_id_middleware(request: Request, call_next):
        request_id = request.headers.get("X-Request-ID") or str(uuid4())
        request.state.request_id = request_id
        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        logger.info("request_id=%s method=%s path=%s status=%s", request_id, request.method, request.url.path, response.status_code)
        return response

    @app.exception_handler(HTTPException)
    async def http_error_handler(request: Request, exc: HTTPException):
        detail = exc.detail
        if isinstance(detail, dict) and "code" in detail and "message" in detail:
            error = {
                "code": detail["code"],
                "message": detail["message"],
                "details": detail.get("details", {}),
                "requestId": getattr(request.state, "request_id", None),
            }
            return JSONResponse(
                status_code=exc.status_code,
                content={"error": error},
                headers=exc.headers,
            )
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": detail},
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(request: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=422,
            content={
                "error": {
                    "code": "INVALID_WORKFLOW",
                    "message": "Request data is invalid",
                    "details": {"reason": "PARAM_TYPE_MISMATCH"},
                    "requestId": getattr(request.state, "request_id", None),
                }
            },
        )

    app.include_router(health_router)
    # 現行のルータ
    app.include_router(previous_router)

    app.include_router(api_v1_router)

    return app


app = create_app()
