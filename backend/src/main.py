import json

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from lib.image_processing.controller import process_image

app = FastAPI(title="ProjectS API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ImageProcessRequest(BaseModel):
    imageBase64: str
    processName: str
    arguments: list[str] = Field(default_factory=list)


class ImageProcessResponse(BaseModel):
    condition: str
    imageBase64: str
    processName: str


@app.post("/imageProcess", response_model=ImageProcessResponse)
async def image_process(request: ImageProcessRequest):
    arguments = {}
    if request.processName == "binarize" and request.arguments:
        try:
            arguments["threshold"] = int(request.arguments[0])
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="threshold must be an integer") from exc

    try:
        response = process_image(
            {
                "imageBase64": request.imageBase64,
                "processName": request.processName,
                "arguments": arguments,
            }
        )
        return json.loads(response)
    except (ValueError, TypeError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
