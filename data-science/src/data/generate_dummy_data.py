"""Generator DATA DUMMY (sintetis) Sunar Sanggita. Mengikuti backend/prisma/schema.prisma.

Jalankan:  python3 src/data/generate_dummy_data.py [--seed 42] [--no-dirt]

Pola tidak hadir dan konversi trial DITANAM oleh tim, bukan perilaku nyata.
Validasi dijalankan pada data bersih; data kotor ditanam sesudahnya.
"""
import argparse
import json
import re
import uuid
from collections import defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd

RAW_DIR = Path(__file__).resolve().parents[2] / "data" / "raw"

START, END = date(2025, 7, 1), date(2026, 11, 30)
TRIAL_END = date(2026, 10, 31)
TZ = "+08:00"  # WITA

INSTRUMENTS = ["Keyboard", "Drum", "Gitar", "Piano", "Vokal"]
STUDIOS = {"Soka": 6, "Subita": 4, "Kerobokan": 4}
OPEN, CLOSE = 14 * 60, 20 * 60  # menit sejak 00.00
DURATIONS, DURATION_P = [30, 40, 60], [0.3, 0.3, 0.4]
STARTS = list(range(OPEN, CLOSE, 30))
HOUR_WEIGHT = {14: 0.6, 15: 0.8, 16: 1.3, 17: 2.0, 18: 1.3, 19: 0.9}

TEACHERS = {  # kode: (instrumen, studio, jumlah kelas per minggu)
    "T01": (["Piano", "Keyboard"], ["Soka"], 23),
    "T02": (["Gitar"], ["Soka", "Subita"], 15),
    "T03": (["Drum"], ["Soka", "Kerobokan"], 23),
    "T04": (["Vokal"], ["Subita"], 13),
    "T05": (["Gitar", "Vokal"], ["Subita", "Soka"], 23),
    "T06": (["Piano"], ["Kerobokan"], 12),
    "T07": (["Keyboard", "Piano"], ["Kerobokan", "Subita"], 23),
    "T08": (["Drum", "Gitar"], ["Subita", "Kerobokan"], 14),
    "T09": (["Vokal", "Keyboard"], ["Soka", "Kerobokan"], 11),
}
OVERLOAD = ["T01", "T03", "T05", "T07"]
WEEKLY_LIMIT, DAILY_LIMIT, WORKDAYS = 25, 5, 5

VISIT_SHARE = 0.10
N_TRIALS = 600
FOLLOW_UP_SHARE = 0.55
WANT_CONTINUE = {True: 0.51, False: 0.20}  # dengan / tanpa follow-up
REMINDER_SHARE, REMINDER_FAIL = 0.68, 0.07
NO_SHOW_TARGET = {True: 0.10, False: 0.22}  # pengingat terkirim / tidak
CANCEL_RATE, RESCHEDULE_RATE = 0.03, 0.03
DIRT_RATE = 0.02

ENUMS = {
    ("pengguna", "role"): {"ADMIN", "PENGAJAR"},
    ("siswa", "status"): {"AKTIF", "BERHENTI", "TIDAK_LANJUT", "MENUNGGU_KEPUTUSAN"},
    ("slot_jadwal", "jenis_lokasi"): {"STUDIO", "VISIT"},
    ("slot_jadwal", "status"): {"DIBUKA", "DITUTUP", "DIBATALKAN", "SELESAI"},
    ("slot_jadwal", "jenis_sesi"): {"REGULER", "PENGGANTI", "TRIAL"},
    ("pendaftaran", "jenis"): {"REGULER", "TRIAL"},
    ("pendaftaran", "status_konfirmasi"): {"MENUNGGU", "DIKONFIRMASI", "DIBATALKAN"},
    ("pendaftaran", "status_kehadiran"): {"BELUM_DICATAT", "HADIR", "TIDAK_HADIR"},
    # FOLLOW_UP_TRIAL belum ada di skema; akan ditambahkan tim backend.
    ("notifikasi", "jenis"): {"PENGINGAT", "FOLLOW_UP_TRIAL"},
    ("notifikasi", "penerima_tipe"): {"WALI", "SISWA"},
    ("notifikasi", "kanal"): {"WHATSAPP"},
    ("notifikasi", "status"): {"TERKIRIM", "GAGAL"},
    ("log_perubahan_jadwal", "aksi"): {"DIUBAH", "DIBATALKAN", "PENGGANTI_DIBUAT"},
}


def ts(day, minute):
    hour, minute = divmod(int(minute), 60)
    return f"{day.isoformat()}T{hour:02d}:{minute:02d}:00{TZ}"


def shift(stamp, hours):
    return (datetime.fromisoformat(stamp) + timedelta(hours=hours)).isoformat()


def overlaps(a, b):
    return a[0] < b[1] and b[0] < a[1]


def class_dates(cls):
    day = START + timedelta(days=(cls["weekday"] - START.weekday()) % 7)
    while day <= END:
        yield day
        day += timedelta(days=7)


