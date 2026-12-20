import {
    API_BASE_URL,
    AUTH_NOTICE_KEY,
    ROLE_KEY,
    TOKEN_KEY,
    USER_ID_KEY,
    USER_NAME_KEY,
} from './config.js';

/**
 * Error terstruktur untuk seluruh kegagalan request API.
 */
export class ApiError extends Error {
    constructor(message, { status = 0, body = null, errors = null, isNetworkError = false } = {}) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.body = body;
        this.errors = errors;
        this.isNetworkError = isNetworkError;
    }
}

function getDefaultErrorMessage(status) {
    switch (status) {
        case 401:
            return 'Sesi Anda tidak valid atau telah berakhir. Silakan login kembali.';
        case 403:
            return 'Akses ditolak. Anda tidak memiliki izin untuk tindakan ini.';
        case 404:
            return 'Data atau endpoint yang diminta tidak ditemukan.';
        case 409:
            return 'Data sudah ada atau terjadi konflik dengan kondisi saat ini.';
        case 422:
            return 'Data yang dikirim tidak valid. Periksa kembali setiap kolom.';
        case 500:
            return 'Terjadi kesalahan pada server. Silakan coba beberapa saat lagi.';
        default:
            return `Permintaan gagal dengan status ${status}.`;
    }
}

function clearStoredSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    localStorage.removeItem(USER_NAME_KEY);
    localStorage.removeItem(USER_ID_KEY);
}

function isOnLoginPage() {
    const pathname = window.location.pathname || '';
    return pathname.endsWith('/login.html') || pathname === '/login.html' || pathname === 'login.html';
}

/**
 * Penanganan global untuk sesi kedaluwarsa atau token tidak valid (HTTP 401 pada route protected).
 */
export function handleExpiredSession(
    message = 'Sesi Anda telah berakhir atau token tidak valid. Silakan login kembali.'
) {
    clearStoredSession();
    try {
        sessionStorage.setItem(AUTH_NOTICE_KEY, JSON.stringify({ message, type: 'warning' }));
    } catch {
        // Abaikan jika sessionStorage tidak tersedia.
    }

    if (!isOnLoginPage()) {
        window.location.href = 'login.html';
    }
}

/**
 * Fungsi fetch terpusat untuk seluruh komunikasi ke backend REST API FlipPlay.
 */
export async function apiFetch(endpoint, options = {}) {
    const {
        method = 'GET',
        body = undefined,
        headers = {},
        skipAuth = false,
        skipAuthRedirect = false,
    } = options;

    const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = `${API_BASE_URL}${normalizedEndpoint}`;

    const requestHeaders = new Headers(headers);
    if (!requestHeaders.has('Accept')) {
        requestHeaders.set('Accept', 'application/json');
    }

    if (!skipAuth) {
        const token = localStorage.getItem(TOKEN_KEY);
        if (token) {
            requestHeaders.set('Authorization', `Bearer ${token}`);
        }
    }

    const fetchOptions = {
        method: method.toUpperCase(),
        headers: requestHeaders,
    };

    if (body !== undefined && body !== null) {
        if (body instanceof FormData) {
            // Jangan set Content-Type manual agar browser menyertakan boundary multipart secara otomatis.
            requestHeaders.delete('Content-Type');
            fetchOptions.body = body;
        } else if (typeof body === 'string') {
            if (!requestHeaders.has('Content-Type')) {
                requestHeaders.set('Content-Type', 'application/json');
            }
            fetchOptions.body = body;
        } else {
            if (!requestHeaders.has('Content-Type')) {
                requestHeaders.set('Content-Type', 'application/json');
            }
            fetchOptions.body = JSON.stringify(body);
        }
    }

    let response;
    try {
        response = await fetch(url, fetchOptions);
    } catch {
        throw new ApiError(
            'Tidak dapat terhubung ke server API. Pastikan backend Laravel berjalan dan konfigurasi CORS mengizinkan alamat ini.',
            { status: 0, isNetworkError: true }
        );
    }

    let data = null;
    if (response.status !== 204) {
        const text = await response.text();
        if (text.trim().length > 0) {
            try {
                data = JSON.parse(text);
            } catch {
                data = { message: text };
            }
        }
    }

    if (!response.ok) {
        const backendMessage = data && typeof data.message === 'string' ? data.message : null;
        const message = backendMessage || getDefaultErrorMessage(response.status);
        const errors = data && data.errors && typeof data.errors === 'object' ? data.errors : null;

        if (response.status === 401 && !skipAuthRedirect) {
            handleExpiredSession(
                'Sesi Anda telah berakhir atau token tidak valid. Silakan login kembali.'
            );
        }

        throw new ApiError(message, {
            status: response.status,
            body: data,
            errors,
        });
    }

    return data;
}
