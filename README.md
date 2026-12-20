# FlipPlay - Aplikasi Katalog Anime, Manga, dan Drama (Modul 6)

Praktikum Pemrograman Web Modul 6, Laboratorium Informatika, Universitas Muhammadiyah Malang (UMM).

## 1. Deskripsi Project

FlipPlay adalah aplikasi katalog hiburan digital untuk konten Anime, Manga, dan Drama. Project ini melanjutkan backend REST API Laravel 12 dari Modul 4 dan 5 (CRUD, relasi Many-to-Many koleksi pengguna, autentikasi JWT, role authorization, Creator Studio, upload file, dan CORS), lalu menghubungkannya dengan frontend HTML5, CSS, dan Vanilla JavaScript melalui Fetch API dan FormData.

## 2. Fitur Aplikasi

- Katalog publik dengan data langsung dari database melalui `GET /api/media` (tanpa dummy data).
- Pencarian berdasarkan judul (`?search=`), filter jenis media (`Anime`, `Manga`, `Drama`), pagination dari `meta` Laravel, dan modal detail media (`GET /api/media/{id}`).
- Autentikasi JWT di frontend: registrasi akun (`role: user`), login dengan penyimpanan `token` dan `userRole` di `localStorage`, pengecekan profil (`/api/auth/me`), serta logout dengan `try...finally` ke `/api/auth/logout`.
- Koleksi pengguna (`Koleksi Saya`): simpan dan hapus media dari watchlist via `/api/users/{user}/collection` untuk pengguna yang sudah login.
- Tampilan berbasis role: menu Creator Studio disembunyikan dari pengunjung dan role `user`, hanya muncul untuk role `creator`.
- Route guard pada `creator-studio.html`: pengunjung tanpa token maupun akun `user` diarahkan ke `login.html` disertai pesan alasan pengalihan.
- Creator Studio: tambah konten baru, edit konten (mendukung upload ulang cover via `POST` + `_method=PATCH`), upload gambar cover menggunakan `FormData`, pratinjau gambar, dan hapus konten dengan modal konfirmasi.
- Loading state, tombol submit nonaktif selama request, penanganan error `401` (auto redirect ke login dengan pesan sesi berakhir), `403` (akses ditolak tanpa crash), `404`, `422` (tampil per field), `500`, dan kegagalan koneksi.

## 3. Teknologi yang Digunakan

Backend:
- Laravel 12 (PHP >= 8.2)
- MySQL (development lokal)
- `php-open-source-saver/jwt-auth` (JWT Authentication)
- Laravel Storage (`public` disk)

Frontend:
- HTML5 dan CSS3 (Dark cinema-editorial palette yang melanjutkan identitas Modul 2)
- Vanilla JavaScript (ES Modules, Fetch API, FormData, LocalStorage, async/await)
- Vite 6 sebagai bundler dan dev server multi-halaman (tanpa framework UI tambahan)

Pengujian dan dokumentasi:
- PHPUnit (Laravel Feature Tests)
- Postman Collection v2.1

## 4. Struktur Folder

```text
Demo/
  app/
    Http/Controllers/        # AuthController, MediaController, UserCollectionController
    Http/Middleware/         # CheckRole (role:creator)
    Http/Requests/           # LoginRequest, RegisterRequest, StoreMediaRequest, UpdateMediaRequest
    Http/Resources/          # MediaResource, UserResource
    Models/                  # User, Media
  config/
    auth.php                 # Guard api (driver jwt)
    cors.php                 # Konfigurasi CORS berbasis CORS_ALLOWED_ORIGINS
    filesystems.php          # Disk public -> storage/app/public
  database/
    migrations/
    seeders/                 # DatabaseSeeder, CreatorSeeder
  frontend/
    index.html               # Halaman katalog utama FlipPlay
    login.html               # Halaman login JWT
    register.html            # Halaman registrasi akun user
    creator-studio.html      # Halaman Creator Studio (khusus creator)
    css/styles.css           # Stylesheet terpusat responsif
    js/
      config.js              # Base URL terpusat (VITE_API_BASE_URL) & key storage
      api.js                 # Pembungkus apiFetch() dan handleExpiredSession()
      auth.js                # Fungsi auth, localStorage sesi, dan route guard
      ui.js                  # Helper DOM aman (anti-XSS), banner, error field, modal
      navigation.js          # Header, menu role-based, dan mobile drawer
      home.js                # Logika katalog, filter, pagination, detail, koleksi
      register.js            # Logika form registrasi
      login.js               # Logika form login & tampilan pesan pengalihan
      creator-studio.js      # Logika CRUD Creator Studio & upload FormData
    .env.example
    package.json
    vite.config.js
    vercel.json
  routes/api.php
  tests/Feature/             # FlipPlayApiTest, Modul5FeatureTest
  API.md                     # Dokumentasi lengkap endpoint API
  FlipPlay_API.postman_collection.json
  README.md
  .env.example
```

