const SVG_NS = 'http://www.w3.org/2000/svg';

function createIcon(pathData, className = 'banner-icon') {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', className);

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', pathData);
    svg.appendChild(path);
    return svg;
}

const BANNER_ICONS = {
    error: 'M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z',
    success: 'M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
    warning: 'M12 9v4m0 4h.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
    info: 'M13 16h-1v-4h-1m1-4h.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
};

/**
 * Helper aman untuk membangun elemen DOM tanpa raw innerHTML (mencegah XSS).
 */
export function createEl(tag, attrs = {}, children = []) {
    const el = document.createElement(tag);

    Object.entries(attrs).forEach(([key, value]) => {
        if (value === undefined || value === null || value === false) {
            return;
        }
        if (key === 'className') {
            el.className = value;
        } else if (key === 'textContent') {
            el.textContent = String(value);
        } else if (key.startsWith('on') && typeof value === 'function') {
            el.addEventListener(key.slice(2).toLowerCase(), value);
        } else if (value === true) {
            el.setAttribute(key, '');
        } else {
            el.setAttribute(key, String(value));
        }
    });

    const list = Array.isArray(children) ? children : [children];
    list.forEach((child) => {
        if (child === undefined || child === null || child === false) {
            return;
        }
        if (child instanceof Node) {
            el.appendChild(child);
        } else {
            el.appendChild(document.createTextNode(String(child)));
        }
    });

    return el;
}

export function showBanner(container, message, type = 'info') {
    if (!container) {
        return;
    }
    container.textContent = '';
    container.className = `banner banner-${type}`;
    container.setAttribute('role', type === 'error' ? 'alert' : 'status');
    container.hidden = false;

    const iconPath = BANNER_ICONS[type] || BANNER_ICONS.info;
    container.appendChild(createIcon(iconPath, 'banner-icon'));

    const text = createEl('span', { textContent: message });
    container.appendChild(text);
}

export function hideBanner(container) {
    if (!container) {
        return;
    }
    container.hidden = true;
    container.textContent = '';
}

export function clearFieldErrors(form) {
    if (!form) {
        return;
    }

    form.querySelectorAll('[data-error-for]').forEach((el) => {
        el.textContent = '';
        el.hidden = true;
    });

    form.querySelectorAll('[aria-invalid="true"]').forEach((field) => {
        field.removeAttribute('aria-invalid');
    });
}

/**
 * Menampilkan object errors dari validasi Laravel 422 tepat di bawah setiap field terkait.
 * Mengembalikan jumlah field error yang berhasil ditampilkan.
 */
export function applyFieldErrors(form, errors) {
    if (!form || !errors || typeof errors !== 'object') {
        return 0;
    }

    let renderedCount = 0;
    let firstInvalidField = null;

    Object.entries(errors).forEach(([fieldName, messages]) => {
        const messageText = Array.isArray(messages) ? messages[0] : String(messages);
        if (!messageText) {
            return;
        }

        const errorSlot = form.querySelector(`[data-error-for="${fieldName}"]`);
        const field = form.elements.namedItem(fieldName);

        if (field && typeof field.setAttribute === 'function') {
            field.setAttribute('aria-invalid', 'true');
            if (!firstInvalidField) {
                firstInvalidField = field;
            }
        }

        if (errorSlot) {
            errorSlot.textContent = messageText;
            errorSlot.hidden = false;
            renderedCount += 1;
        }
    });

    if (firstInvalidField && typeof firstInvalidField.focus === 'function') {
        firstInvalidField.focus();
    }

    return renderedCount;
}

export function setSubmitState(button, isLoading, loadingLabel = 'Memproses...') {
    if (!button) {
        return;
    }

    if (isLoading) {
        if (!button.dataset.originalLabel) {
            button.dataset.originalLabel = button.textContent.trim();
        }
        button.disabled = true;
        button.setAttribute('aria-busy', 'true');
        button.textContent = '';
        const spinner = createEl('span', { className: 'spinner spinner-sm', 'aria-hidden': 'true' });
        button.appendChild(spinner);
        button.appendChild(document.createTextNode(loadingLabel));
    } else {
        button.disabled = false;
        button.removeAttribute('aria-busy');
        const original = button.dataset.originalLabel;
        if (original) {
            button.textContent = original;
        }
    }
}

export function formatRating(rating) {
    if (rating === null || rating === undefined || Number.isNaN(Number(rating))) {
        return 'Belum dinilai';
    }
    return Number(rating).toFixed(1);
}

export function createStarIcon() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute(
        'd',
        'M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.957a1 1 0 0 0 .95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.367 2.447a1 1 0 0 0-.364 1.118l1.287 3.957c.3.921-.755 1.688-1.54 1.118l-3.367-2.447a1 1 0 0 0-1.175 0l-3.367 2.447c-.784.57-1.838-.197-1.539-1.118l1.287-3.957a1 1 0 0 0-.364-1.118L2.063 9.384c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 0 0 .95-.69l1.286-3.957z'
    );
    svg.appendChild(path);
    return svg;
}

const activeModalState = {
    modal: null,
    trigger: null,
    keyHandler: null,
};

export function openModal(modalEl, triggerEl = null) {
    if (!modalEl) {
        return;
    }

    if (activeModalState.modal && activeModalState.modal !== modalEl) {
        closeModal(activeModalState.modal, { restoreFocus: false });
    }

    modalEl.hidden = false;
    document.body.style.overflow = 'hidden';

    const closeBtn = modalEl.querySelector('[data-modal-close]');
    if (closeBtn) {
        closeBtn.focus();
    }

    const keyHandler = (event) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            closeModal(modalEl);
        }
    };

    document.addEventListener('keydown', keyHandler);
    activeModalState.modal = modalEl;
    activeModalState.trigger = triggerEl || document.activeElement;
    activeModalState.keyHandler = keyHandler;
}

export function closeModal(modalEl, { restoreFocus = true } = {}) {
    if (!modalEl || modalEl.hidden) {
        return;
    }

    modalEl.hidden = true;
    document.body.style.overflow = '';

    if (activeModalState.keyHandler) {
        document.removeEventListener('keydown', activeModalState.keyHandler);
    }

    const trigger = activeModalState.trigger;
    activeModalState.modal = null;
    activeModalState.trigger = null;
    activeModalState.keyHandler = null;

    if (restoreFocus && trigger && typeof trigger.focus === 'function') {
        trigger.focus();
    }
}

export function bindModalDismiss(modalEl) {
    if (!modalEl) {
        return;
    }
    modalEl.addEventListener('click', (event) => {
        if (event.target === modalEl) {
            closeModal(modalEl);
        }
    });
    modalEl.querySelectorAll('[data-modal-close]').forEach((btn) => {
        btn.addEventListener('click', () => closeModal(modalEl));
    });
}
