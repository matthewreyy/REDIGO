# REDIGO — Platform Komunitas Badminton

**REDIGO** adalah platform komunitas badminton berbasis web yang menghubungkan **Pemain (`player`)**, **Penyelenggara Kegiatan (`host`)**, **Pengelola GOR (`gor_manager`)**, dan **Admin (`admin`)** dalam satu ekosistem terintegrasi. 

---

## Arsitektur & Tech Stack

| Layer | Teknologi | Deployment |
| :--- | :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS | Vercel (`SPA` dengan `vercel.json`) |
| **Backend** | Node.js, Express.js, JWT, bcrypt | Railway |
| **Database** | PostgreSQL (Views, Triggers, Stored Procedures) | Supabase (Session Pooler) |

---

## Fitur Utama per Peran

* **Player (`player`):**
  * Menjelajahi katalog kegiatan *sparring* dan *turnamen* yang masih terbuka beserta sisa kuota.
  * Mendaftar ke kegiatan dengan validasi kuota & pencegahan pendaftaran ganda otomatis.
  * Melihat tagihan *split-bill* patungan biaya dan mengunggah bukti pembayaran (QRIS, Transfer Bank, atau Tunai untuk *sparring*).
  * Membatalkan pendaftaran yang belum terverifikasi dan memperbarui profil akun.
  * Memberikan rating keterampilan (*skill*) dan sportivitas kepada rekan main setelah kegiatan selesai (`completed`).
  * Mengajukan kenaikan peran menjadi `host`.
* **Host (`host`):**
  * Menerbitkan kegiatan *sparring* maupun *turnamen* dengan mengunci slot jadwal lapangan yang tersedia.
  * Memperbarui detail kegiatan (`title`, `description`, `rules`) dan mengubah status kegiatan (`open`, `full`, `completed`, `cancelled`).
  * Memantau rekap peserta, biaya, serta memverifikasi atau menolak pembayaran peserta (konfirmasi registrasi otomatis saat lunas).
* **Pengelola GOR (`gor_manager`):**
  * Mengelola data lapangan (nomor lapangan, jenis lantai, tarif sewa per jam).
  * Membuat dan mengatur status slot jadwal operasional (`available`, `booked`, `maintenance`) dengan pencegahan jadwal bentrok.
  * Memantau riwayat pemakaian lapangan di GOR yang dikelola.
* **Admin (`admin`):**
  * Mengelola seluruh akun pengguna dan peran (`user_roles`).
  * Meninjau pengajuan peran host (`host_requests`: *approve* / *reject*).
  * Mengawasi dan mengelola seluruh data GOR, lapangan, jadwal, dan kegiatan di platform.

---

## Struktur Proyek

```text
REDIGO/
├── backend/
│   └── src/
│       ├── server.js               # Entry point Express & konfigurasi CORS
│       ├── db.js                   # Koneksi PostgreSQL (SSL otomatis untuk Supabase)
│       ├── middleware/
│       │   └── auth.js             # Verifikasi JWT & reload role terbaru dari DB
│       ├── routes/
│       │   ├── auth.js             # Register, login, & profil (/api/auth/me)
│       │   ├── users.js            # Manajemen user & role (admin)
│       │   ├── gors.js             # Daftar GOR
│       │   ├── courts.js           # CRUD lapangan & tambah slot jadwal
│       │   ├── courtSchedules.js   # Daftar & update status slot jadwal
│       │   ├── events.js           # Katalog event, manage event, & update status
│       │   ├── registrations.js    # Daftar & batalkan registrasi
│       │   ├── payments.js         # Submit, verifikasi, & tolak pembayaran
│       │   └── rankings.js         # Statistik publik, ranking, & rating
│       └── ...                     # File utilitas/route lain (mis. pgError.js, host requests)
├── database/
│   └── redigo.sql                  # Skema tabel, constraint, trigger, view, SP, & seed data
├── frontend/
│   ├── src/
│   │   ├── App.tsx                 # Routing SPA (BrowserRouter)
│   │   └── ...                     # Context (Auth/Redigo), helper API, tipe data, layout, & pages
│   └── vercel.json                 # Rewrite SPA ke /index.html untuk Vercel
├── reference/                      # Dokumen/file referensi proyek
├── .gitignore
└── README.md
```

---

## Persiapan Database (`redigo.sql`)

