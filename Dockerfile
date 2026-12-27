FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1
ENV PIP_NO_CACHE_DIR=1

WORKDIR /app
RUN mkdir -p /app/data

# Install system dependencies (no build-essential — all wheels are prebuilt)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    fonts-dejavu \
    fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements first for layer caching
COPY requirements.txt .
COPY vendor/ ./vendor/
RUN pip install --no-cache-dir -r requirements.txt

# The first import compiles for almost a minute: do it here, not while a user waits
RUN python -c "import rembg"

# Copy project files
COPY . .

# Run the bot
CMD ["python", "src/bot.py"]
