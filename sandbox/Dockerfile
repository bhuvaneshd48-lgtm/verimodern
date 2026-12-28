FROM python:3.11-slim

# Install gcc (includes gcov) for compiling legacy C and measuring real branch coverage
RUN apt-get update \
    && apt-get install -y --no-install-recommends gcc libc6-dev \
    && rm -rf /var/lib/apt/lists/*

# Create unprivileged sandbox user (UID 1000, GID 1000)
RUN groupadd -g 1000 sandboxuser \
    && useradd -m -u 1000 -g 1000 -s /usr/sbin/nologin sandboxuser

WORKDIR /runner
COPY fuzzer.py /runner/fuzzer.py
COPY verify_batch.py /runner/verify_batch.py
COPY in_container_exec.py /runner/in_container_exec.py

# NOTE: /input is mounted read-only (:ro) at runtime.
# verify_batch.py MUST copy the C source files into writable /work (tmpfs)
# before compiling with `gcc -O0 --coverage` so .gcno/.gcda coverage files
# never fail on read-only filesystem permissions.
RUN mkdir -p /input /work && chown -R 1000:1000 /runner /work

USER 1000:1000

CMD ["python3", "/runner/verify_batch.py"]