Catatan: source code OOP Modul 3 (`src/`, `index.php`) tetap dipertahankan dan tidak diubah.

## 5. Prasyarat Instalasi

- PHP `>= 8.2` dengan ekstensi `pdo_mysql`, `pdo_sqlite`, `mbstring`, `openssl`, `fileinfo`, `gd`
- Composer 2.x
- Node.js `>= 18` dan npm
- MySQL Server (misalnya Laragon atau XAMPP) pada port `3306`
- Postman (untuk pengujian endpoint secara manual)

## 6. Instalasi Backend

```bash
composer install
```

## 7. Konfigurasi Database

Buat database MySQL lokal sebelum menjalankan migrasi:

```sql
CREATE DATABASE IF NOT EXISTS flipplay_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

## 8. Konfigurasi Environment

### Backend (`.env`)

Salin `.env.example` menjadi `.env`, lalu sesuaikan koneksi database dan CORS:

```bash
cp .env.example .env
php artisan key:generate
php artisan jwt:secret
```

Pengaturan penting di `.env` backend:

```env
APP_URL=http://127.0.0.1:8000
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:5500,http://127.0.0.1:5500

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=flipplay_db
DB_USERNAME=root
DB_PASSWORD=
```

### Frontend (`frontend/.env`)

Salin `frontend/.env.example` menjadi `frontend/.env`:

```bash
cp frontend/.env.example frontend/.env
```

Isi `frontend/.env`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api
```

Pastikan file `.env` dan `frontend/.env` tidak ikut ter-commit ke repository (keduanya sudah terdaftar di `.gitignore`).

## 9. Migration dan Seeder

Jalankan migrasi dan seeder pada database baru:

```bash
php artisan migrate --seed
```

Perintah tersebut akan membuat tabel `users`, `media`, `media_user`, beserta data awal katalog media, akun user, dan akun creator melalui `CreatorSeeder`.

## 10. Storage Link

Agar gambar cover yang diunggah ke `storage/app/public/media/covers` dapat diakses melalui `cover_url` dari API, jalankan:

```bash
php artisan storage:link
```

Pada Windows, jika `public/storage` pernah tersalin sebagai folder biasa yang kosong, hapus folder kosong tersebut terlebih dahulu lalu jalankan ulang `php artisan storage:link`.

## 11. Menjalankan Backend

```bash
php artisan serve --host=127.0.0.1 --port=8000
```

Backend berjalan di `http://127.0.0.1:8000` dengan base URL API `http://127.0.0.1:8000/api`.

## 12. Menjalankan Frontend

Buka terminal baru:

```bash
cd frontend
npm install
npm run dev
```

Frontend berjalan di `http://localhost:5173` (atau port lain yang ditampilkan Vite). Untuk membuild hasil statis:

```bash
npm run build
```

Alternatif tanpa bundler: `frontend/js/config.js` memiliki fallback ke `http://127.0.0.1:8000/api`, sehingga file HTML di dalam `frontend/` juga dapat dilayani oleh Live Server (`http://127.0.0.1:5500`).

## 13. Akun Demo Development

Akun berasal dari `DatabaseSeeder` dan `CreatorSeeder` (khusus environment development lokal):

