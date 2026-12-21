import {
    getUserName,
    getUserRole,
    isAuthenticated,
    isCreator,
    logoutUser,
} from './auth.js';
import { createEl, setSubmitState } from './ui.js';

function renderAuthControls(container, { isMobile = false } = {}) {
    if (!container) {
        return;
    }
    container.textContent = '';

    if (!isAuthenticated()) {
        const pathname = window.location.pathname || '';
        const isLogin = pathname.endsWith('/login.html') || pathname === 'login.html';
        const isRegister = pathname.endsWith('/register.html') || pathname === 'register.html';

        const loginLink = createEl('a', {
            href: 'login.html',
            className: `btn btn-secondary${isMobile ? ' btn-full' : ' btn-sm'}`,
            'aria-current': isLogin ? 'page' : false,
            textContent: 'Masuk',
        });
        const registerLink = createEl('a', {
            href: 'register.html',
            className: `btn btn-primary${isMobile ? ' btn-full' : ' btn-sm'}`,
            'aria-current': isRegister ? 'page' : false,
            textContent: 'Daftar Akun',
        });
        container.appendChild(loginLink);
        container.appendChild(registerLink);
        return;
    }

    const userName = getUserName() || 'Pengguna';
    const userRole = getUserRole() || 'user';
    const isCreatorRole = userRole === 'creator';

    const chipContent = isMobile
        ? [
              createEl('div', { className: 'mobile-profile-meta' }, [
                  createEl('span', { className: 'mobile-profile-kicker', textContent: 'Profil' }),
                  createEl('span', { className: 'user-chip-name', textContent: userName }),
              ]),
              createEl('span', {
                  className: `role-label${isCreatorRole ? ' role-label-creator' : ''}`,
                  textContent: isCreatorRole ? 'Creator' : 'User',
              }),
          ]
        : [
              createEl('span', { className: 'user-chip-name', textContent: userName }),
              createEl('span', {
                  className: `role-label${isCreatorRole ? ' role-label-creator' : ''}`,
                  textContent: isCreatorRole ? 'Creator' : 'User',
              }),
          ];

    const chip = createEl('div', { className: 'user-chip' }, chipContent);

    const logoutBtn = createEl('button', {
        type: 'button',
        className: `btn btn-ghost${isMobile ? ' btn-full' : ' btn-sm'}`,
        textContent: 'Logout',
        onClick: async (event) => {
            const btn = event.currentTarget;
            setSubmitState(btn, true, 'Keluar...');
            await logoutUser();
        },
    });

    container.appendChild(chip);
    container.appendChild(logoutBtn);
}

/**
 * Menginisialisasi navigasi bersama: menu berbasis role, scroll header, dan drawer mobile.
 */
export function initNavigation() {
    const loggedIn = isAuthenticated();
    const showCreatorMenu = isCreator();

    // Tampilkan menu Creator Studio hanya jika role adalah creator.
    document.querySelectorAll('[data-role="creator"]').forEach((el) => {
        el.hidden = !showCreatorMenu;
    });

    // Tampilkan shortcut Koleksi di navbar hanya ketika sudah login.
    const navWatchlistBtn = document.getElementById('nav-watchlist-btn');
    if (navWatchlistBtn) {
        navWatchlistBtn.hidden = !loggedIn;
    }
    const mobileWatchlistItem = document.getElementById('mobile-watchlist-item');
    if (mobileWatchlistItem) {
        mobileWatchlistItem.hidden = !loggedIn;
    }

    // Render kontrol auth pada header desktop dan mobile.
    renderAuthControls(document.getElementById('nav-auth-desktop'), { isMobile: false });
    renderAuthControls(document.getElementById('nav-auth-mobile'), { isMobile: true });

    // Subtle elevation border saat halaman di-scroll.
    const header = document.getElementById('site-header');
    if (header) {
        const onScroll = () => {
            header.classList.toggle('is-scrolled', window.scrollY > 24);
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
    }

    // Mobile drawer toggle dengan dukungan keyboard Escape.
    const menuToggle = document.getElementById('menu-toggle');
    const mobileDrawer = document.getElementById('mobile-drawer');
    if (!menuToggle || !mobileDrawer) {
        return;
    }

    const menuToggleLabel = menuToggle.querySelector('.menu-toggle-label');
    const setMenuOpen = (open) => {
        mobileDrawer.classList.toggle('is-open', open);
        menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        menuToggle.setAttribute('aria-label', open ? 'Tutup menu navigasi' : 'Buka menu navigasi');
        if (menuToggleLabel) {
            menuToggleLabel.textContent = open ? 'Tutup' : 'Menu';
        }
    };

    menuToggle.addEventListener('click', () => {
        const isOpen = mobileDrawer.classList.contains('is-open');
        setMenuOpen(!isOpen);
    });

    // Tutup mobile drawer otomatis saat klik anchor link.
    mobileDrawer.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
            setMenuOpen(false);
        });
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && mobileDrawer.classList.contains('is-open')) {
            setMenuOpen(false);
            menuToggle.focus();
        }
    });

    // Tutup drawer saat klik di luar header.
    document.addEventListener('click', (event) => {
        if (
            header &&
            mobileDrawer.classList.contains('is-open') &&
            !header.contains(event.target)
        ) {
            setMenuOpen(false);
        }
    });

    // Tutup drawer otomatis saat viewport melebar ke mode desktop.
    if (typeof window.matchMedia === 'function') {
        const desktopMq = window.matchMedia('(min-width: 961px)');
        const onViewportChange = (e) => {
            if (e.matches && mobileDrawer.classList.contains('is-open')) {
                setMenuOpen(false);
            }
        };
        if (typeof desktopMq.addEventListener === 'function') {
            desktopMq.addEventListener('change', onViewportChange);
        } else if (typeof desktopMq.addListener === 'function') {
            desktopMq.addListener(onViewportChange);
        }
    }

    // Sinkronkan aria-current pada anchor navigasi halaman utama (#home, #katalog, #format).
    const anchorLinks = Array.from(document.querySelectorAll('.nav-links a[href^="#"], .mobile-nav-list a[href^="#"]'));
    if (anchorLinks.length > 0 && 'IntersectionObserver' in window) {
        const sections = ['home', 'katalog', 'format', 'bantuan']
            .map((id) => document.getElementById(id))
            .filter(Boolean);

        const setActiveHash = (activeId) => {
            anchorLinks.forEach((link) => {
                if (link.getAttribute('href') === `#${activeId}`) {
                    link.setAttribute('aria-current', 'page');
                } else {
                    link.removeAttribute('aria-current');
                }
            });
        };

        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter((entry) => entry.isIntersecting)
                    .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
                if (visible && visible.target && visible.target.id) {
                    setActiveHash(visible.target.id);
                }
            },
            { rootMargin: '-30% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] }
        );

        sections.forEach((sec) => observer.observe(sec));
        anchorLinks.forEach((link) => {
            link.addEventListener('click', () => {
                const id = (link.getAttribute('href') || '').slice(1);
                if (id) setActiveHash(id);
            });
        });
    }
}
