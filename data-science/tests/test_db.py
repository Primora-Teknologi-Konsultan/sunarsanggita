"""Tes mode database dasbor terhadap Postgres sungguhan dengan skema migrasi backend.

Butuh SSG_TEST_DATABASE_URL (user admin) ke database KHUSUS TES yang namanya memuat "test":
tes ini mengosongkan tabel. Tanpa variabel itu, tes dilewati. Di CI dijalankan oleh job data-science.
Role baca-saja dibuat dengan scripts/dashboard_readonly_role.sql (butuh psql di PATH).
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
import pandas as pd  # noqa: E402
import ssg_data as d  # noqa: E402

ADMIN_URL = os.environ.get("SSG_TEST_DATABASE_URL", "")
pytestmark = pytest.mark.skipif(not ADMIN_URL, reason="SSG_TEST_DATABASE_URL tidak diset")
psycopg = pytest.importorskip("psycopg")

ROLE_PASSWORD = "dashboard-test-only"
WEEK = "2026-12-16"  # Rabu; minggunya Senin 14 sampai Minggu 20 Desember 2026
PII = ["Budi Palsu", "Sari Palsu", "Tono Palsu", "Mira Palsu", "Lala Palsu", "Wali Palsu",
       "6281111111111", "6282222222222", "6283333333333", "Rahasia"]


def u(n: int) -> str:
    return f"00000000-0000-0000-0000-{n:012d}"


SEED = f"""
truncate pengguna, pengajar, instrumen, cabang, studio, wali, siswa, siswa_instrumen, jadwal_reguler,
         slot_jadwal, pendaftaran, pengajar_instrumen, pengajar_studio cascade;
insert into pengguna (id, name, password_hash, role, updated_at) values
  ('{u(1)}', 'Admin', 'x', 'ADMIN', now()), ('{u(2)}', 'Bima', 'x', 'PENGAJAR', now()),
  ('{u(3)}', 'Tari', 'x', 'PENGAJAR', now());
insert into pengajar (id, id_pengguna, no_whatsapp, kode_pengajar) values
  ('{u(11)}', '{u(2)}', '6283333333333', 'P1'), ('{u(12)}', '{u(3)}', '6283333333334', 'P2');
insert into instrumen (id, nama_instrumen) values ('{u(21)}', 'Piano'), ('{u(22)}', 'Gitar');
insert into pengajar_instrumen values ('{u(11)}', '{u(21)}'), ('{u(11)}', '{u(22)}'), ('{u(12)}', '{u(22)}');
insert into cabang (id, nama_cabang, alamat, updated_at) values
  ('{u(31)}', 'Soka', 'Jl. Rahasia Cabang', now()), ('{u(32)}', 'Subita', 'Jl. Rahasia Cabang 2', now());
insert into studio (id, id_cabang, nama_studio, alamat, kapasitas_maks, is_active, updated_at) values
  ('{u(41)}', '{u(31)}', 'Soka 1', '-', 2, true, now()), ('{u(42)}', '{u(31)}', 'Soka 2', '-', 2, true, now()),
  ('{u(43)}', '{u(32)}', 'Subita 1', '-', 2, true, now()), ('{u(44)}', '{u(31)}', 'Soka lama', '-', 2, false, now());
insert into pengajar_studio values ('{u(11)}', '{u(41)}'), ('{u(12)}', '{u(43)}');
insert into wali (id, nama_wali, no_whatsapp, updated_at) values
  ('{u(51)}', 'Wali Palsu Satu', '6281111111111', now()), ('{u(52)}', 'Wali Palsu Dua', '6282222222222', now());
insert into siswa (id, id_wali, nama_siswa, status, alamat, updated_at) values
  ('{u(61)}', '{u(51)}', 'Budi Palsu', 'AKTIF', 'Jl. Rahasia 1', now()),
  ('{u(62)}', '{u(52)}', 'Sari Palsu', 'AKTIF', null, now()),
  ('{u(63)}', '{u(52)}', 'Tono Palsu', 'CUTI', null, now()),
  ('{u(64)}', null, 'Mira Palsu', 'TIDAK_LANJUT', null, now()),
  ('{u(65)}', null, 'Lala Palsu', 'AKTIF', null, now());
insert into siswa_instrumen values
  ('{u(61)}', '{u(21)}', true), ('{u(62)}', '{u(22)}', true), ('{u(62)}', '{u(21)}', false), ('{u(63)}', '{u(22)}', true);
