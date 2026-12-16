# Dasbor Streamlit untuk VPS: service "dashboard" di docker-compose.yml, disajikan di /analitik.
# Build context: folder data-science. Hanya file di whitelist data-science/.dockerignore yang ikut,
# jadi .env (salt, path Excel) dan Excel mentah tidak pernah masuk image.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /app

COPY dashboard/requirements.txt dashboard/requirements.txt
RUN pip install -r dashboard/requirements.txt

COPY src ./src
COPY dashboard/app.py ./dashboard/app.py
COPY data/clean ./data/clean
COPY reports/validasi_data.md ./reports/validasi_data.md

RUN useradd --system --uid 10001 app
USER app

EXPOSE 8501
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://localhost:8501/analitik/_stcore/health', timeout=4)"]

CMD ["streamlit", "run", "dashboard/app.py", \
     "--server.port=8501", "--server.address=0.0.0.0", "--server.baseUrlPath=analitik", \
     "--server.headless=true", "--browser.gatherUsageStats=false"]
