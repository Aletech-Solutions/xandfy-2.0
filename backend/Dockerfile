FROM python:3.11-slim

WORKDIR /app

# Install system dependencies for yt-dlp and audio processing
# FFmpeg is required by yt-dlp for audio processing
RUN apt-get update && apt-get install -y \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements first for better caching
COPY requirements.txt .
COPY test_requirements.txt .

# Install Python dependencies
RUN pip install --no-cache-dir -r requirements.txt
RUN pip install --no-cache-dir -r test_requirements.txt

# Verify yt-dlp installation
RUN yt-dlp --version

# spotDL (Spotify links -> metadata + YouTube Music match) lives in its own
# venv: it pins fastapi/uvicorn/pydantic versions that would clash with the app.
RUN python -m venv /opt/spotdl && /opt/spotdl/bin/pip install --no-cache-dir "spotdl==4.6.0" \
    && ln -s /opt/spotdl/bin/spotdl /usr/local/bin/spotdl && spotdl --version

# Copy application code
COPY . .

# Make entrypoint script executable
RUN chmod +x entrypoint.sh

# Create directories for data with proper permissions
RUN mkdir -p /app/music_files /app/data && \
    chmod -R 777 /app/music_files /app/data

# Expose port
EXPOSE 8000

# Use entrypoint script that runs migrations
ENTRYPOINT ["./entrypoint.sh"]
