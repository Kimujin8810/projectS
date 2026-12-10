from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Any
import base64
import cv2
import numpy as np

app = FastAPI(title="ProjectS API")

#@app.get("/printHello")
#async def printHello(name: str) -> str:
#    return f"{name}!!"

@app.get("/ImageProcessing")
async def printHello(name: str) -> str:
    return f"{name}!!"
