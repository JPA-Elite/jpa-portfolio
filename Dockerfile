# for render services
FROM python:3.11-slim@sha256:07d4824036af339fa1b6ef769cc99d9c10a141769538b52b3b597c84f7a7b535 AS runtime

# Set the working directory to /app
WORKDIR /app

# Apply available base image security updates
RUN apt-get update -qq \
      && apt-get -y upgrade \
      && apt-get clean \
      && rm -rf /var/lib/apt/lists/*

# Refresh packaging tooling so the image's packaged wheel/jaraco-context copies are not vulnerable
RUN python -m pip install --no-cache-dir --upgrade pip setuptools wheel

# Create and activate virtual environment
RUN python -m venv /app/.venv
ENV PATH="/app/.venv/bin:$PATH"
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

# Refresh packaging tooling so the virtualenv's bundled copies are not the vulnerable versions
RUN pip install --no-cache-dir --upgrade pip setuptools wheel

# Copy only requirements first to leverage Docker cache
COPY ./app/requirements.txt /app/

# Install dependencies inside the venv
RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of the app
COPY . /app

# Local live-reload image used by compose.dev.yaml
FROM runtime AS dev
RUN apt-get update -qq \
      && apt-get install -y --no-install-recommends \
      nodejs \
      npm \
      && apt-get clean \
      && rm -rf /var/lib/apt/lists/*
COPY ./package.json ./package-lock.json /app/
COPY ./vite.config.mjs /app/
RUN npm ci --no-audit --no-fund

# Build frontend assets in a throwaway stage
FROM node:22-bookworm AS assets
WORKDIR /build
COPY ./package.json ./package-lock.json ./
COPY ./vite.config.mjs ./
COPY ./scripts ./scripts
COPY ./app ./app
RUN ln -sf /usr/bin/python3 /usr/local/bin/python \
      && npm ci --no-audit --no-fund \
      && npm run build:frontend

# Production image: runtime plus compiled assets
FROM runtime AS app
COPY --from=assets /build/app/dist/frontend /app/app/dist/frontend

# Serve built frontend assets + templates by default
ENV FRONTEND_DIST=1
ENV FRONTEND_DIST_TEMPLATES=1

# Expose the port
EXPOSE 8080

# IMPORTANT: bind to :$PORT (Cloud Run injects PORT=8080)
CMD ["sh", "-c", "gunicorn --bind :$PORT --workers 2 --threads 4 --timeout 30 --graceful-timeout 30 --keep-alive 5 app.app:app"]