1. Buat project PostgreSQL baru di **Supabase** (atau gunakan PostgreSQL lokal).
2. Buka **SQL Editor** dan jalankan seluruh isi file **`redigo.sql`**.
3. Pastikan seluruh objek basis data telah terbentuk:
   * **14 Tabel:** `users`, `roles`, `user_roles`, `gor`, `courts`, `court_schedules`, `events`, `sparring_details`, `tournament_details`, `registrations`, `cost_splits`, `payments`, `level_ratings`, `host_requests`.
   * **6 Views:** `v_event_quota`, `v_payment_status`, `v_court_usage_history`, `v_player_rating_summary`, `v_event_cost_recap`, `v_event_listing`.
   * **6 Stored Procedures:** `sp_register_player`, `sp_create_sparring_event`, `sp_create_tournament_event`, `sp_update_event`, `sp_verify_payment`, `sp_add_rating`.
   * **2 Triggers:** `trg_slot_no_overlap`, `trg_validate_tournament_full_payment`.

---

## Run Lokal

### 1. Backend
```bash
cd backend
npm install
```
Buat file `backend/.env`:
```env
PORT=5001
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/redigo
PGSSL=false
JWT_SECRET=ganti_dengan_secret_acak_yang_kuat
CORS_ORIGIN=http://localhost:5173
```
Jalankan server backend:
```bash
npm run dev
```

### 2. Frontend
```bash
cd frontend
npm install
```
Buat file `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000
```
Jalankan server pengembangan Vite:
```bash
npm run dev
```

---

## Konfigurasi Deployment Produksi

### Backend — Railway
* Gunakan **Session Pooler** Supabase (`*.pooler.supabase.com:5432`) pada `DATABASE_URL` untuk kompatibilitas IPv4.
* SSL diaktifkan otomatis oleh `backend/src/db.js` untuk domain `supabase.com` / `supabase.co`.
* Variabel *environment* yang diperlukan:
  * `DATABASE_URL` — URI Session Pooler Supabase
  * `JWT_SECRET` — String acak yang kuat
  * `CORS_ORIGIN` — URL frontend Vercel (tanpa trailing slash `/`, mendukung multi-origin dipisah koma)
* Cek kesehatan koneksi melalui endpoint: `GET https://<domain-railway>/api/health`

### Frontend — Vercel
* **Root Directory:** `frontend`
* **Framework Preset:** `Vite` (`npm run build`, output `dist`)
* **Environment Variable:** `VITE_API_URL=https://<domain-railway>` (tanpa trailing slash `/`)
* File `frontend/vercel.json` otomatis menangani rewrite SPA agar tidak terjadi error `404` saat refresh di halaman selain `/`.

---

## Ringkasan Endpoint API

| Endpoint | Akses | Fungsi |
| :--- | :--- | :--- |
| `GET /api/health` | Publik | Cek status server & koneksi database |
| `GET /api/stats` | Publik | Statistik agregat platform |
| `GET /api/gors` | Publik | Daftar GOR & jumlah lapangan |
| `GET /api/events/catalog` | Publik | Katalog kegiatan terbuka |
| `GET /api/court-schedules` | Publik | Daftar slot jadwal lapangan |
| `POST /api/auth/register` & `/login` | Publik | Registrasi akun baru & autentikasi JWT |
| `GET/PUT /api/auth/me` | Login | Lihat & perbarui profil sendiri |
| `GET /api/events/manage` | `host`, `gor_manager`, `admin` | Daftar seluruh kegiatan & rekap |
| `PATCH /api/events/:id/status` | `host` (pemilik), `admin` | Ubah status kegiatan |
| `POST/PUT /api/courts` | `gor_manager`, `admin` | Tambah & ubah data lapangan |
| `POST /api/courts/:id/schedules` | `gor_manager`, `admin` | Tambah slot jadwal baru |
| `PATCH /api/court-schedules/:id/status` | `gor_manager`, `admin` | Ubah status slot (`available`/`maintenance`) |
| `POST /api/registrations` | `player` | Daftar kegiatan (`sp_register_player`) |
| `PATCH /api/registrations/:id/cancel` | Pemilik, `admin` | Batalkan pendaftaran aktif |
| `POST /api/payments` & verify/reject | `player`, `host`, `admin` | Setor & verifikasi pembayaran |
| `GET/PUT /api/users` | `admin` | Kelola pengguna & hak akses |

---

## Akun Demo (Seed Database)

| Nama | Email | Peran |
| :--- | :--- | :--- |
| Andi Pratama | `andi@mail.com` | `player` |
| Budi Santoso | `budi@mail.com` | `player`, `host` |
| Citra Lestari | `citra@mail.com` | `player` |
| Dewi Anggraini | `dewi@mail.com` | `gor_manager` |
| Eko Wijaya | `eko@mail.com` | `player` |
| Admin Redigo | `admin@redigo.id` | `admin` |

> **Catatan Keamanan:** Akun seed bawaan pada `redigo.sql` menggunakan placeholder `contohhash` untuk memudahkan demo presentasi, sedangkan seluruh akun baru yang didaftarkan melalui aplikasi wajib melewati validasi hash `bcrypt` secara ketat.
