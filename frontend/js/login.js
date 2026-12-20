import {
    consumeAuthNotice,
    getUserName,
    getUserRole,
    isAuthenticated,
    loginUser,
} from './auth.js';
import { initNavigation } from './navigation.js';
import {
    applyFieldErrors,
    clearFieldErrors,
    hideBanner,
    setSubmitState,
    showBanner,
} from './ui.js';

initNavigation();

const noticeBanner = document.getElementById('login-notice');
const sessionInfoBanner = document.getElementById('login-session-info');
const errorBanner = document.getElementById('login-error');
const form = document.getElementById('login-form');
const submitBtn = document.getElementById('login-submit');

// Tampilkan pesan pengalihan dari route guard, 401 session expired, registrasi, atau logout.
const notice = consumeAuthNotice();
if (notice) {
    showBanner(noticeBanner, notice.message, notice.type);
}

// Beri informasi jika sesi masih aktif tanpa redirect otomatis agar user dapat berganti akun.
if (isAuthenticated()) {
    const activeName = getUserName() || 'Pengguna';
    const activeRole = getUserRole() || 'user';
    showBanner(
        sessionInfoBanner,
        `Saat ini masuk sebagai ${activeName} (role: ${activeRole}). Isi form di bawah untuk berganti akun.`,
        'info'
    );
}

if (form) {
    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        clearFieldErrors(form);
        hideBanner(errorBanner);

        const email = form.elements.email.value.trim();
        const password = form.elements.password.value;

        setSubmitState(submitBtn, true, 'Memproses login...');

        try {
            await loginUser({ email, password });
            window.location.href = 'index.html';
        } catch (error) {
            if (error.status === 422 && error.errors) {
                const count = applyFieldErrors(form, error.errors);
                if (count === 0) {
                    showBanner(errorBanner, error.message, 'error');
                }
            } else if (error.status === 401) {
                showBanner(
                    errorBanner,
                    'Email atau password tidak valid. Periksa kembali kredensial Anda.',
                    'error'
                );
            } else {
                showBanner(errorBanner, error.message, 'error');
            }
        } finally {
            setSubmitState(submitBtn, false);
        }
    });
}
