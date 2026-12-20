import { registerUser, setAuthNotice } from './auth.js';
import { initNavigation } from './navigation.js';
import {
    applyFieldErrors,
    clearFieldErrors,
    hideBanner,
    setSubmitState,
    showBanner,
} from './ui.js';

initNavigation();

const form = document.getElementById('register-form');
const banner = document.getElementById('register-banner');
const submitBtn = document.getElementById('register-submit');

if (form) {
    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        clearFieldErrors(form);
        hideBanner(banner);

        const name = form.elements.name.value.trim();
        const email = form.elements.email.value.trim();
        const password = form.elements.password.value;

        setSubmitState(submitBtn, true, 'Mendaftarkan...');

        try {
            await registerUser({ name, email, password });
            setAuthNotice(
                'Registrasi berhasil dengan role user. Silakan login menggunakan akun yang baru dibuat.',
                'success'
            );
            window.location.href = 'login.html';
        } catch (error) {
            if (error.status === 422 && error.errors) {
                const count = applyFieldErrors(form, error.errors);
                if (count === 0) {
                    showBanner(banner, error.message, 'error');
                }
            } else {
                showBanner(banner, error.message, 'error');
            }
        } finally {
            setSubmitState(submitBtn, false);
        }
    });
}
