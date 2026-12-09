from fastapi import FastAPI

app = FastAPI(title="ProjectS API")

@app.get("/printHello")
async def printHello(name: str) -> str:
    return f"{name}!!"
