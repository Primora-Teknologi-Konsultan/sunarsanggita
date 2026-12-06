import json
from pathlib import Path
import sys

from dotenv import dotenv_values
import httpx

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / ".env"
SAMPLE_PATH = BASE_DIR / "examples" / "sample_request.json"
ENDPOINT_URL = "http://127.0.0.1:8000/ai/schedule-summary"


def _mask_secret(text: str, secret: str) -> str:
    if secret:
        return text.replace(secret, "***")
    return text


def main() -> int:
    env_values = dotenv_values(ENV_PATH)
    internal_key = (env_values.get("INTERNAL_API_KEY") or "").strip()
    if not internal_key:
        print("INTERNAL_API_KEY di .env kosong.", file=sys.stderr)
        return 1

    payload = json.loads(SAMPLE_PATH.read_text(encoding="utf-8"))
    headers = {"X-Internal-Key": internal_key}

    try:
        with httpx.Client(timeout=15.0) as client:
            response = client.post(ENDPOINT_URL, json=payload, headers=headers)
    except httpx.HTTPError as exc:
        print(f"Gagal menghubungi server: {_mask_secret(str(exc), internal_key)}", file=sys.stderr)
        return 1

    if response.status_code != 200:
        print(
            f"Error HTTP {response.status_code}: {_mask_secret(response.text, internal_key)}",
            file=sys.stderr,
        )
        return 1

    data = response.json()
    print(f"tanggal: {data.get('tanggal')}")
    print(f"sumber: {data.get('sumber')}")
    print(f"ringkasan: {data.get('ringkasan')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
