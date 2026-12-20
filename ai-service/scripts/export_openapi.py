"""Ekspor skema OpenAPI dari create_app() ke docs/openapi.json tanpa menyentuh .env."""

from __future__ import annotations

import json
import os
from pathlib import Path
import sys

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))


def main() -> None:
    os.environ["APP_ENV"] = "development"
    os.environ["ENABLE_DOCS"] = "false"
    os.environ["INTERNAL_API_KEY"] = "dummy-openapi-export-key-not-secret"
    os.environ.pop("OPENAI_API_KEY", None)

    from app.main import create_app

    spec = create_app().openapi()
    output_path = BASE_DIR / "docs" / "openapi.json"
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(
        json.dumps(spec, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(f"Exported OpenAPI schema to {output_path}")


if __name__ == "__main__":
    main()
