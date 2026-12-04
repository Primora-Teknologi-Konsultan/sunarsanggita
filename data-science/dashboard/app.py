"""Dasbor operasional jadwal Sunar Sanggita.

Jalankan dari folder data-science:
    streamlit run dashboard/app.py

Sumber data: CSV bersih di data/clean (default), atau unggah Excel jadwal mentah.
File unggahan diproses di memori dan langsung dianonimkan; tidak disimpan ke disk.
"""
import secrets
import sys
from pathlib import Path

import pandas as pd
import plotly.express as px
import streamlit as st

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
import ssg_data as d  # noqa: E402

st.set_page_config(page_title="Dasbor Jadwal Sunar Sanggita", layout="wide")


@st.cache_data(show_spinner=False)
def load_default() -> dict:
    return d.load_clean(ROOT / "data" / "clean")


@st.cache_data(show_spinner="Memproses file...")
def load_upload(content: bytes, salt: str) -> dict:
    import io
    tables = d.build_all(io.BytesIO(content), salt)
    return {k: v for k, v in tables.items() if k in {"jadwal", "peserta", "siswa", "trial", "pengajar"}}


def salt_for_upload() -> str:
    try:
        return d.get_salt()
    except RuntimeError:
        # Tanpa salt tetap, ID hanya konsisten selama sesi ini. Analisis agregat tidak terpengaruh.
        return st.session_state.setdefault("session_salt", secrets.token_hex(16))


def as_table(df: pd.DataFrame, label: str) -> None:
    """Setiap grafik disertai tabel agar terbaca pembaca layar."""
    with st.expander(f"Lihat {label} sebagai tabel"):
        st.dataframe(df, width="stretch", hide_index=True)


# ------------------------------------------------------------------ sumber data
st.sidebar.header("Sumber data")
upload = st.sidebar.file_uploader("Unggah Excel jadwal terbaru (.xlsx)", type=["xlsx"],
                                  help="Format sama dengan spreadsheet 'Jadwal Siswa Sunar Sanggita'.")
try:
    data = load_upload(upload.getvalue(), salt_for_upload()) if upload else load_default()
except Exception as exc:  # file salah format: tampilkan pesan jelas, kembali ke data default
    st.sidebar.error(f"File tidak bisa diproses: {exc}. Menampilkan data bawaan.")
    data = load_default()
st.sidebar.caption("Data unggahan: " + ("file baru (diproses di memori)" if upload else "data bersih bawaan repo"))

jadwal, peserta, siswa, trial = data["jadwal"], data["peserta"], data["siswa"], data["trial"]

# ------------------------------------------------------------------ filter
st.sidebar.header("Filter")
include_replacement = st.sidebar.checkbox("Sertakan jadwal pengganti sementara", value=False)
branches = st.sidebar.multiselect("Cabang", sorted(jadwal["cabang"].unique()))
days = st.sidebar.multiselect("Hari", d.DAY_SHEETS)
instruments = st.sidebar.multiselect("Instrumen", sorted(jadwal["instrumen"].unique()))
teachers = st.sidebar.multiselect("Pengajar", sorted(jadwal["pengajar"].unique()))

f = jadwal if include_replacement else jadwal[jadwal["jenis_jadwal"] == "REGULER"]
for col, chosen in [("cabang", branches), ("hari", days), ("instrumen", instruments), ("pengajar", teachers)]:
    if chosen:
        f = f[f[col].isin(chosen)]
f_peserta = peserta[peserta["id_sesi"].isin(f["id_sesi"])]
f_siswa = siswa[siswa["status"].isin(["ACTIVE", "OFF"])]
if instruments:
    f_siswa = f_siswa[f_siswa["instrumen_utama"].isin(instruments)]
if teachers:
    f_siswa = f_siswa[f_siswa["pengajar_utama"].isin(teachers)]

# ------------------------------------------------------------------ indikator
st.title("Dasbor Jadwal Sunar Sanggita")
st.caption("Jadwal mingguan dari spreadsheet UMKM, sudah dianonimkan. Jam mengajar menghitung kelas bersama satu kali.")

occ = d.occupancy(f)
load = d.teacher_load(f[~f["is_trial"]], f_peserta) if not f.empty else pd.DataFrame()
c1, c2, c3, c4, c5 = st.columns(5)
c1.metric("Sesi per minggu", len(f))
c2.metric("Siswa di jadwal", f_peserta["student_id"].nunique())
c3.metric("Jam mengajar per minggu", f"{f['durasi_menit'].sum() / 60:.1f}")
c4.metric("Puncak sesi bersamaan", int(occ["sesi"].max()) if not occ.empty else 0)
c5.metric("Siswa OFF (Database Siswa)", f"{(f_siswa['status'] == 'OFF').mean():.0%}" if len(f_siswa) else "-")

