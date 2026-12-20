# Dokumentasi Endpoint API FlipPlay

Base URL lokal: `http://127.0.0.1:8000/api`

Seluruh endpoint ditulis berdasarkan `routes/api.php`, controller, Form Request, middleware, dan API Resource yang aktif pada backend Laravel 12 FlipPlay.

## Daftar Lengkap Endpoint

| Method | Endpoint | Auth | Role | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| POST | `/api/auth/register` | Tidak | Public | Mendaftarkan akun baru. Role selalu diset `user` oleh database. |
| POST | `/api/auth/login` | Tidak | Public | Autentikasi email dan password, mengembalikan token JWT dan data user. |
| GET | `/api/auth/me` | Ya (Bearer JWT) | user, creator | Mengambil profil pengguna yang sedang terautentikasi. |
| POST | `/api/auth/logout` | Ya (Bearer JWT) | user, creator | Mengakhiri sesi dan memasukkan token JWT ke blacklist. |
| GET | `/api/media` | Tidak | Public | Menampilkan daftar media dengan pagination, `search`, `type`, `genre`, dan `per_page`. |
| GET | `/api/media/{media}` | Tidak | Public | Menampilkan detail satu media beserta relasi `users` (eager loaded). |
| POST | `/api/media` | Ya (Bearer JWT) | creator | Menambahkan media baru (mendukung `cover` via `multipart/form-data`). |
| PUT/PATCH | `/api/media/{media}` | Ya (Bearer JWT) | creator | Memperbarui data media (mendukung penggantian `cover`). |
| DELETE | `/api/media/{media}` | Ya (Bearer JWT) | creator | Menghapus media, membersihkan pivot `media_user`, dan menghapus file cover. |
| GET | `/api/users` | Ya (Bearer JWT) | user, creator | Mengambil daftar seluruh pengguna beserta relasi `media`. |
| GET | `/api/users/{user}` | Ya (Bearer JWT) | user, creator | Mengambil detail satu pengguna beserta relasi `media`. |
| GET | `/api/users/{user}/collection` | Ya (Bearer JWT) | user, creator | Menampilkan daftar media dalam koleksi pengguna. |
| POST | `/api/users/{user}/collection/{media}` | Ya (Bearer JWT) | user, creator | Menambahkan media ke koleksi pengguna (`409` jika sudah ada). |
| DELETE | `/api/users/{user}/collection/{media}` | Ya (Bearer JWT) | user, creator | Menghapus media dari koleksi pengguna (`404` jika tidak ada). |
| GET | `/api/creator-studio/media` | Ya (Bearer JWT) | creator | Menampilkan daftar media terkelola di Creator Studio (pagination, `search`, `type`, `genre`). |
| GET | `/api/creator-studio/media/{media}` | Ya (Bearer JWT) | creator | Menampilkan detail satu media dari area Creator Studio. |
| POST | `/api/creator-studio/media` | Ya (Bearer JWT) | creator | Menambahkan media baru melalui Creator Studio (mendukung upload `cover`). |
| PUT/PATCH | `/api/creator-studio/media/{media}` | Ya (Bearer JWT) | creator | Memperbarui media melalui Creator Studio. Gunakan `POST` dengan `_method=PATCH` saat mengirim file via `FormData`. |
| DELETE | `/api/creator-studio/media/{media}` | Ya (Bearer JWT) | creator | Menghapus media dan file cover terkait melalui Creator Studio. |

## Catatan Struktur Response

### 1. Response Autentikasi (Tidak Dibungkus `data`)

Controller `AuthController` mengembalikan JSON langsung di level atas.

Contoh `POST /api/auth/register` (`201 Created`):

```json
{
  "message": "User registered successfully",
  "user": {
    "id": 1,
    "name": "Andi Pratama",
    "email": "andi@student.umm.ac.id",
    "role": "user",
    "created_at": "2026-12-20T12:00:00.000000Z",
    "updated_at": "2026-12-20T12:00:00.000000Z"
  }
}
```

Contoh `POST /api/auth/login` (`200 OK`):

```json
{
  "message": "Login successfully",
  "user": {
    "id": 1,
    "name": "FlipPlay Creator",
    "email": "creator@flipplay.id",
    "role": "creator",
    "created_at": "2026-12-20T12:00:00.000000Z",
    "updated_at": "2026-12-20T12:00:00.000000Z"
  },
  "token": "<jwt-token>",
  "token_type": "bearer"
}
```

