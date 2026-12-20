// Konfigurasi terpusat FlipPlay Frontend.
// Saat dijalankan melalui Vite, URL diambil dari environment variable VITE_API_BASE_URL.
// Fallback disediakan agar tetap berjalan jika dibuka lewat static server tanpa bundler.
const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000/api';

function resolveApiBaseUrl() {
    const envUrl =
        typeof import.meta !== 'undefined' && import.meta.env
            ? import.meta.env.VITE_API_BASE_URL
            : '';

    const rawUrl = (envUrl || DEFAULT_API_BASE_URL).trim();
    return rawUrl.replace(/\/+$/, '');
}

export const API_BASE_URL = resolveApiBaseUrl();

// Key penyimpanan sesi di localStorage sesuai ketentuan Modul 6.
export const TOKEN_KEY = 'token';
export const ROLE_KEY = 'userRole';
export const USER_NAME_KEY = 'userName';
export const USER_ID_KEY = 'userId';

// Key sementara di sessionStorage untuk pesan lintas halaman (route guard / 401 / logout).
export const AUTH_NOTICE_KEY = 'flipplay_auth_notice';