insert into jadwal_reguler (id, id_siswa, id_pengajar, id_instrumen, hari_dalam_minggu, jam_mulai, durasi_menit,
  tanggal_mulai, tanggal_selesai, id_studio, kapasitas, dibuat_oleh, updated_at) values
  ('{u(71)}', '{u(61)}', '{u(11)}', '{u(21)}', 1, '10:00', 60, '2026-12-01', '2027-06-30', '{u(41)}', 1, '{u(1)}', now()),
  ('{u(72)}', '{u(65)}', '{u(12)}', '{u(21)}', 2, '16:00', 30, '2026-12-22', '2027-06-30', '{u(43)}', 1, '{u(1)}', now());
insert into slot_jadwal (id, waktu_mulai, waktu_selesai, id_pengajar, id_instrumen, id_studio, jenis_lokasi,
  alamat_kunjungan, kapasitas, status, jenis_sesi, dibuat_oleh, updated_at) values
  ('{u(81)}', '2026-12-14 10:00+08', '2026-12-14 11:00+08', '{u(11)}', '{u(21)}', '{u(41)}', 'STUDIO', null, 2, 'DIBUKA', 'REGULER', '{u(1)}', now()),
  ('{u(82)}', '2026-12-14 10:30+08', '2026-12-14 11:30+08', '{u(11)}', '{u(22)}', '{u(42)}', 'STUDIO', null, 2, 'DIBUKA', 'REGULER', '{u(1)}', now()),
  ('{u(83)}', '2026-12-15 16:00+08', '2026-12-15 16:30+08', '{u(12)}', '{u(21)}', '{u(43)}', 'STUDIO', null, 1, 'DIBUKA', 'TRIAL', '{u(1)}', now()),
  ('{u(84)}', '2026-12-16 13:00+08', '2026-12-16 14:00+08', '{u(12)}', '{u(22)}', null, 'VISIT', 'Jl. Rahasia 1', 1, 'DIBUKA', 'PENGGANTI', '{u(1)}', now()),
  ('{u(85)}', '2026-12-17 09:00+08', '2026-12-17 10:00+08', '{u(11)}', '{u(21)}', '{u(41)}', 'STUDIO', null, 1, 'DIBATALKAN', 'REGULER', '{u(1)}', now()),
  ('{u(86)}', '2026-12-21 10:00+08', '2026-12-21 11:00+08', '{u(11)}', '{u(21)}', '{u(41)}', 'STUDIO', null, 1, 'DIBUKA', 'REGULER', '{u(1)}', now()),
  ('{u(87)}', '2026-12-18 09:00+08', '2026-12-18 10:00+08', '{u(11)}', '{u(21)}', '{u(41)}', 'STUDIO', null, 1, 'DIBUKA', 'REGULER', '{u(1)}', now()),
  ('{u(88)}', '2026-12-01 09:00+08', '2026-12-01 09:30+08', '{u(11)}', '{u(21)}', '{u(41)}', 'STUDIO', null, 1, 'SELESAI', 'TRIAL', '{u(1)}', now()),
  ('{u(89)}', '2026-12-20 23:30+08', '2026-12-21 00:30+08', '{u(11)}', '{u(21)}', '{u(41)}', 'STUDIO', null, 1, 'DIBUKA', 'REGULER', '{u(1)}', now());
insert into pendaftaran (id, id_slot, id_siswa, jenis, status_konfirmasi, updated_at) values
  ('{u(91)}', '{u(81)}', '{u(61)}', 'REGULER', 'DIKONFIRMASI', now()),
  ('{u(92)}', '{u(82)}', '{u(62)}', 'REGULER', 'MENUNGGU', now()),
  ('{u(93)}', '{u(82)}', '{u(63)}', 'REGULER', 'MENUNGGU', now()),
  ('{u(94)}', '{u(83)}', '{u(65)}', 'TRIAL', 'DIKONFIRMASI', now()),
  ('{u(95)}', '{u(84)}', '{u(61)}', 'REGULER', 'DIKONFIRMASI', now()),
  ('{u(96)}', '{u(85)}', '{u(61)}', 'REGULER', 'DIKONFIRMASI', now()),
  ('{u(97)}', '{u(86)}', '{u(61)}', 'REGULER', 'DIKONFIRMASI', now()),
  ('{u(98)}', '{u(87)}', '{u(62)}', 'REGULER', 'DIBATALKAN', now()),
  ('{u(99)}', '{u(88)}', '{u(64)}', 'TRIAL', 'DIKONFIRMASI', now()),
  ('{u(100)}', '{u(89)}', '{u(61)}', 'REGULER', 'DIKONFIRMASI', now());
