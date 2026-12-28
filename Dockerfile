FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY client/package*.json ./client/
COPY server/package*.json ./server/
RUN npm ci --prefix client && npm ci --omit=dev --prefix server
COPY client/ ./client/
RUN npm run build --prefix client

FROM python:3.12-slim-bookworm
ENV PYTHONUNBUFFERED=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 RAYON_NUM_THREADS=1 ANONYMIZED_TELEMETRY=False MALLOC_ARENA_MAX=2 PORT=7860 BIND=127.0.0.1 NODE_ENV=production
WORKDIR /app
COPY --from=build /usr/local/bin/node /usr/local/bin/node
COPY backend/requirements.txt .
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 libgomp1 ca-certificates && rm -rf /var/lib/apt/lists/* && pip install --no-cache-dir -r requirements.txt && node --version && useradd -m -u 1000 campus
COPY --from=build /app/client/dist ./client/dist
COPY --from=build /app/server/node_modules ./server/node_modules
COPY server/ ./server/
COPY backend/ ./backend/
COPY agent-service/api.py ./agent-service/api.py
COPY scripts/serve.py ./scripts/serve.py
ENV HOME=/home/campus
USER campus
EXPOSE 7860
CMD ["python","scripts/serve.py"]
