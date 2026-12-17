"""Metrik dan grafik untuk empat pertanyaan SMART (DATA DUMMY).

Jalankan:  python src/visualization/visualize.py   (menulis PNG ke reports/figures/)
"""
import sys
from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd
from matplotlib.colors import LinearSegmentedColormap

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src" / "data"))
from clean_data import PROCESSED, finalize, load  # noqa: E402
from generate_dummy_data import teacher_load  # noqa: E402

FIGURES = ROOT / "reports" / "figures"
BLUE, GRAY, INK, MUTED, SURFACE = "#2a78d6", "#b9b8b2", "#0b0b0b", "#52514e", "#fcfcfb"
SEQUENTIAL = LinearSegmentedColormap.from_list("biru", ["#cde2fb", "#6da7ec", "#2a78d6", "#0d366b"])
DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
STUDIOS = ["Soka", "Subita", "Kerobokan"]

plt.rcParams.update({
    "figure.facecolor": SURFACE, "axes.facecolor": SURFACE, "savefig.facecolor": SURFACE,
    "axes.spines.top": False, "axes.spines.right": False, "axes.edgecolor": "#d6d5d0",
    "text.color": INK, "axes.labelcolor": MUTED, "xtick.color": MUTED, "ytick.color": MUTED,
    "axes.titleweight": "bold", "axes.titlesize": 11, "font.size": 10, "savefig.dpi": 150,
})


def load_data():
    return finalize(load(PROCESSED))


# ---------- metrik ----------
def occupancy(t):
    """Rata-rata (pendaftaran tidak batal / kapasitas) per studio, hari, jam mulai. VISIT tidak ikut."""
    slot = t["slot_jadwal"].query("status != 'DIBATALKAN' and jenis_lokasi == 'STUDIO'")
    count = t["pendaftaran"].query("status_konfirmasi != 'DIBATALKAN'").groupby("id_slot").size()
    frame = pd.DataFrame({
        "studio": slot["id_studio"].map(t["studio"].set_index("id")["nama_studio"]),
        "hari": pd.to_datetime(slot["waktu_mulai"].str[:10]).dt.weekday,
        "jam": slot["waktu_mulai"].str[11:13].astype(int),
        "okupansi": slot["id"].map(count).fillna(0) / slot["kapasitas"].astype(float),
    })
    return frame.groupby(["studio", "hari", "jam"])["okupansi"].agg(rata2="mean", sesi="size").reset_index()


def load_per_teacher(t):
    load_ = teacher_load(t)
    return pd.DataFrame({"sesi_per_minggu": load_, "persen_batas": load_ / 25, "lebih_80": load_ > 20})


def trials(t):
    """Satu baris per siswa trial: instrumen, follow-up terkirim, lanjut (>=1 pendaftaran REGULER)."""
    e = t["pendaftaran"]
    sent = t["notifikasi"].query("jenis == 'FOLLOW_UP_TRIAL' and status == 'TERKIRIM'")["id_pendaftaran"]
    trial = e[e["jenis"] == "TRIAL"]
    instrument = t["slot_jadwal"].set_index("id")["id_instrumen"].map(
        t["instrumen"].set_index("id")["nama_instrumen"])
    return pd.DataFrame({
        "instrumen": trial["id_slot"].map(instrument),
        "follow_up": trial["id"].isin(sent),
        "lanjut": trial["id_siswa"].isin(e.loc[e["jenis"] == "REGULER", "id_siswa"]),
    })


def attendance(t):
    """Satu baris per pendaftaran yang kehadirannya tercatat."""
    e = t["pendaftaran"].query("status_kehadiran != 'BELUM_DICATAT'")
    sent = t["notifikasi"].query("jenis == 'PENGINGAT' and status == 'TERKIRIM'")["id_pendaftaran"]
    return pd.DataFrame({"pengingat": e["id"].isin(sent),
                         "tidak_hadir": e["status_kehadiran"] == "TIDAK_HADIR"})


# ---------- grafik ----------
def _save(fig, name):
    FIGURES.mkdir(parents=True, exist_ok=True)
    fig.savefig(FIGURES / name, bbox_inches="tight")
    return fig


