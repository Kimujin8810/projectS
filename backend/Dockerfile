FROM python:3.11-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
PYTHONUNBUFFERED=1
WORKDIR /app
RUN pip install --no-cache-dir uv
COPY pyproject.toml uv.lock README.md ./
COPY src ./src
RUN uv sync --frozen --no-dev
EXPOSE 10000
CMD ["sh", "-c", "exec uv run --frozen --no-sync uvicorn main:app \
--app-dir src --host 0.0.0.0 --port ${PORT:-10000} --workers 1"]