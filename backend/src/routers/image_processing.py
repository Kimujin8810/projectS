# src/routers/image_processing.py
import base64
from types import SimpleNamespace

import cv2
import numpy as np

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from lib.image_processing.controller import processImage

router = APIRouter(tags=["image-processing"])


class ImageProcessRequest(BaseModel):
    imageBase64: str
    processName: str
    arguments: list[str] = Field(default_factory=list)


class ImageProcessResponse(BaseModel):
    condition: str
    imageBase64: str
    processName: str


@router.post("/imageProcess", response_model=ImageProcessResponse)
async def image_process(request: ImageProcessRequest) -> ImageProcessResponse:
    arguments = {}

    if request.processName == "binarize" and request.arguments:
        try:
            arguments["threshold"] = int(request.arguments[0])
        except ValueError as exc:
            raise HTTPException(
                status_code=422,
                detail="threshold must be an integer",
            ) from exc

    try:
        encoded_image = request.imageBase64.split(",", 1)[-1]
        image_bytes = base64.b64decode(encoded_image, validate=True)
        image = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_UNCHANGED)
        if image is None:
            raise ValueError("imageBase64 does not contain a valid image")
        success, processed_image, process_name = processImage(
            SimpleNamespace(
                image=image,
                operation=request.processName,
                arguments=arguments,
            )
        )
        if not success or processed_image is None:
            raise ValueError(f"Image processing failed: {process_name}")
        encoded_success, encoded_result = cv2.imencode(".png", processed_image)
        if not encoded_success:
            raise RuntimeError("Could not encode processed image")
        result_base64 = base64.b64encode(encoded_result.tobytes()).decode("ascii")
        return ImageProcessResponse(
            condition="success",
            imageBase64=f"data:image/png;base64,{result_base64}",
            processName=process_name,
        )
    except (ValueError, TypeError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
