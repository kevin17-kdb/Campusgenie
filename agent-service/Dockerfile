FROM python:3.12-slim
WORKDIR /app
ENV BIND=0.0.0.0
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend ./backend
COPY agent-service/api.py ./agent-service/api.py
CMD ["python","agent-service/api.py"]
