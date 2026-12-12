from datetime import date

from app.schemas import ScheduleSessionIn, ScheduleSummaryRequest

INDONESIAN_MONTHS = (
    "",
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
)


def format_jam_dot(jam: str) -> str:
    return jam.replace(":", ".")


def format_tanggal_id(tanggal: str) -> str:
    parsed = date.fromisoformat(tanggal)
    return f"{parsed.day} {INDONESIAN_MONTHS[parsed.month]} {parsed.year}"


def sort_sessions(sesi: list[ScheduleSessionIn]) -> list[ScheduleSessionIn]:
    return sorted(sesi, key=lambda item: (item.jam, item.id))


def build_template_summary(request: ScheduleSummaryRequest) -> str:
    if not request.sesi:
        return "Tidak ada sesi pada tanggal ini."

    sorted_sessions = sort_sessions(request.sesi)
    tanggal_label = format_tanggal_id(request.tanggal)
    parts = [f"Jadwal tanggal {tanggal_label} memiliki {len(sorted_sessions)} sesi."]

    for item in sorted_sessions:
        jam_dot = format_jam_dot(item.jam)
        parts.append(
            f"Pukul {jam_dot}, {item.alat} di {item.ruang}, "
            f"{item.jumlah_murid} murid, {item.tidak_hadir} tidak hadir, "
            f"{item.menunggu_acc} menunggu persetujuan."
        )

    return " ".join(parts)
