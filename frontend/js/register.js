import { registerUser, setAuthNotice } from './auth.js';
import { initNavigation } from './navigation.js';
import {
    applyFieldErrors,
    bindPasswordToggles,
    clearFieldErrors,
    hideBanner,
    setSubmitState,
    showBanner,
} from './ui.js';

initNavigation();
bindPasswordToggles();

const form = document.getElementById('register-form');
const banner = document.getElementById('register-banner');
const submitBtn = document.getElementById('register-submit');
const passwordInput = document.getElementById('register-password');
const passwordRule = document.getElementById('register-password-rule');

function setFormFieldsDisabled(targetForm, disabled) {
    targetForm.querySelectorAll('input, button[data-password-toggle]').forEach((el) => {
        el.disabled = disabled;
    });
}

function clearSingleFieldError(targetForm, field) {
    if (!field || !field.name) return;
    field.removeAttribute('aria-invalid');
    const slot = targetForm.querySelector(`[data-error-for="${field.name}"]`);
    if (slot) {
        slot.textContent = '';
        slot.hidden = true;
    }
}

function syncPasswordRule() {
    if (!passwordInput || !passwordRule) return;
    const len = passwordInput.value.length;
    if (len >= 8) {
        passwordRule.classList.add('is-met');
        passwordRule.textContent = 'Memenuhi minimal 8 karakter.';
    } else {
        passwordRule.classList.remove('is-met');
        passwordRule.textContent = `Minimal 8 karakter (${len}/8).`;
    }
}

if (passwordInput) {
    passwordInput.addEventListener('input', syncPasswordRule);
    syncPasswordRule();
}

if (form) {
    // Hapus error per field segera saat pengguna memperbaiki input.
    form.querySelectorAll('input').forEach((input) => {
        input.addEventListener('input', () => {
            clearSingleFieldError(form, input);
            hideBanner(banner);
        });
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        clearFieldErrors(form);
        hideBanner(banner);

        const name = form.elements.name.value.trim();
        const email = form.elements.email.value.trim();
        const password = form.elements.password.value;

        setSubmitState(submitBtn, true, 'Mendaftarkan...');
        setFormFieldsDisabled(form, true);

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
            } else if (error.isNetworkError) {
                showBanner(
                    banner,
                    'Server API tidak dapat dihubungi. Pastikan backend Laravel berjalan lalu coba lagi.',
                    'error'
                );
            } else {
                showBanner(banner, error.message, 'error');
            }
        } finally {
            setFormFieldsDisabled(form, false);
            setSubmitState(submitBtn, false);
        }
    });
}
