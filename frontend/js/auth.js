import { apiFetch } from './api.js';
import {
    AUTH_NOTICE_KEY,
    ROLE_KEY,
    TOKEN_KEY,
    USER_ID_KEY,
    USER_NAME_KEY,
} from './config.js';

export function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

export function getUserRole() {
    return localStorage.getItem(ROLE_KEY);
}

export function getUserName() {
    return localStorage.getItem(USER_NAME_KEY);
}

export function getUserId() {
    return localStorage.getItem(USER_ID_KEY);
}

export function isAuthenticated() {
    return Boolean(getToken());
}

export function isCreator() {
    return isAuthenticated() && getUserRole() === 'creator';
}

export function saveSession({ token, user }) {
    if (token) {
        localStorage.setItem(TOKEN_KEY, token);
    }
    if (user && typeof user === 'object') {
        if (user.role) {
            localStorage.setItem(ROLE_KEY, String(user.role));
        }
        if (user.name) {
            localStorage.setItem(USER_NAME_KEY, String(user.name));
        }
        if (user.id !== undefined && user.id !== null) {
            localStorage.setItem(USER_ID_KEY, String(user.id));
        }
    }
}

export function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    localStorage.removeItem(USER_NAME_KEY);
    localStorage.removeItem(USER_ID_KEY);
}

export function setAuthNotice(message, type = 'info') {
    try {
        sessionStorage.setItem(AUTH_NOTICE_KEY, JSON.stringify({ message, type }));
    } catch {
        // Abaikan jika sessionStorage tidak tersedia.
    }
}

export function consumeAuthNotice() {
    try {
        const raw = sessionStorage.getItem(AUTH_NOTICE_KEY);
        if (!raw) {
            return null;
        }
        sessionStorage.removeItem(AUTH_NOTICE_KEY);
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.message === 'string') {
            return {
                message: parsed.message,
                type: parsed.type || 'info',
            };
        }
    } catch {
        sessionStorage.removeItem(AUTH_NOTICE_KEY);
    }
    return null;
}

export async function registerUser({ name, email, password }) {
    return apiFetch('/auth/register', {
        method: 'POST',
        body: { name, email, password },
        skipAuth: true,
        skipAuthRedirect: true,
    });
}

export async function loginUser({ email, password }) {
    // Endpoint login mengembalikan { message, user, token, token_type } di level atas.
    const result = await apiFetch('/auth/login', {
        method: 'POST',
        body: { email, password },
        skipAuth: true,
        skipAuthRedirect: true,
    });

    if (!result || !result.token || !result.user) {
        throw new Error('Respons login dari server tidak lengkap.');
    }

    saveSession({ token: result.token, user: result.user });
    return result;
}

export async function getProfile() {
    const result = await apiFetch('/auth/me', { method: 'GET' });
    if (result && result.user) {
        saveSession({ user: result.user });
    }
    return result;
}

export async function logoutUser() {
    try {
        if (getToken()) {
            await apiFetch('/auth/logout', {
                method: 'POST',
                skipAuthRedirect: true,
            });
        }
    } catch {
        // Tetap hapus sesi lokal meskipun token sudah kedaluwarsa atau server tidak terjangkau.
    } finally {
        clearSession();
        setAuthNotice('Anda telah logout. Sesi berhasil diakhiri.', 'success');
        window.location.href = 'login.html';
    }
}

/**
 * Route guard untuk halaman Creator Studio.
 * Mengalihkan guest maupun role user ke halaman login disertai alasan pengalihan.
 */
export function enforceCreatorGuard() {
    if (!getToken()) {
        clearSession();
        setAuthNotice(
            'Anda harus login sebagai Creator untuk membuka Creator Studio.',
            'warning'
        );
        window.location.replace('login.html');
        return false;
    }

    if (getUserRole() !== 'creator') {
        setAuthNotice(
            'Akses ditolak. Akun dengan role user tidak dapat membuka Creator Studio. Silakan login menggunakan akun Creator.',
            'warning'
        );
        window.location.replace('login.html');
        return false;
    }

    return true;
}
