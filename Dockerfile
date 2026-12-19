# Build the React/shadcn frontend
FROM node:22-alpine AS frontend-build

RUN corepack enable
WORKDIR /app/frontend

COPY frontend/package.json frontend/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY frontend/ ./
RUN pnpm build

# Python runtime
FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
COPY --from=frontend-build /app/static ./static

RUN mkdir -p /data

ENV DATA_DIR=/data

EXPOSE 8080

CMD ["python", "web_app.py"]
