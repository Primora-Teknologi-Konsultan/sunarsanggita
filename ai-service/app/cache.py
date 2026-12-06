from collections import OrderedDict
import hashlib
import json
import threading

from app.schemas import ScheduleSummaryRequest
from app.template_summary import sort_sessions


def build_cache_key(
    request: ScheduleSummaryRequest,
    model: str,
    prompt_version: str,
) -> str:
    canonical_payload = {
        "tanggal": request.tanggal,
        "sesi": [
            item.model_dump()
            for item in sort_sessions(request.sesi)
        ],
        "model": model,
        "prompt_version": prompt_version,
    }
    encoded = json.dumps(canonical_payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


class SummaryCache:
    def __init__(self, max_size: int = 256) -> None:
        self._max_size = max_size
        self._store: OrderedDict[str, str] = OrderedDict()
        self._lock = threading.Lock()

    def get(self, key: str) -> str | None:
        with self._lock:
            value = self._store.get(key)
            if value is not None:
                self._store.move_to_end(key)
            return value

    def set(self, key: str, value: str) -> None:
        with self._lock:
            if key in self._store:
                self._store.move_to_end(key)
            self._store[key] = value
            while len(self._store) > self._max_size:
                self._store.popitem(last=False)

    def clear(self) -> None:
        with self._lock:
            self._store.clear()