def plot_occupancy(table):
    fig, axes = plt.subplots(1, 3, figsize=(15, 4.6), sharey=True, layout="constrained")
    hours = list(range(14, 20))
    for ax, studio in zip(axes, STUDIOS):
        grid = table[table["studio"] == studio].pivot(index="hari", columns="jam", values="rata2") \
            .reindex(index=range(7), columns=hours)
        image = ax.imshow(grid, cmap=SEQUENTIAL, vmin=0, vmax=1, aspect="auto")
        for (row, column), value in pd.DataFrame(grid.values).stack().dropna().items():
            ax.text(column, row, f"{value:.0%}" + ("*" if value < 0.5 else ""), ha="center", va="center",
                    fontsize=9, color="white" if value > 0.6 else INK)
        ax.set_title(studio)
        ax.set_xticks(range(6), [f"{h}.00" for h in hours])
        ax.set_yticks(range(7), DAYS)
        ax.tick_params(length=0)
        for spine in ax.spines.values():
            spine.set_visible(False)
    fig.colorbar(image, ax=axes, shrink=0.8, format=lambda v, _: f"{v:.0%}", label="Okupansi")
    axes[0].set_ylabel("Hari")
    fig.supxlabel("Jam mulai les", color=MUTED, fontsize=10)
    fig.suptitle("Okupansi rata-rata per jam mulai (* = di bawah 50%; kosong = tidak ada kelas) — DATA DUMMY")
    return _save(fig, "q1_okupansi_studio.png")


def plot_teacher_load(table):
    table = table.sort_values("sesi_per_minggu")
    fig, ax = plt.subplots(figsize=(8, 4.5))
    ax.barh(table.index, table["sesi_per_minggu"], height=0.65,
            color=[BLUE if over else GRAY for over in table["lebih_80"]])
    for y, value in enumerate(table["sesi_per_minggu"]):
        ax.text(value + 0.3, y, f"{value:.1f}", va="center")
    ax.axvline(20, color=INK, linestyle="--", linewidth=1)
    ax.text(20, len(table) - 0.35, "80% (20)", ha="center", va="bottom", fontsize=9, color=MUTED)
    ax.set_xlim(0, 25)
    ax.set_xlabel("Rata-rata sesi per minggu (batas 25)")
    ax.set_ylabel("Pengajar")
    ax.set_title("Beban pengajar; biru = di atas 80% — DATA DUMMY", loc="left", pad=18)
    return _save(fig, "q2_beban_pengajar_dummy.png")


def plot_conversion(frame):
    fig, (left, right) = plt.subplots(1, 2, figsize=(12, 4.2), sharey=True,
                                      gridspec_kw={"width_ratios": [1, 2.4]}, layout="constrained")
    total = frame.groupby("follow_up")["lanjut"].agg(["mean", "size"])
    bars = left.bar(["Tanpa", "Follow-up"], total["mean"], color=[GRAY, BLUE], width=0.6)
    left.bar_label(bars, [f"{m:.1%}\nn={n}" for m, n in zip(total["mean"], total["size"])], padding=2)
    left.set_title("Semua trial")
    left.set_xlabel("Follow-up")
    left.set_ylabel("Siswa trial yang lanjut les")
    split = frame.groupby(["instrumen", "follow_up"])["lanjut"].agg(["mean", "size"])
    names = sorted(frame["instrumen"].unique())
    for offset, flag, color, label in [(-0.2, False, GRAY, "Tanpa follow-up"), (0.2, True, BLUE, "Follow-up")]:
        values = [split.loc[(n, flag), "mean"] for n in names]
        bars = right.bar([i + offset for i in range(len(names))], values, width=0.38, color=color, label=label)
        right.bar_label(bars, [f"{v:.0%}" for v in values], padding=2, fontsize=9)
    right.set_xticks(range(len(names)), names)
    right.set_title("Per alat musik")
    right.set_xlabel("Alat musik")
    right.legend(frameon=False)
    left.set_ylim(0, 0.7)
    left.yaxis.set_major_formatter(lambda v, _: f"{v:.0%}")
    fig.suptitle("Persentase siswa trial yang lanjut les — DATA DUMMY")
    return _save(fig, "q3_konversi_trial.png")


def plot_reminder(frame):
    rate = frame.groupby("pengingat")["tidak_hadir"].agg(["mean", "size"])
    fig, ax = plt.subplots(figsize=(5.5, 4))
    bars = ax.bar(["Tanpa pengingat", "Pengingat H-1"], rate["mean"], color=[GRAY, BLUE], width=0.55)
    ax.bar_label(bars, [f"{m:.1%}\nn={n:,}".replace(",", ".") for m, n in zip(rate["mean"], rate["size"])],
                 padding=2)
    ax.set_ylim(0, 0.3)
    ax.yaxis.set_major_formatter(lambda v, _: f"{v:.0%}")
    ax.set_title("Sesi tidak dihadiri — DATA DUMMY", loc="left")
    ax.set_xlabel("Pengingat WhatsApp")
    ax.set_ylabel("Persentase tidak hadir")
    return _save(fig, "q4_pengingat.png")


def main():
    t = load_data()
    plot_occupancy(occupancy(t))
    plot_teacher_load(load_per_teacher(t))
    plot_conversion(trials(t))
    plot_reminder(attendance(t))
    print("Grafik ditulis ke", FIGURES)


if __name__ == "__main__":
    main()
