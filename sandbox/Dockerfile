FROM python:3.11-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends gcc libc6-dev \
    && rm -rf /var/lib/apt/lists/* \
    && pip install --no-cache-dir hypothesis

RUN groupadd -g 1000 sandboxuser \
    && useradd -m -u 1000 -g 1000 -s /usr/sbin/nologin sandboxuser

WORKDIR /app
COPY in_container_exec.py /app/in_container_exec.py

RUN mkdir -p /input /work \
    && chown -R sandboxuser:sandboxuser /app /work

USER sandboxuser

CMD ["python3", "/app/in_container_exec.py"]