| Role | Email | Password |
| :--- | :--- | :--- |
| User | `citra@student.umm.ac.id` | `password123` |
| User | `budi@student.umm.ac.id` | `password123` |
| Creator | `creator@flipplay.id` | `password123` |

## 14. Penjelasan Role

- **Guest (belum login):** dapat melihat katalog publik (`GET /api/media`), membuka detail media, mencari/filter media, mendaftar akun baru, dan login. Tidak melihat menu Creator Studio.
- **User (`role: user`):** selain akses Guest, dapat mengelola koleksi pribadi (`Koleksi Saya`). Tidak melihat menu Creator Studio, dialihkan ke `login.html` bila membuka `creator-studio.html` langsung, dan ditolak dengan `403 Forbidden` oleh middleware backend jika mencoba endpoint Creator Studio.
- **Creator (`role: creator`):** selain akses User, dapat melihat menu Creator Studio, mengakses `creator-studio.html`, menambahkan konten baru, mengunggah/mengganti cover melalui `FormData`, mengedit konten, dan menghapus konten.

## 15. Cara Melakukan Pengujian

### Automated Backend Test (PHPUnit)

Jalankan test suite menggunakan SQLite in-memory agar database MySQL lokal tidak terpengaruh:

```powershell
$env:DB_CONNECTION="sqlite"; $env:DB_DATABASE=":memory:"; php artisan test
```

### Pengujian Frontend & Alur Demo

1. Buka `register.html`, daftarkan akun baru (cek validasi `422` saat dikosongkan), lalu diarahkan ke `login.html`.
2. Login dengan akun user di `login.html`; pastikan `token` dan `userRole` tersimpan di `localStorage` melalui DevTools.
3. Pada `index.html`, pastikan katalog tampil dari API dan menu `Creator Studio` tidak terlihat.
4. Buka `creator-studio.html` langsung melalui address bar saat masih login sebagai user; pastikan dialihkan ke `login.html` dengan pesan alasan pengalihan.
5. Login menggunakan akun creator (`creator@flipplay.id` / `password123`); pastikan menu `Creator Studio` muncul.
6. Buka Creator Studio, kirim form kosong untuk memastikan error `422` tampil per field.
7. Isi data valid dan pilih file gambar (JPG/PNG/WEBP, maks 10 MB), lalu kirim; pastikan konten baru langsung tampil di daftar studio dan di `index.html` dengan gambar cover dari `cover_url`.
8. Coba edit konten (dengan atau tanpa cover baru) dan hapus konten melalui modal konfirmasi.
9. Hapus `token` dari `localStorage` via DevTools, lalu coba aksi protected (misalnya membuka `Koleksi Saya` atau menyimpan perubahan di Creator Studio); pastikan diarahkan ke `login.html` dengan pesan sesi berakhir.
10. Login kembali lalu klik `Logout`; pastikan `token` dan `userRole` terhapus dari `localStorage`.

### Pengujian Postman

Import `FlipPlay_API.postman_collection.json` ke Postman. Collection sudah dilengkapi variabel `base_url`, `user_token`, dan `creator_token` tanpa token aktif tersimpan.

## 16. Dokumentasi Endpoint API

Lihat daftar lengkap endpoint (Method, Endpoint, Auth, Role, Deskripsi, struktur JSON, dan aturan validasi) di [API.md](API.md).

## Kesiapan Deployment (Railway & Vercel)

- **Backend (Railway):** siapkan environment variable `APP_ENV=production`, `APP_DEBUG=false`, `APP_KEY` baru, `JWT_SECRET` baru, kredensial database production, `APP_URL`, dan `CORS_ALLOWED_ORIGINS` berisi domain Vercel. Jalankan `php artisan migrate --force` dan `php artisan storage:link`.
- **Frontend (Vercel):** arahkan root directory ke `frontend`, build command `npm run build`, output directory `dist`, dan atur environment variable `VITE_API_BASE_URL` ke URL backend Railway (misalnya `https://<domain-railway>/api`). File konfigurasi `frontend/vercel.json` sudah tersedia.
