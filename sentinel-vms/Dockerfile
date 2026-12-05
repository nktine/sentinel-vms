ARG BUILD_FROM=ghcr.io/home-assistant/base:3.24
FROM ${BUILD_FROM}
ARG BUILD_VERSION

ENV SENTINEL_VERSION=${BUILD_VERSION} \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

RUN apk add --no-cache python3 py3-pip ffmpeg tzdata curl e2fsprogs \
    && python3 -m pip install --no-cache-dir --break-system-packages \
       fastapi==0.115.12 uvicorn==0.34.2 pydantic==2.11.4 websockets==13.1

WORKDIR /app
COPY app/ ./app/
RUN mkdir -p /data/live /data/recordings \
    && chmod 700 /data

EXPOSE 8099
CMD ["python3", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8099"]