Contoh `GET /api/auth/me` (`200 OK`):

```json
{
  "user": {
    "id": 1,
    "name": "FlipPlay Creator",
    "email": "creator@flipplay.id",
    "role": "creator",
    "created_at": "2026-12-20T12:00:00.000000Z",
    "updated_at": "2026-12-20T12:00:00.000000Z"
  }
}
```

### 2. Response Media (Dibungkus `data` via `MediaResource`)

`GET /api/media` dan `GET /api/creator-studio/media` mengembalikan objek pagination Laravel:

```json
{
  "data": [
    {
      "id": 1,
      "title": "Attack on Titan",
      "type": "Anime",
      "genre": "Dark Fantasy",
      "rating": 9.0,
      "release_year": 2013,
      "description": "Perjuangan umat manusia mempertahankan diri dari ancaman para raksasa Titan di dalam tembok raksasa.",
      "episodes": 89,
      "studio": "Wit Studio & MAPPA",
      "cover_path": "media/covers/contoh.jpg",
      "cover_url": "http://127.0.0.1:8000/storage/media/covers/contoh.jpg",
      "created_at": "2026-12-20T12:00:00.000000Z",
      "updated_at": "2026-12-20T12:00:00.000000Z"
    }
  ],
  "links": {
    "first": "http://127.0.0.1:8000/api/media?page=1",
    "last": "http://127.0.0.1:8000/api/media?page=1",
    "prev": null,
    "next": null
  },
  "meta": {
    "current_page": 1,
    "last_page": 1,
    "per_page": 10,
    "total": 7
  }
}
```

Catatan field opsional pada `MediaResource`: `episodes`, `chapters`, `author`, `studio`, dan `country` hanya disertakan ketika nilainya tidak `null`.

### 3. Validasi Request

#### Register (`RegisterRequest`)
- `name`: wajib, string, maks 255 karakter.
- `email`: wajib, email valid, maks 255 karakter, unik pada tabel `users`.
- `password`: wajib, string, min 8 karakter.

#### Login (`LoginRequest`)
- `email`: wajib, email valid.
- `password`: wajib, string.

#### Tambah / Ubah Media (`StoreMediaRequest` / `UpdateMediaRequest`)
- `title`: wajib saat create (`sometimes|required` saat update), string, maks 255, unik pada tabel `media` (mengabaikan ID sendiri saat update).
- `type`: wajib saat create, salah satu dari `Anime`, `Manga`, `Drama`.
- `genre`: wajib saat create, string, maks 255.
- `description`: opsional, string.
- `release_year`: opsional, integer (`1900` sampai tahun ini + 5).
- `rating`: opsional, angka `0` sampai `10`.
- `episodes`: opsional, integer minimal `1`.
- `chapters`: opsional, integer minimal `1`.
- `author`: opsional, string maks 255.
- `studio`: opsional, string maks 255.
- `country`: opsional, string maks 255.
- `cover`: opsional, gambar `jpg`, `jpeg`, `png`, atau `webp`, maksimal `10240` KB (10 MB).

### 4. Update Media dengan File Cover

PHP tidak mem-parsing `multipart/form-data` untuk request `PATCH` atau `PUT` secara native. Untuk memperbarui media sekaligus mengunggah cover baru, kirim request dengan metode `POST` dan sertakan field `_method=PATCH` di dalam `FormData`:

```http
POST /api/creator-studio/media/{id}
Authorization: Bearer <creator_token>
Accept: application/json
Content-Type: multipart/form-data

_method=PATCH
title=Judul Baru
cover=<file gambar>
```

### 5. Kode Status HTTP Umum

- `200 OK`: Request berhasil.
- `201 Created`: Resource baru berhasil dibuat.
- `401 Unauthorized`: Token tidak ada, tidak valid, kedaluwarsa, sudah logout, atau kredensial login salah.
- `403 Forbidden`: Token valid tetapi role pengguna bukan `creator`.
- `404 Not Found`: Media atau user tidak ditemukan.
- `409 Conflict`: Media sudah berada di koleksi pengguna.
- `422 Unprocessable Entity`: Validasi gagal; detail error berada pada objek `errors` per nama field.
- `500 Internal Server Error`: Kesalahan pada server.