if f.empty:
    st.warning("Tidak ada sesi yang cocok dengan filter. Kurangi filter di panel kiri.")
    st.stop()

tab1, tab2, tab3, tab4 = st.tabs(["Kepadatan", "Beban pengajar", "Siswa & trial", "Kualitas data"])

with tab1:
    per_day = f.groupby(["hari", "cabang"]).size().reset_index(name="sesi")
    fig = px.bar(per_day, x="hari", y="sesi", color="cabang", category_orders={"hari": d.DAY_SHEETS},
                 title="Sesi per hari dan cabang")
    st.plotly_chart(fig, width="stretch")
    as_table(per_day, "sesi per hari")

    branch = st.selectbox("Cabang untuk peta kepadatan", sorted(occ["cabang"].unique()),
                          index=sorted(occ["cabang"].unique()).index("Soka") if "Soka" in set(occ["cabang"]) else 0)
    rooms = st.number_input(f"Jumlah ruang di {branch} (untuk menandai kelebihan kapasitas)", min_value=1, value=2,
                            help="Sheet SOKA mencatat 2 studio. Konfirmasi jumlah ruang nyata ke PIC.")
    grid = (occ[occ["cabang"] == branch].pivot(index="hari", columns="jam", values="sesi")
            .reindex([x for x in d.DAY_SHEETS if x in set(occ["hari"])]).fillna(0).astype(int))
    fig = px.imshow(grid, text_auto=True, aspect="auto", color_continuous_scale="YlOrRd",
                    labels={"x": "jam", "y": "hari", "color": "sesi"},
                    title=f"{branch}: sesi berjalan bersamaan per 30 menit")
    st.plotly_chart(fig, width="stretch")
    over = d.slots_over(occ, branch, rooms)
    if over.empty:
        st.success(f"Tidak ada interval dengan lebih dari {rooms} sesi bersamaan di {branch}.")
    else:
        st.error(f"{len(over)} interval 30 menit di {branch} melebihi {rooms} ruang.")
        st.dataframe(over[["hari", "jam", "sesi", "peserta"]], hide_index=True, width="stretch")

with tab2:
    fig = px.bar(load.sort_values("jam_per_minggu"), x="jam_per_minggu", y="pengajar", orientation="h",
                 title="Jam mengajar per minggu (tanpa trial)", labels={"jam_per_minggu": "jam", "pengajar": ""})
    st.plotly_chart(fig, width="stretch")
    as_table(load.round(1), "beban pengajar")
    conflicts = d.teacher_conflicts(f)
    st.subheader("Bentrok jadwal pengajar")
    if conflicts.empty:
        st.success("Tidak ada bentrok pada data yang difilter.")
    else:
        st.error(f"{len(conflicts)} pasang sesi bentrok (pengajar sama, jam tumpang-tindih).")
        st.dataframe(conflicts, hide_index=True, width="stretch")

with tab3:
    left, right = st.columns(2)
    status = f_siswa.groupby(["instrumen_utama", "status"]).size().reset_index(name="siswa")
    left.plotly_chart(px.bar(status, x="instrumen_utama", y="siswa", color="status", title="Status siswa per instrumen",
                             color_discrete_map={"ACTIVE": "#55A868", "OFF": "#C44E52"},
                             labels={"instrumen_utama": ""}), width="stretch")
    with left:
        as_table(status, "status siswa")
    funnel = trial.groupby(["hasil_tercatat", "terdaftar_reguler"]).size().reset_index(name="trial")
    funnel["terdaftar_reguler"] = funnel["terdaftar_reguler"].map({True: "ada di jadwal reguler", False: "belum"})
    right.plotly_chart(px.bar(funnel, x="hasil_tercatat", y="trial", color="terdaftar_reguler",
                              title="Hasil trial tercatat vs ditemukan di jadwal reguler",
                              labels={"hasil_tercatat": "", "terdaftar_reguler": ""}), width="stretch")
    with right:
        as_table(funnel, "trial")
        st.caption(f"Konversi trial (inferensi dari jadwal): {trial['terdaftar_reguler'].mean():.0%}")

with tab4:
    st.write("Penanda kualitas pada sesi yang sedang difilter:")
    st.dataframe(pd.DataFrame({
        "penanda": ["Durasi diasumsikan 60 menit", "Sel waktu berisi revisi", "Lokasi tidak diketahui", "Instrumen tidak diketahui"],
        "jumlah_sesi": [int(f["durasi_diasumsikan"].sum()), int(f["waktu_ada_revisi"].sum()),
                        int((f["cabang"] == "Tidak diketahui").sum()), int((f["instrumen"] == "Tidak diketahui").sum())],
    }), hide_index=True)
    report = ROOT / "reports" / "validasi_data.md"
    if report.exists() and not upload:
        with st.expander("Laporan validasi lengkap"):
            st.markdown(report.read_text(encoding="utf-8"))