class Generator:
    def __init__(self, seed):
        self.rng = np.random.default_rng(seed)
        self.rows = defaultdict(list)
        self.phone_count = 0
        self.teacher_busy = defaultdict(list)  # (kode, tanggal) -> [(mulai, selesai)]
        self.studio_busy = defaultdict(list)  # (studio, tanggal) -> [(mulai, selesai, kursi)]
        self.student_busy = defaultdict(list)  # (id_siswa, tanggal) -> [(mulai, selesai)]
        self.slots = {}
        self.students = {}

    # ---------- util ----------
    def uid(self):
        return str(uuid.UUID(bytes=self.rng.bytes(16), version=4))

    def pick(self, items, p=None):
        if p is not None:
            p = np.array(p, dtype=float)
            p = p / p.sum()
        return items[int(self.rng.choice(len(items), p=p))]

    def chance(self, p):
        return bool(self.rng.random() < p)

    def phone(self):
        self.phone_count += 1
        return f"62000{self.phone_count:08d}"

    def add(self, table, **row):
        self.rows[table].append(row)
        return row

    def studio_fits(self, intervals, start, end, seats, cap):
        for bucket in range(start, end, 30):
            window = (bucket, min(bucket + 30, end))
            used = sum(s for a, b, s in intervals if overlaps((a, b), window))
            if used + seats > cap:
                return False
        return True

    # ---------- master ----------
    def master(self):
        stamp = ts(date(2025, 6, 1), 9 * 60)
        meta = dict(created_at=stamp, updated_at=stamp)

        def user(name, username, role):
            return self.add("pengguna", id=self.uid(), name=name, username=username,
                            email=f"{username}@sunar.test", password_hash="DUMMY_NOT_A_HASH",
                            role=role, is_active=True, **meta)["id"]

        self.admin = user("Admin Dummy", "admin", "ADMIN")
        self.instrument_id = {n: self.add("instrumen", id=self.uid(), nama_instrumen=n,
                                          is_active=True)["id"] for n in INSTRUMENTS}
        self.studio_id = {}
        for name, cap in STUDIOS.items():
            address = f"Alamat Dummy Studio {name}"
            branch = self.add("cabang", id=self.uid(), nama_cabang=name, alamat=address,
                              url_maps=None, is_active=True, **meta)
            self.studio_id[name] = self.add(
                "studio", id=self.uid(), id_cabang=branch["id"], nama_studio=name,
                alamat=address, kapasitas_maks=cap, is_active=True, **meta)["id"]
        self.teacher_id, self.teacher_phone, self.workdays = {}, {}, {}
        for code, (instruments, studios, _) in TEACHERS.items():
            user_id = user(f"Pengajar {code}", code.lower(), "PENGAJAR")
            self.teacher_phone[code] = self.phone()
            self.teacher_id[code] = self.add(
                "pengajar", id=self.uid(), kode_pengajar=code, id_pengguna=user_id,
                no_whatsapp=self.teacher_phone[code], is_active=True)["id"]
            self.workdays[code] = sorted(int(d) for d in self.rng.choice(7, WORKDAYS, replace=False))
            for name in instruments:
                self.add("pengajar_instrumen", id_pengajar=self.teacher_id[code],
                         id_instrumen=self.instrument_id[name])
            for name in studios:
                self.add("pengajar_studio", id_pengajar=self.teacher_id[code],
                         id_studio=self.studio_id[name])

    # ---------- siswa ----------
    def new_student(self, instrument, registered):
        number = len(self.students) + 1
        stamp = ts(registered, 10 * 60)
        child = self.chance(0.7)
        age = int(self.rng.integers(5, 16) if child else self.rng.integers(17, 45))
        guardian_id, own_phone = None, None
        if child:
            guardian_phone = self.phone()
            guardian_id = self.add("wali", id=self.uid(), nama_wali=f"Wali S{number:04d}",
                                   no_whatsapp=guardian_phone, created_at=stamp,
                                   updated_at=stamp)["id"]
        else:
            own_phone = self.phone()
        row = self.add(
            "siswa", id=self.uid(), id_wali=guardian_id, nama_siswa=f"Siswa S{number:04d}",
            nama_panggilan=f"S{number:04d}",
            tanggal_lahir=(registered - timedelta(days=age * 365 + int(self.rng.integers(365)))).isoformat(),
            alamat=f"Alamat Dummy S{number:04d}", catatan=None, no_whatsapp=own_phone,
            status="AKTIF", created_at=stamp, updated_at=stamp)
        self.add("siswa_instrumen", id_siswa=row["id"],
                 id_instrumen=self.instrument_id[instrument], instrumen_utama=True)
        self.students[row["id"]] = {
            "row": row, "ready": stamp, "leave": END, "phone": guardian_phone if child else own_phone,
            "recipient": "WALI" if child else "SISWA",
            "propensity": float(self.rng.normal(0, 0.5)), "history": [0, 0]}
        return row["id"]

    # ---------- kelas mingguan (hanya dipakai di script) ----------
    def classes(self):
        self.class_list = []
        template_teacher, template_studio = defaultdict(list), defaultdict(list)
        for code, (instruments, studios, weekly) in TEACHERS.items():
            days = self.workdays[code]
            for i in range(weekly):
                weekday = days[i % len(days)]
                for _ in range(500):
                    start = self.pick(STARTS, [HOUR_WEIGHT[s // 60] for s in STARTS])
                    duration = self.pick(DURATIONS, DURATION_P)
                    end = start + duration
                    if end > CLOSE or any(overlaps((start, end), x) for x in template_teacher[code, weekday]):
                        continue
                    visit = self.chance(VISIT_SHARE)
                    studio = None if visit else self.pick(studios)
                    quiet_hour = start < 16 * 60  # jam 14-15 sengaja dibuat sepi
                    capacity = 1 if visit else self.pick(
                        [1, 2, 3, 4], [0, 0.3, 0.35, 0.35] if quiet_hour else [0.15, 0.3, 0.3, 0.25])
                    if studio and not self.studio_fits(template_studio[studio, weekday], start, end,
                                                       capacity, STUDIOS[studio]):
                        continue
                    break
                else:
                    raise RuntimeError(f"Tidak ada jam kosong untuk kelas {code}")
                template_teacher[code, weekday].append((start, end))
                if studio:
                    template_studio[studio, weekday].append((start, end, capacity))
                self.class_list.append(dict(
                    teacher=code, weekday=weekday, start=start, end=end, studio=studio,
                    capacity=capacity, instrument=self.pick(instruments), seats=[]))

        # Pesan jam kelas reguler per tanggal dulu, agar trial/pengganti tidak menabraknya.
        for cls in self.class_list:
            for day in class_dates(cls):
                self.book(day, cls["start"], cls["end"], cls["teacher"], cls["studio"], cls["capacity"])

        for cls in self.class_list:
            hour = cls["start"] // 60
            # peluang kursi tambahan terisi; "pull" = daya tarik bagi siswa trial yang lanjut
            if hour < 16:
                fill, cls["pull"] = 0.10, 0  # siswa trial tidak ditempatkan di jam sepi
            elif cls["studio"] == "Kerobokan":
                fill, cls["pull"] = 0.30, 0.3
            else:
                fill, cls["pull"] = 0.60 + (0.2 if hour < 19 else 0), 1.0
            for index in range(cls["capacity"]):
                seat = {"students": [], "free_from": START}
                cls["seats"].append(seat)
                if index == 0:  # kursi tetap: kelas selalu berjalan
                    sid = self.new_student(cls["instrument"], date(2025, 6, 15))
                    seat["students"].append((sid, START, END))
                    seat["free_from"] = None
                elif self.chance(fill):
                    sid = self.new_student(cls["instrument"], date(2025, 6, 15))
                    self.occupy(seat, sid, START)

    def occupy(self, seat, sid, join):
        leave = join + timedelta(days=30 + int(self.rng.exponential(330)))
        if leave >= END:
            seat["students"].append((sid, join, END))
            seat["free_from"] = None
        else:
            seat["students"].append((sid, join, leave))
            seat["free_from"] = leave + timedelta(days=1)
            self.students[sid]["leave"] = leave
            self.students[sid]["row"]["status"] = "BERHENTI"
            self.students[sid]["row"]["updated_at"] = ts(leave, 20 * 60)

    # ---------- slot ----------
    def book(self, day, start, end, teacher, studio, seats):
        self.teacher_busy[teacher, day].append((start, end))
        if studio:
            self.studio_busy[studio, day].append((start, end, seats))

    def add_slot(self, day, start, end, teacher, instrument, studio, capacity, kind,
                 original=None, address=None):
        stamp = ts(day - timedelta(days=14), 9 * 60)
        row = self.add(
            "slot_jadwal", id=self.uid(), waktu_mulai=ts(day, start), waktu_selesai=ts(day, end),
            id_pengajar=self.teacher_id[teacher], id_instrumen=self.instrument_id[instrument],
            jenis_lokasi="STUDIO" if studio else "VISIT",
            id_studio=self.studio_id[studio] if studio else None, alamat_kunjungan=address,
            catatan_lokasi=None, kapasitas=capacity, status="SELESAI", jenis_sesi=kind,
            id_jadwal_reguler=None, id_slot_asal=original, dibuat_oleh=self.admin,
            created_at=stamp, updated_at=ts(day, end))
        if kind != "REGULER":  # kelas reguler sudah dipesan di classes()
            self.book(day, start, end, teacher, studio, capacity)
        self.slots[row["id"]] = dict(row=row, day=day, start=start, end=end, teacher=teacher,
                                     instrument=instrument, studio=studio, enrollments=[])
        return row["id"]

    def enroll(self, slot_id, sid, kind, confirmation):
        slot = self.slots[slot_id]
        # tidak boleh terdaftar sebelum siswanya ada / sebelum trialnya selesai
        stamp = max(slot["row"]["created_at"], self.students[sid]["ready"])
        row = self.add("pendaftaran", id=self.uid(), id_slot=slot_id, id_siswa=sid, jenis=kind,
                       status_konfirmasi=confirmation, status_kehadiran="BELUM_DICATAT",
                       created_at=stamp, updated_at=slot["row"]["waktu_selesai"])
        slot["enrollments"].append(row)
        self.student_busy[sid, slot["day"]].append((slot["start"], slot["end"]))
        return row

    def free_place(self, teacher, day, start, end, seats):
        """Studio yang muat bila pengajar bisa mengajar di jam itu, selain itu None."""
        busy = self.teacher_busy[teacher, day]
        if (day.weekday() not in self.workdays[teacher] or len(busy) >= DAILY_LIMIT
                or any(overlaps((start, end), x) for x in busy)):
            return None
        for studio in TEACHERS[teacher][1]:
            if self.studio_fits(self.studio_busy[studio, day], start, end, seats, STUDIOS[studio]):
                return studio
        return None

    # ---------- trial ----------
    def trials(self):
        span = (TRIAL_END - START).days + 1
        days = sorted(START + timedelta(days=int(d)) for d in self.rng.integers(0, span, N_TRIALS))
        followed = np.zeros(N_TRIALS, dtype=bool)
        followed[self.rng.permutation(N_TRIALS)[:round(N_TRIALS * FOLLOW_UP_SHARE)]] = True
        wants = np.zeros(N_TRIALS, dtype=bool)
        for group, rate in WANT_CONTINUE.items():
            index = self.rng.permutation(np.flatnonzero(followed == group))
            wants[index[:round(len(index) * rate)]] = True

        self.trial_list = []
        for wanted, follow, planned in zip(wants, followed, days):
            instrument = self.pick(INSTRUMENTS)
            teachers = [t for t, v in TEACHERS.items() if instrument in v[0]]
            for attempt in range(1000):
                day = min(planned + timedelta(days=attempt // 100), TRIAL_END)
                teacher = self.pick(teachers)
                start = self.pick(STARTS, [HOUR_WEIGHT[s // 60] for s in STARTS])
                end = start + 30
                studio = self.free_place(teacher, day, start, end, 1)
                if studio:
                    break
            else:
                raise RuntimeError("Tidak ada jam kosong untuk trial")
            sid = self.new_student(instrument, day - timedelta(days=21))
            slot_id = self.add_slot(day, start, end, teacher, instrument, studio, 1, "TRIAL")
            enrollment = self.enroll(slot_id, sid, "TRIAL", "DIKONFIRMASI")
            self.students[sid]["ready"] = ts(day + timedelta(days=1), 9 * 60)
            status = "TIDAK_LANJUT"
            if wanted:
                status = "AKTIF" if self.seat_student(sid, instrument, day) else "MENUNGGU_KEPUTUSAN"
            row = self.students[sid]["row"]
            if row["status"] != "BERHENTI":
                row["status"] = status
                row["updated_at"] = ts(day + timedelta(days=2), 10 * 60)
            self.trial_list.append(dict(slot=slot_id, enrollment=enrollment, follow=bool(follow),
                                        wanted=bool(wanted)))

    def seat_student(self, sid, instrument, trial_day):
        options = []
        for cls in self.class_list:
            if cls["instrument"] != instrument or not cls["studio"] or cls["start"] < 16 * 60:
                continue
            for seat in cls["seats"]:
                if seat["free_from"] is None:
                    continue
                join = max(trial_day + timedelta(days=2), seat["free_from"])
                first = join + timedelta(days=(cls["weekday"] - join.weekday()) % 7)
                if first <= min(trial_day + timedelta(days=45), END):
                    options.append((join, seat, cls["pull"]))
        if not options:
            return False
        join, seat, _ = self.pick(options, [o[2] for o in options])
        self.occupy(seat, sid, join)
        return True

    # ---------- sesi reguler, batal, reschedule ----------
    def regular_sessions(self):
        regular = []
        for cls in self.class_list:
            for day in class_dates(cls):
                present = [sid for seat in cls["seats"] for sid, a, b in seat["students"] if a <= day <= b]
                address = None
                if not cls["studio"]:
                    address = f"Alamat Kunjungan Dummy {self.students[present[0]]['row']['nama_panggilan']}"
                slot_id = self.add_slot(day, cls["start"], cls["end"], cls["teacher"], cls["instrument"],
                                        cls["studio"], cls["capacity"], "REGULER", address=address)
                for sid in present:
                    confirmation = "DIBATALKAN" if self.chance(CANCEL_RATE) else "DIKONFIRMASI"
                    self.enroll(slot_id, sid, "REGULER", confirmation)
                regular.append(slot_id)

        for slot_id in regular:
            slot = self.slots[slot_id]
            active = [e for e in slot["enrollments"] if e["status_konfirmasi"] != "DIBATALKAN"]
            if not active:
                self.cancel_slot(slot_id, "DIBATALKAN", None, "Semua siswa membatalkan (dummy)")
            elif self.chance(RESCHEDULE_RATE):
                self.reschedule(slot_id, active)

    def cancel_slot(self, slot_id, action, new_data, reason):
        row = self.slots[slot_id]["row"]
        old = {"status": "DIBUKA", "waktu_mulai": row["waktu_mulai"], "waktu_selesai": row["waktu_selesai"]}
        stamp = shift(row["waktu_mulai"], -48)
        row["status"], row["updated_at"] = "DIBATALKAN", stamp
        self.add("log_perubahan_jadwal", id=self.uid(), id_slot=slot_id, id_pelaku=self.admin,
                 aksi=action, data_lama=json.dumps(old),
                 data_baru=json.dumps(new_data or {**old, "status": "DIBATALKAN"}),
                 alasan=reason, dibuat_pada=stamp)

    def reschedule(self, slot_id, active):
        slot = self.slots[slot_id]
        row = slot["row"]
        for _ in range(60):
            day = slot["day"] + timedelta(days=int(self.rng.integers(1, 7)))
            start = self.pick(STARTS)
            end = start + slot["end"] - slot["start"]
            last_day = min(self.students[e["id_siswa"]]["leave"] for e in active)
            if day > last_day or end > CLOSE or any(
                    overlaps((start, end), x) for e in active for x in self.student_busy[e["id_siswa"], day]):
                continue
            studio = self.free_place(slot["teacher"], day, start, end, row["kapasitas"])
            if not studio:
                continue
            if row["jenis_lokasi"] == "VISIT":
                studio = None
            new_id = self.add_slot(day, start, end, slot["teacher"], slot["instrument"], studio,
                                   row["kapasitas"], "PENGGANTI", original=slot_id,
                                   address=row["alamat_kunjungan"])
            created = shift(row["waktu_mulai"], -48)  # dibuat saat sesi asal dibatalkan
            self.slots[new_id]["row"]["created_at"] = created
            for e in active:
                self.enroll(new_id, e["id_siswa"], e["jenis"], e["status_konfirmasi"])
            self.cancel_slot(slot_id, "PENGGANTI_DIBUAT",
                             {"id_slot_pengganti": new_id, "waktu_mulai": ts(day, start),
                              "waktu_selesai": ts(day, end)}, "Reschedule (dummy)")
            return

    # ---------- pengingat, kehadiran, follow-up ----------
    def notify(self, enrollment, slot, kind, scheduled, sent):
        student = self.students[enrollment["id_siswa"]]
        text = "Pengingat sesi les" if kind == "PENGINGAT" else "Follow-up trial"
        self.add("notifikasi", id=self.uid(), jenis=kind, penerima_tipe=student["recipient"],
                 nomor_tujuan=student["phone"], id_pendaftaran=enrollment["id"],
                 id_slot=slot["row"]["id"], kanal="WHATSAPP", isi_pesan=f"[DUMMY] {text}",
                 waktu_dijadwalkan=scheduled,
                 jam_offset_pengingat=24 if kind == "PENGINGAT" else None,
                 waktu_dikirim=scheduled if sent else None,
                 status="TERKIRIM" if sent else "GAGAL",
                 id_pesan_eksternal=f"dummy-{self.uid()}" if sent else None,
                 pesan_error=None if sent else "Pengiriman gagal (dummy)",
                 jumlah_percobaan=1 if sent else 3, created_at=enrollment["created_at"],
                 updated_at=scheduled)

    def attendance(self):
        held = []
        for slot in sorted(self.slots.values(), key=lambda s: (s["day"], s["start"])):
            if slot["row"]["status"] == "DIBATALKAN":
                continue
            for e in slot["enrollments"]:
                if e["status_konfirmasi"] == "DIBATALKAN":
                    continue
                reminded = False
                if self.chance(REMINDER_SHARE):
                    reminded = not self.chance(REMINDER_FAIL)
                    self.notify(e, slot, "PENGINGAT", shift(slot["row"]["waktu_mulai"], -24), reminded)
                held.append((e, slot, reminded))

        continuing = {t["enrollment"]["id"] for t in self.trial_list if t["wanted"]}
        draws = self.rng.random(len(held))
        base = {True: -2.5, False: -1.5}
        for _ in range(8):  # kalibrasi intercept agar rata-rata mendekati target
            missed = {True: [], False: []}
            history = defaultdict(lambda: [0, 0])  # id_siswa -> [tidak hadir, total]
            for (e, slot, reminded), draw in zip(held, draws):
                past_missed, past_total = history[e["id_siswa"]]
                logit = (base[reminded]
                         + 0.6 * (slot["start"] >= 19 * 60)
                         + 0.5 * (slot["day"].weekday() >= 5)
                         + 3.0 * ((past_missed + 0.5) / (past_total + 3.5) - 0.15)
                         + self.students[e["id_siswa"]]["propensity"])
                absent = e["id"] not in continuing and draw < 1 / (1 + np.exp(-logit))
                e["status_kehadiran"] = "TIDAK_HADIR" if absent else "HADIR"
                history[e["id_siswa"]][0] += int(absent)
                history[e["id_siswa"]][1] += 1
                missed[reminded].append(absent)
            for group, target in NO_SHOW_TARGET.items():
                rate = np.mean(missed[group])
                base[group] += np.log(target / (1 - target)) - np.log(rate / (1 - rate))

        for trial in self.trial_list:
            slot = self.slots[trial["slot"]]
            scheduled = shift(slot["row"]["waktu_selesai"], 24)
            if trial["follow"]:
                self.notify(trial["enrollment"], slot, "FOLLOW_UP_TRIAL", scheduled, True)
            elif self.chance(0.08):
                self.notify(trial["enrollment"], slot, "FOLLOW_UP_TRIAL", scheduled, False)

    def run(self):
        self.master()
        self.classes()
        self.trials()
        self.regular_sessions()
        self.attendance()
        frames = {name: pd.DataFrame(rows) for name, rows in self.rows.items()}
        frames["notifikasi"]["jam_offset_pengingat"] = frames["notifikasi"]["jam_offset_pengingat"].astype("Int64")
        return frames


# ---------- metrik (definisi dipakai juga oleh EDA) ----------
def teacher_load(t):
    """Slot tidak batal per minggu (Senin-Minggu WITA), minggu kosong = 0."""
    slots = t["slot_jadwal"].query("status != 'DIBATALKAN'")
    day = pd.to_datetime(slots["waktu_mulai"].str[:10])
    week = day - pd.to_timedelta(day.dt.weekday, unit="D")
    weeks = pd.date_range(START - timedelta(days=START.weekday()), END, freq="7D")
    table = pd.crosstab(slots["id_pengajar"], week).reindex(columns=weeks, fill_value=0)
    code = t["pengajar"].set_index("id")["kode_pengajar"]
    return table.mean(axis=1).rename(index=code).sort_index()


def no_show_by_reminder(t):
    e = t["pendaftaran"].query("status_kehadiran != 'BELUM_DICATAT'")
    n = t["notifikasi"].query("jenis == 'PENGINGAT' and status == 'TERKIRIM'")
    return e["status_kehadiran"].eq("TIDAK_HADIR").groupby(e["id"].isin(n["id_pendaftaran"])).mean()


def conversion_by_follow_up(t):
    e = t["pendaftaran"]
    n = t["notifikasi"].query("jenis == 'FOLLOW_UP_TRIAL' and status == 'TERKIRIM'")
    trial = e[e["jenis"] == "TRIAL"]
    continued = trial["id_siswa"].isin(e.loc[e["jenis"] == "REGULER", "id_siswa"])
    return continued.groupby(trial["id"].isin(n["id_pendaftaran"])).mean()


def pattern_summary(t):
    """Pola tambahan: efek jam, akhir pekan, riwayat, dan okupansi per studio-hari-jam."""
    s, e = t["slot_jadwal"], t["pendaftaran"]
    m = e[e["status_kehadiran"] != "BELUM_DICATAT"].merge(
        s[["id", "waktu_mulai"]].rename(columns={"id": "id_slot"}), on="id_slot").sort_values("waktu_mulai")
    absent = m["status_kehadiran"].eq("TIDAK_HADIR")
    day = pd.to_datetime(m["waktu_mulai"].str[:10])
    prior = absent.astype(int).groupby(m["id_siswa"]).cumsum() - absent
    groups = [("mulai >= 19.00", m["waktu_mulai"].str[11:13].astype(int) >= 19),
              ("akhir pekan", day.dt.weekday >= 5), ("pernah tidak hadir", prior > 0)]
    lines = [f"{label:20s} ya {absent[g].mean():.3f} | tidak {absent[~g].mean():.3f}" for label, g in groups]
    lines.append(f"tidak hadir total    {absent.mean():.3f} dari {len(m)} pendaftaran tercatat")
    live = s[s["status"] != "DIBATALKAN"]
    count = e[e["status_konfirmasi"] != "DIBATALKAN"].groupby("id_slot").size()
    occupancy = live["id"].map(count).fillna(0) / live["kapasitas"]
    combo = occupancy.groupby([live["id_studio"].fillna("VISIT"),
                               pd.to_datetime(live["waktu_mulai"].str[:10]).dt.weekday,
                               live["waktu_mulai"].str[11:16]]).mean()
    lines.append(f"okupansi rata-rata   {occupancy.mean():.3f}; studio-hari-jam < 50%: "
                 f"{int((combo < 0.5).sum())} dari {len(combo)}")
    name = t["studio"].set_index("id")["nama_studio"]
    hour = live["waktu_mulai"].str[11:13].astype(int)
    for label, key in [("per studio", live["id_studio"].map(name).fillna("VISIT")), ("per jam", hour)]:
        values = occupancy.groupby(key).mean()
        lines.append(f"okupansi {label:11s} " + ", ".join(f"{k}: {v:.2f}" for k, v in values.items()))
    return "\n".join(lines)


# ---------- validasi ----------
def validate(t):
    """Jumlah pelanggaran per aturan pada data bersih; semuanya harus 0."""
    out = {}
    slot, enr = t["slot_jadwal"], t["pendaftaran"]
    live = slot[slot["status"] != "DIBATALKAN"].copy()
    live["day"] = live["waktu_mulai"].str[:10]
    active = enr[(enr["status_konfirmasi"] != "DIBATALKAN") & enr["id_slot"].isin(live["id"])]
    joined = active.merge(live, left_on="id_slot", right_on="id", suffixes=("_e", ""))

    def clashes(frame, key):
        g = frame.sort_values([key, "waktu_mulai"])
        same = (g[key] == g[key].shift()) & (g["day"] == g["day"].shift())
        return int((same & (g["waktu_mulai"] < g["waktu_selesai"].shift())).sum())

    out["pengajar > 5 sesi/hari"] = int((live.groupby(["id_pengajar", "day"]).size() > DAILY_LIMIT).sum())
    weekday = pd.to_datetime(live["day"])
    week = weekday - pd.to_timedelta(weekday.dt.weekday, unit="D")
    out["pengajar > 5 hari kerja/minggu"] = int(
        (live.groupby([live["id_pengajar"], week])["day"].nunique() > WORKDAYS).sum())
    out["bentrok jam pengajar"] = clashes(live, "id_pengajar")
    out["bentrok jam siswa"] = clashes(joined, "id_siswa")
    per_slot = active.groupby("id_slot").size()
    out["peserta > kapasitas slot"] = int((per_slot > slot.set_index("id").loc[per_slot.index, "kapasitas"]).sum())
    cap = t["studio"].set_index("id")["kapasitas_maks"]
    in_studio = joined[joined["jenis_lokasi"] == "STUDIO"]
    minute = lambda s: s.str[11:13].astype(int) * 60 + s.str[14:16].astype(int)
    over = 0
    for bucket in STARTS:
        mask = (minute(in_studio["waktu_mulai"]) < bucket + 30) & (minute(in_studio["waktu_selesai"]) > bucket)
        used = in_studio[mask].groupby(["id_studio", "day"]).size()
        over += int((used > cap.reindex(used.index.get_level_values(0)).values).sum())
    out["studio > kapasitas_maks per 30 menit"] = over
    studio = slot[slot["jenis_lokasi"] == "STUDIO"]
    visit = slot[slot["jenis_lokasi"] == "VISIT"]
    out["kapasitas slot > kapasitas studio"] = int((studio["kapasitas"] > studio["id_studio"].map(cap)).sum())
    out["aturan lokasi STUDIO/VISIT"] = int(
        studio["id_studio"].isna().sum() + studio["alamat_kunjungan"].notna().sum()
        + visit["id_studio"].notna().sum() + visit["alamat_kunjungan"].isna().sum()
        + (visit["kapasitas"] != 1).sum())
    start, end = minute(slot["waktu_mulai"]), minute(slot["waktu_selesai"])
    out["jam di luar 14.00-20.00 / durasi salah"] = int(
        ((start < OPEN) | (end > CLOSE) | (start % 30 != 0) | ~(end - start).isin(DURATIONS)).sum())

    def missing_pair(left, link, columns):
        merged = left.merge(link[columns].drop_duplicates(), on=columns, how="left", indicator=True)
        return int((merged["_merge"] == "left_only").sum())

    out["pengajar di luar studionya"] = missing_pair(studio, t["pengajar_studio"], ["id_pengajar", "id_studio"])
    out["pengajar di luar instrumennya"] = missing_pair(slot, t["pengajar_instrumen"], ["id_pengajar", "id_instrumen"])
    all_enr = enr.merge(slot[["id", "id_instrumen", "status"]].rename(columns={"id": "id_slot"}), on="id_slot")
    out["siswa di luar instrumennya"] = missing_pair(all_enr, t["siswa_instrumen"], ["id_siswa", "id_instrumen"])
    held = (all_enr["status"] != "DIBATALKAN") & (all_enr["status_konfirmasi"] != "DIBATALKAN")
    recorded = all_enr["status_kehadiran"] != "BELUM_DICATAT"
    out["status kehadiran tidak konsisten"] = int(
        (held != recorded).sum() + (recorded & (all_enr["status_konfirmasi"] != "DIKONFIRMASI")).sum())
    original = slot.set_index("id")["status"]
    repl = slot[slot["jenis_sesi"] == "PENGGANTI"]
    out["PENGGANTI tanpa slot asal DIBATALKAN"] = int((repl["id_slot_asal"].map(original) != "DIBATALKAN").sum())

    born = enr["id_siswa"].map(t["siswa"].set_index("id")["created_at"])
    out["pendaftaran sebelum siswa/slot dibuat"] = int(
        ((enr["created_at"] < born) | (enr["created_at"] >= enr["id_slot"].map(
            slot.set_index("id")["waktu_mulai"]))).sum())

    regular = enr[enr["jenis"] == "REGULER"].merge(
        slot[["id", "waktu_mulai"]].rename(columns={"id": "id_slot"}), on="id_slot")
    status = t["siswa"].set_index("id")["status"]
    has_regular = status.index.isin(regular["id_siswa"])
    stopped = t["siswa"].set_index("id")["updated_at"][status == "BERHENTI"]
    left = regular["id_siswa"].map(stopped)
    trial_ids = enr.loc[enr["jenis"] == "TRIAL", "id_siswa"]
    out["status siswa tidak sesuai pendaftaran"] = int(
        (status.isin(["TIDAK_LANJUT", "MENUNGGU_KEPUTUSAN"]) & has_regular).sum()
        + (status.reindex(trial_ids[trial_ids.isin(regular["id_siswa"])]).isin(["AKTIF", "BERHENTI"]) == False).sum()
        + (left.notna() & (regular["waktu_mulai"] > left.fillna(""))).sum())

    out["enum tidak valid"] = sum(int((~t[tb][col].isin(v)).sum()) for (tb, col), v in ENUMS.items())
    references = {
        "id_pengguna": "pengguna", "dibuat_oleh": "pengguna", "id_pelaku": "pengguna",
        "id_cabang": "cabang", "id_studio": "studio", "id_pengajar": "pengajar",
        "id_instrumen": "instrumen", "id_wali": "wali", "id_siswa": "siswa",
        "id_slot": "slot_jadwal", "id_slot_asal": "slot_jadwal", "id_pendaftaran": "pendaftaran"}
    out["foreign key putus"] = sum(
        int((~df[col].dropna().isin(t[ref]["id"])).sum())
        for df in t.values() for col, ref in references.items() if col in df.columns)
    uniques = [("pendaftaran", ["id_slot", "id_siswa"]), ("wali", ["no_whatsapp"]),
               ("pengajar_instrumen", ["id_pengajar", "id_instrumen"]),
               ("pengajar_studio", ["id_pengajar", "id_studio"]),
               ("siswa_instrumen", ["id_siswa", "id_instrumen"]),
               ("notifikasi", ["id_slot", "id_pendaftaran", "jenis", "penerima_tipe"])]
    uniques += [(name, ["id"]) for name, df in t.items() if "id" in df.columns]
    out["duplikat pada kunci unik"] = sum(int(t[tb].duplicated(cols).sum()) for tb, cols in uniques)
    phones = pd.concat([df[c].dropna() for df in t.values()
                        for c in ("no_whatsapp", "nomor_tujuan") if c in df.columns])
    out["format nomor WA salah"] = int((~phones.str.match(r"^62000\d{8}$")).sum())
    contact = t["siswa"].merge(t["wali"][["id", "no_whatsapp"]].rename(
        columns={"id": "id_wali", "no_whatsapp": "wa_wali"}), on="id_wali", how="left")
    contact["kontak"] = contact["wa_wali"].fillna(contact["no_whatsapp"])
    sent = t["notifikasi"].merge(enr[["id", "id_siswa"]].rename(columns={"id": "id_pendaftaran"}),
                                 on="id_pendaftaran")
    out["nomor_tujuan tidak sesuai kontak"] = int(
        (sent["id_siswa"].map(contact.set_index("id")["kontak"]) != sent["nomor_tujuan"]).sum())
    return out


# ---------- data kotor ----------
def inject_dirt(tables, seed):
    """Salinan kotor (~2% baris per jenis). Semua kerusakan bisa dipulihkan saat wrangling."""
    rng = np.random.default_rng(seed + 1)
    dirty = {name: df.copy() for name, df in tables.items()}
    log = []

    def corrupt(table, column, label, change):
        df = dirty[table]
        filled = df.index[df[column].notna()]
        chosen = rng.choice(filled, max(1, round(len(filled) * DIRT_RATE)), replace=False)
        if change is None:
            df.loc[chosen, column] = None
        else:
            df.loc[chosen, column] = [change(v) for v in df.loc[chosen, column]]
        log.append((table, column, label, len(chosen)))

    def messy_enum(value):
        return [value.lower(), f" {value} ", value.title()][int(rng.integers(3))]

    def local_format(value):
        return datetime.fromisoformat(value).strftime("%d/%m/%Y %H:%M")

    def messy_phone(value):
        return ["+" + value, "0" + value[2:]][int(rng.integers(2))]

    for table, column in [("siswa", "status"), ("pendaftaran", "status_kehadiran"),
                          ("pendaftaran", "status_konfirmasi"), ("slot_jadwal", "jenis_sesi"),
                          ("notifikasi", "status")]:
        corrupt(table, column, "enum beda huruf/spasi", messy_enum)
    for table, column in [("slot_jadwal", "waktu_mulai"), ("pendaftaran", "created_at"),
                          ("notifikasi", "waktu_dikirim")]:
        corrupt(table, column, "format tanggal dd/mm/YYYY HH:MM (WITA)", local_format)
    for table, column in [("wali", "no_whatsapp"), ("siswa", "no_whatsapp"),
                          ("notifikasi", "nomor_tujuan")]:
        corrupt(table, column, "awalan +62 atau 0", messy_phone)
    for column in ["nama_panggilan", "tanggal_lahir", "alamat"]:
        corrupt("siswa", column, "nilai kosong", None)
    for table in ["siswa", "wali", "slot_jadwal", "pendaftaran", "notifikasi"]:
        df = dirty[table]
        copies = df.iloc[rng.choice(len(df), max(1, round(len(df) * DIRT_RATE)), replace=False)]
        dirty[table] = pd.concat([df, copies]).sample(frac=1, random_state=seed).reset_index(drop=True)
        log.append((table, "(seluruh baris)", "baris duplikat", len(copies)))
    return dirty, pd.DataFrame(log, columns=["tabel", "kolom", "jenis", "jumlah"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--no-dirt", action="store_true", help="tulis data bersih ke data/raw/")
    args = parser.parse_args()

    generator = Generator(args.seed)
    tables = generator.run()
    violations = validate(tables)
    load = teacher_load(tables)

    print("== Pelanggaran (data bersih) ==")
    for rule, count in violations.items():
        print(f"{count:6d}  {rule}")
    print("== Rata-rata sesi/minggu (ambang 80% = 20) ==")
    print(load.round(2).to_string())
    print("== Tidak hadir: pengingat terkirim? ==")
    print(no_show_by_reminder(tables).round(3).to_string())
    print("== Lanjut les: follow-up terkirim? ==")
    print(conversion_by_follow_up(tables).round(3).to_string())

    assert not any(violations.values()), "Ada pelanggaran aturan"
    assert sorted(load[load > 0.8 * WEEKLY_LIMIT].index) == OVERLOAD, "Pola beban pengajar meleset"

    output, log = (tables, None) if args.no_dirt else inject_dirt(tables, args.seed)
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    for name, df in output.items():
        df.to_csv(RAW_DIR / f"{name}.csv", index=False)
    print("== Pola tidak hadir & okupansi ==")
    print(pattern_summary(tables))
    print("== Status siswa ==")
    print(tables["siswa"]["status"].value_counts().to_string())
    print("== Baris per CSV (bersih -> ditulis) ==")
    for name, df in output.items():
        print(f"{name:22s} {len(tables[name]):7d} -> {len(df):7d}")
    if log is not None:
        print("== Data kotor ==")
        print(log.to_string(index=False))


if __name__ == "__main__":
    main()
