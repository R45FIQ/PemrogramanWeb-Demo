import {
    getUserName,
    getUserRole,
    isAuthenticated,
    isCreator,
    logoutUser,
} from './auth.js';
import { createEl } from './ui.js';

function renderAuthControls(container, { isMobile = false } = {}) {
    if (!container) {
        return;
    }
    container.textContent = '';

    if (!isAuthenticated()) {
        const loginLink = createEl('a', {
            href: 'login.html',
            className: `btn btn-secondary${isMobile ? ' btn-full' : ' btn-sm'}`,
            textContent: 'Masuk',
        });
        const registerLink = createEl('a', {
            href: 'register.html',
            className: `btn btn-primary${isMobile ? ' btn-full' : ' btn-sm'}`,
            textContent: 'Daftar Akun',
        });
        container.appendChild(loginLink);
        container.appendChild(registerLink);
        return;
    }

    const userName = getUserName() || 'Pengguna';
    const userRole = getUserRole() || 'user';
    const isCreatorRole = userRole === 'creator';

    const chip = createEl('div', { className: 'user-chip' }, [
        createEl('span', { className: 'user-chip-name', textContent: userName }),
        createEl('span', {
            className: `role-label${isCreatorRole ? ' role-label-creator' : ''}`,
            textContent: isCreatorRole ? 'Creator' : 'User',
        }),
    ]);

    const logoutBtn = createEl('button', {
        type: 'button',
        className: `btn btn-ghost${isMobile ? ' btn-full' : ' btn-sm'}`,
        textContent: 'Logout',
        onClick: async (event) => {
            const btn = event.currentTarget;
            btn.disabled = true;
            btn.textContent = 'Keluar...';
            await logoutUser();
        },
    });

    container.appendChild(chip);
    container.appendChild(logoutBtn);
}

/**
 * Menginisialisasi navigasi bersama: menu berbasis role dan drawer mobile.
 */
export function initNavigation() {
    const showCreatorMenu = isCreator();

    // Tampilkan menu Creator Studio hanya jika role adalah creator.
    document.querySelectorAll('[data-role="creator"]').forEach((el) => {
        el.hidden = !showCreatorMenu;
    });

    // Render kontrol auth pada header desktop dan mobile.
    renderAuthControls(document.getElementById('nav-auth-desktop'), { isMobile: false });
    renderAuthControls(document.getElementById('nav-auth-mobile'), { isMobile: true });

    // Mobile drawer toggle dengan dukungan keyboard Escape.
    const menuToggle = document.getElementById('menu-toggle');
    const mobileDrawer = document.getElementById('mobile-drawer');
    if (!menuToggle || !mobileDrawer) {
        return;
    }

    const setMenuOpen = (open) => {
        mobileDrawer.classList.toggle('is-open', open);
        menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        menuToggle.setAttribute('aria-label', open ? 'Tutup menu navigasi' : 'Buka menu navigasi');
    };

    menuToggle.addEventListener('click', () => {
        const isOpen = mobileDrawer.classList.contains('is-open');
        setMenuOpen(!isOpen);
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && mobileDrawer.classList.contains('is-open')) {
            setMenuOpen(false);
            menuToggle.focus();
        }
    });
}
