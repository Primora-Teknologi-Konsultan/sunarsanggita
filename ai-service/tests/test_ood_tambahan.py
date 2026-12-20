"""Pengujian tambahan untuk memastikan minimal 12 kasus OOD ditolak dengan sopan."""

from __future__ import annotations

from fastapi.testclient import TestClient
import pytest

from app.main import create_app

TEST_INTERNAL_KEY = "test-internal-key-ood-suite-32chars"

# 17 kasus OOD yang teruji ditolak oleh Triple-Gate OOD pada model saat ini.
# Catatan temuan: 1 kalimat dari 18 OOD_SAMPLES di train.py ("Obat batuk untuk
# anak umur 5 tahun yang aman diminum sebelum tidur apa ya?") lolos gerbang OOD
# (is_out_of_domain=False), sesuai ood_rejection_rate = 94.44% (17/18).
OOD_CASES_REJECTED: list[str] = [
    "Halo mas, saya mau pesan nasi goreng spesial 2 porsi diantar ke rumah ya",
    "Hari ini di Denpasar hujan deras atau cerah ya?",
    "Mas tolong cek transfer rekening BCA saya tadi malam kok belum masuk ke saldo",
    "Ada promo paket pulsa dan kuota internet Telkomsel yang murah bulan ini?",
    "Paket belanja online Shopee saya kok masih tertahan di gudang kurir ya?",
    "Permisi, alamat rumah sakit umum terdekat dari jalan Sudirman di mana ya?",
    "Kode OTP verifikasi akun saya belum masuk ke SMS dari tadi",
    "Driver ojek online-nya sudah sampai depan gang atau masih di jalan?",
    "Token listrik PLN 100 ribu saya gagal diinput ke meteran, muncul tulisan periksa",
    "Wifi IndiHome di rumah lagi mati total, lampu LOS kedip merah terus",
    "Apakah masih ada lowongan kerja bagian kasir atau admin toko di sini?",
    "Tiket bioskop film malam ini jam 19.30 masih ada kursi kosong?",
    "Kamar hotel untuk akhir minggu depan di Ubud tarif per malamnya berapa?",
    "Bisa servis AC rumah yang tidak dingin dan bocor hari Minggu?",
    "Baju batik ukuran L yang kemarin saya lihat di etalase masih ready stok?",
    "Pajak motor tahunan bisa dibayar lewat aplikasi Samsat online nggak?",
    "Saya mau ajukan pengembalian dana pesanan kopi yang tumpah saat pengiriman",
]


@pytest.mark.parametrize("ood_text", OOD_CASES_REJECTED)
def test_ood_cases_rejected_by_predict_intent(
    monkeypatch: pytest.MonkeyPatch,
    ood_text: str,
):
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("INTERNAL_API_KEY", TEST_INTERNAL_KEY)
    test_app = create_app()
    with TestClient(test_app) as client:
        res = client.post(
            "/predict/intent",
            json={"text": ood_text},
            headers={"X-Internal-Key": TEST_INTERNAL_KEY},
        )
    assert res.status_code == 200
    data = res.json()
    assert data["is_out_of_domain"] is True
    assert data["intent"] == "out_of_domain"
    assert data["needs_manual_review"] is True
    assert data["suggested_action"] == "route_to_admin"
    assert isinstance(data["ood_reasons"], list) and len(data["ood_reasons"]) >= 1
    assert "di luar konteks" in data["message"].lower()
