# API Sistem Pemesanan Tiket Konser

REST API backend untuk pemesanan tiket konser dengan autentikasi JWT dan pembatasan akses berdasarkan role (Pembeli dan Admin).

- Link Vercel: https://0217-sistem-pemesanan-tiket-konser.vercel.app
- Dokumentasi Swagger: https://0217-sistem-pemesanan-tiket-konser.vercel.app/api-docs
- Cek server: https://0217-sistem-pemesanan-tiket-konser.vercel.app/api/health
- ERD dan Use Case Diagram: https://docs.google.com/document/d/1QScPipGZ6i1mYgFfM7_zGMp0b46UE8DLwSLYxuFM734/edit?usp=sharing

## Fitur

- Register, login, refresh token, dan logout.
- Dua role: **Pembeli** dan **Admin**.
- Lima fitur dengan CRUDS lengkap: **Pengguna, Konser, Tiket, Pemesanan, Pembayaran** (pencarian memakai `?q=`).
- Pembeli memesan tiket (stok berkurang otomatis) dan membayar. Admin mengonfirmasi pembayaran, lalu status pemesanan berubah menjadi dikonfirmasi.
- Pembeli hanya dapat melihat pemesanan dan pembayaran miliknya sendiri.

## Penggunaan API

Semua endpoint berada di bawah `/api`. Lakukan `POST /login`, lalu kirim `accessToken` pada header `Authorization: Bearer <accessToken>` (di Swagger UI, tempel token pada tombol **Authorize**). Rincian request dan response lengkap tersedia di Swagger UI.

| Modul | Endpoint | Akses |
|---|---|---|
| Authentication | `POST /register`, `/login`, `/refresh-token`, `/logout` | Publik (logout: login) |
| Pengguna | `GET /pengguna`, `POST /pengguna`, `GET/PUT/DELETE /pengguna/:id` | Admin |
| Konser | `GET /konser`, `GET /konser/:id` | Semua yang login |
| | `POST /konser`, `PUT/DELETE /konser/:id` | Admin |
| Tiket | `GET /tiket`, `GET /tiket/:id` | Semua yang login |
| | `POST /tiket`, `PUT/DELETE /tiket/:id` | Admin |
| Pemesanan | `GET /pemesanan`, `GET /pemesanan/:id` | Login (pembeli hanya miliknya) |
| | `POST /pemesanan`, `PUT /pemesanan/:id/batal` | Pembeli |
| | `PUT /pemesanan/:id/status`, `DELETE /pemesanan/:id` | Admin |
| Pembayaran | `GET /pembayaran`, `GET /pembayaran/:id` | Login (pembeli hanya miliknya) |
| | `POST /pembayaran` | Pembeli |
| | `PUT /pembayaran/:id/konfirmasi`, `DELETE /pembayaran/:id` | Admin |

## Progress Mingguan (Weekly Progress)

### Minggu 1 (14 Desember 2026 - 20 Desember 2026)

- **Perancangan Sistem:** penyusunan ERD (5 entitas utama, ditambah tabel pendukung RefreshToken dan DetailPemesanan) dan Use Case Diagram dengan dua role, Pembeli dan Admin.
- **Inisialisasi Proyek dan Basis Data:** pembuatan struktur proyek, konfigurasi PostgreSQL dan Sequelize (development dan production), koneksi dan sinkronisasi database, serta tujuh model beserta relasinya.

> Catatan: pengerjaan diunggah ke GitHub secara bertahap mulai 21 Desember 2026.

### Minggu 2 (21 Desember 2026 - 27 Desember 2026)

- **Autentikasi dan Otorisasi:** register, login, JWT access token, refresh token, dan logout dengan bcrypt, serta middleware verifikasi token dan pembatasan role.
- **Fitur Utama:** CRUDS pengguna, konser, tiket, pemesanan, dan pembayaran, termasuk validasi input, penanganan error, dan pencegahan penghapusan data yang masih terkait.
- **Dokumentasi:** Swagger UI dan `openapi.json` untuk seluruh endpoint.
- **Pengujian:** pengujian alur utama (register, login, pemesanan, pembayaran, konfirmasi), pencarian, dan penolakan akses lewat Swagger UI.
- **Deployment:** database di Supabase dan aplikasi di Vercel, dengan Swagger UI dapat diakses online.

### Minggu 3 (28 Desember 2026 - 29 Desember 2026) - rencana

- Pengecekan akhir deployment dan dokumentasi.
- Presentasi dan demo API (rencana 29 Desember 2026).