"""


def role_url() -> str:
    parts = urlsplit(ADMIN_URL)
    host = parts.netloc.rsplit("@", 1)[-1]
    return urlunsplit(parts._replace(netloc=f"ssg_dashboard:{ROLE_PASSWORD}@{host}"))


@pytest.fixture(scope="module")
def tables():
    assert "test" in urlsplit(ADMIN_URL).path, "SSG_TEST_DATABASE_URL harus ke database tes (nama memuat 'test')"
    psql = shutil.which("psql")
    if not psql:
        pytest.skip("psql tidak ada di PATH")
    with psycopg.connect(ADMIN_URL) as conn:
        conn.execute(SEED)
    subprocess.run([psql, ADMIN_URL, "-q", "-v", f"password={ROLE_PASSWORD}",
                    "-f", str(ROOT / "scripts" / "dashboard_readonly_role.sql")], check=True, capture_output=True)
    return d.load_db(role_url(), WEEK)  # lewat role baca-saja: sekaligus menguji hak aksesnya cukup


def test_week_sessions(tables):
    j = tables["jadwal"].set_index("id_sesi")
    # dibatalkan, minggu depan, dan slot yang semua pesertanya batal tidak ikut
    assert sorted(j.index) == [u(81), u(82), u(83), u(84), u(89)]
    assert j.loc[u(81), ["hari", "jam_mulai", "durasi_menit", "cabang"]].tolist() == ["Senin", "10:00", 60, "Soka"]
    assert j.loc[u(83), ["hari", "jam_mulai", "durasi_menit"]].tolist() == ["Selasa", "16:00", 30]
    assert bool(j.loc[u(83), "is_trial"]) and j.loc[u(84), "jenis_jadwal"] == "PENGGANTI"
    assert j.loc[u(84), ["jenis_lokasi", "cabang"]].tolist() == ["VISIT", "Visit"]
    assert j.loc[u(82), "jumlah_peserta"] == 2
    assert j.loc[u(89), ["hari", "jam_mulai"]].tolist() == ["Minggu", "23:30"]  # zona waktu WITA, bukan UTC


def test_analysis_runs_on_db_tables(tables):
    j, p = tables["jadwal"], tables["peserta"]
    load = d.teacher_load(j[(j["jenis_jadwal"] == "REGULER") & ~j["is_trial"]], p).set_index("pengajar")
    assert load.loc["Bima", "siswa_unik"] == 3 and load.loc["Bima", "sesi_kelas_bersama"] == 1
    assert len(d.teacher_conflicts(j)) == 1
    assert not d.occupancy(j).empty
    assert tables["ruang"] == {"Soka": 2, "Subita": 1}  # studio nonaktif tidak dihitung


def test_students_and_trials(tables):
    s = tables["siswa"].set_index("student_id")
    assert s["status"].to_dict() == {u(61): "ACTIVE", u(62): "ACTIVE", u(63): "OFF", u(64): "TIDAK_DIKETAHUI",
                                     u(65): "ACTIVE"}
    assert s.loc[u(62), "ukuran_keluarga"] == 2 and s.loc[u(62), "jumlah_instrumen"] == 2
    assert s.loc[u(61), ["pengajar_utama", "instrumen_utama", "lokasi"]].tolist() == ["Bima", "Piano", "Studio"]
    t = tables["trial"].set_index("student_id")
    assert t.loc[u(65), ["hasil_tercatat", "terdaftar_reguler", "cabang"]].tolist() == ["LANJUT", True, "Subita"]
    assert t.loc[u(64), ["hasil_tercatat", "terdaftar_reguler"]].tolist() == ["TIDAK_LANJUT", False]
    assert set(tables["pengajar"]["pengajar"]) == {"Bima", "Tari"}


def test_no_pii_leaves_database(tables):
    text = "\n".join(v.to_csv(index=False) for v in tables.values() if isinstance(v, pd.DataFrame))
    for value in PII:
        assert value not in text, value


def test_readonly_role_cannot_read_pii_or_write(tables):
    with psycopg.connect(role_url()) as conn:
        for sql in ["select nama_siswa from siswa", "select no_whatsapp from wali", "select password_hash from pengguna"]:
            with pytest.raises(psycopg.errors.InsufficientPrivilege):
                conn.execute(sql)
            conn.rollback()
        with pytest.raises((psycopg.errors.InsufficientPrivilege, psycopg.errors.ReadOnlySqlTransaction)):
            conn.execute(f"update siswa set status = 'AKTIF' where id = '{u(63)}'")
