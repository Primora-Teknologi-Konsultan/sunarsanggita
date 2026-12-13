"""Utilitas prapemrosesan teks WhatsApp berbahasa Indonesia."""

from __future__ import annotations

import re

# Peta normalisasi singkatan & slang WhatsApp umum tanpa menghapus kata negasi.
NORMALIZATION_MAP: dict[str, str] = {
    "gak": "tidak",
    "ga": "tidak",
    "gk": "tidak",
    "ngga": "tidak",
    "nggak": "tidak",
    "nda": "tidak",
    "ndak": "tidak",
    "tdk": "tidak",
    "tak": "tidak",
    "bkn": "bukan",
    "jgn": "jangan",
    "bs": "bisa",
    "bsa": "bisa",
    "yg": "yang",
    "utk": "untuk",
    "u": "untuk",
    "sy": "saya",
    "sya": "saya",
    "blm": "belum",
    "jd": "jadi",
    "jdi": "jadi",
    "skrg": "sekarang",
    "skg": "sekarang",
    "dgn": "dengan",
    "dg": "dengan",
    "klo": "kalau",
    "kl": "kalau",
    "klu": "kalau",
    "krn": "karena",
    "krna": "karena",
    "sdh": "sudah",
    "udh": "sudah",
    "lg": "lagi",
    "lgi": "lagi",
    "hr": "hari",
    "tgl": "tanggal",
    "mgg": "minggu",
    "bpk": "bapak",
    "tlng": "tolong",
    "tlg": "tolong",
    "gmn": "gimana",
    "gmna": "gimana",
    "knp": "kenapa",
    "knpa": "kenapa",
    "brp": "berapa",
    "dpt": "dapat",
    "sm": "sama",
    "dtg": "datang",
    "cpt": "cepat",
    "bgt": "banget",
    "bbrp": "beberapa",
    "dr": "dari",
    "dlm": "dalam",
    "tsb": "tersebut",
    "dl": "dulu",
    "dlu": "dulu",
    "mhn": "mohon",
    "mksh": "terima kasih",
    "makasih": "terima kasih",
    "tks": "terima kasih",
    "thx": "terima kasih",
    "ok": "oke",
    "okk": "oke",
}

# Sapaan, honorifik, dan partikel generik yang tidak membedakan intent.
GENERIC_GREETINGS_AND_FILLERS: set[str] = {
    "halo",
    "hai",
    "hei",
    "selamat",
    "pagi",
    "siang",
    "sore",
    "malam",
    "kak",
    "kakak",
    "pak",
    "bapak",
    "bu",
    "ibu",
    "mas",
    "mbak",
    "min",
    "admin",
    "permisi",
    "mohon",
    "tolong",
    "ya",
    "yah",
    "dong",
    "nih",
    "sih",
}

_URL_PATTERN = re.compile(r"https?://\S+|www\.\S+", re.IGNORECASE)
_TIME_SEP_PATTERN = re.compile(r"\b([01]?\d|2[0-3])[.:]([0-5]\d)\b")
_JAM_HOUR_ONLY_PATTERN = re.compile(r"\bjam\s+([01]?\d|2[0-3])\b(?!\s*[0-5]\d\b)")
_FOUR_DIGIT_TIME_PATTERN = re.compile(r"\bjam\s+([01]\d|2[0-3])([0-5]\d)\b")
_NON_WORD_PATTERN = re.compile(r"[^0-9a-z\s]+")
_MULTI_SPACE_PATTERN = re.compile(r"\s+")


def _normalize_time_expressions(text: str) -> str:
    """Menyeragamkan variasi penulisan jam seperti 16.00, 19:30, jam 1700, jam 4."""
    text = _TIME_SEP_PATTERN.sub(
        lambda m: f"{int(m.group(1)):02d}{m.group(2)}", text
    )
    text = _FOUR_DIGIT_TIME_PATTERN.sub(
        lambda m: f"jam {m.group(1)}{m.group(2)}", text
    )
    text = _JAM_HOUR_ONLY_PATTERN.sub(
        lambda m: f"jam {int(m.group(1)):02d}00", text
    )
    return text


def clean_text(text: str) -> str:
    """Merapikan teks WhatsApp bahasa Indonesia untuk klasifikasi intent.

    - Mengubah ke huruf kecil dan menghapus URL serta tanda baca berlebih.
    - Menyeragamkan format jam (mis. 16.00, 19:30, jam 4).
    - Menormalisasi singkatan WA sambil menjaga kata negasi (`tidak`, `bukan`, `jangan`).
    - Menghapus sapaan/honorifik/partikel generik agar model fokus pada kata bermakna.
    """
    if not isinstance(text, str):
        return ""

    normalized = text.lower().strip()
    normalized = _URL_PATTERN.sub(" ", normalized)
    normalized = _normalize_time_expressions(normalized)
    normalized = _NON_WORD_PATTERN.sub(" ", normalized)
    normalized = _MULTI_SPACE_PATTERN.sub(" ", normalized).strip()

    if not normalized:
        return ""

    expanded_tokens: list[str] = []
    for token in normalized.split():
        mapped = NORMALIZATION_MAP.get(token, token)
        for sub_token in mapped.split():
            if sub_token not in GENERIC_GREETINGS_AND_FILLERS:
                expanded_tokens.append(sub_token)

    return _MULTI_SPACE_PATTERN.sub(" ", " ".join(expanded_tokens)).strip()
