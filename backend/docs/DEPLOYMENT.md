# Deployment Backend Sunar Sanggita

## Prasyarat VPS

- Ubuntu LTS atau distribusi Linux setara
- Docker Engine dan Docker Compose plugin
- Domain/subdomain untuk API
- Nginx atau reverse proxy setara
- HTTPS aktif
- Port publik hanya `80` dan `443`; PostgreSQL tidak dipublikasikan

## Persiapan

1. Salin source code ke VPS melalui repository tim.
2. Salin `.env.production.example` menjadi `.env.production`.
3. Ganti seluruh nilai contoh dengan secret production.
4. Jangan commit `.env.production`.

Secret dapat dibuat dengan:

```bash
openssl rand -base64 48
```

## Menjalankan layanan

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml build
docker compose --env-file .env.production -f docker-compose.prod.yml up -d
docker compose --env-file .env.production -f docker-compose.prod.yml ps
docker compose --env-file .env.production -f docker-compose.prod.yml logs --tail=100 api
```

Container API menjalankan `prisma migrate deploy` sebelum server dimulai.

## Smoke test

```bash
curl -i http://127.0.0.1:3000/api/health
curl -i http://127.0.0.1:3000/api
```

Hasil health check harus HTTP 200 dan berisi `"success":true`.

## Reverse proxy Nginx

Contoh blok server:

```nginx
server {
    listen 80;
    server_name api.example.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Aktifkan HTTPS menggunakan Certbot atau layanan sertifikat yang disepakati tim.

## Backup database

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" > backup.sql
```

Simpan backup terenkripsi di lokasi yang tidak berada pada VPS yang sama.

## Update aplikasi

```bash
git pull
docker compose --env-file .env.production -f docker-compose.prod.yml build api
docker compose --env-file .env.production -f docker-compose.prod.yml up -d api
docker compose --env-file .env.production -f docker-compose.prod.yml logs --tail=100 api
```

## Rollback

- Gunakan tag image atau commit Git sebelumnya.
- Jangan menghapus volume PostgreSQL.
- Migration database yang destruktif wajib disertai rencana rollback dan backup.

## Checklist sebelum produksi

- JWT secret bukan nilai development.
- Password PostgreSQL kuat dan berbeda dari password lokal.
- `.env` tidak ada di repository.
- CORS hanya mengizinkan domain frontend resmi.
- PostgreSQL tidak memiliki port publik.
- Health check sehat.
- Login, jadwal, kuota, dan notifikasi diuji.
- Backup database berhasil dibuat dan diuji pemulihannya.
