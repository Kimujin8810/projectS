from fastapi import FastAPI, HTTPException
from lib.imageprocessing import contoroller

app = FastAPI(title="ProjectS API")

@app.get("/ImageProcessing")
async def printHello(name: str) -> str:
    value = contoroller.contorll(name)  #想定としている動き
    return 
