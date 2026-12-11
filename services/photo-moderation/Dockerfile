FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PHOTO_MODERATION_BIND=0.0.0.0
WORKDIR /service
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && useradd --system --uid 10001 moderator
COPY server.py policy.py ./
USER 10001
EXPOSE 8181
CMD ["python", "server.py"]
