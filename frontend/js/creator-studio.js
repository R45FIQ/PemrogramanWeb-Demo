import { apiFetch } from './api.js';
import { enforceCreatorGuard } from './auth.js';
import { initNavigation } from './navigation.js';
import {
    applyFieldErrors,
    bindModalDismiss,
    clearFieldErrors,
    closeModal,
    createEl,
    createStarIcon,
    formatRating,
    hideBanner,
    openModal,
    setSubmitState,
    showBanner,
    showToast,
    triggerEnterAnimation,
} from './ui.js';

// Jalankan route guard sebelum inisialisasi halaman.
const isAllowed = enforceCreatorGuard();

if (isAllowed) {
    initNavigation();
    initCreatorStudio();
}

function formatFileSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) {
        return '0 KB';
    }
    if (bytes >= 1024 * 1024) {
        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    }
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function getTypeBadgeClass(type) {
    const key = String(type || '').toLowerCase();
    if (key === 'anime') {
        return 'type-badge type-badge-anime';
    }
    if (key === 'manga') {
        return 'type-badge type-badge-manga';
    }
    if (key === 'drama') {
        return 'type-badge type-badge-drama';
    }
    return 'type-badge';
}

function initCreatorStudio() {
    const state = {
        page: 1,
        perPage: 10,
        search: '',
        type: '',
        editingId: null,
        editingCoverUrl: null,
        deletingMedia: null,
        selectedFile: null,
        previewObjectUrl: null,
    };

    const studioBanner = document.getElementById('studio-banner');
    const studioOverview = document.getElementById('studio-overview');
    const studioWorkbench = document.getElementById('studio-workbench');
    const newContentBtn = document.getElementById('new-content-btn');

    // Overview stat elements
    const statTotalEl = document.getElementById('studio-stat-total');
    const statCoversEl = document.getElementById('studio-stat-covers');
    const statAnimeEl = document.getElementById('studio-stat-anime');
    const statOtherEl = document.getElementById('studio-stat-other');

    // Form elements
    const formPanelTitle = document.getElementById('form-panel-title');
    const modeBanner = document.getElementById('studio-mode-banner');
    const modeTitle = document.getElementById('studio-mode-title');
    const cancelEditBtn = document.getElementById('cancel-edit-btn');
    const formBanner = document.getElementById('form-banner');
    const mediaForm = document.getElementById('media-form');
    const typeSelect = document.getElementById('media-type');
    const coverInput = document.getElementById('media-cover');
    const coverDropzone = document.getElementById('cover-dropzone');
    const coverBrowseLabel = document.getElementById('cover-browse-label');
    const coverClearBtn = document.getElementById('cover-clear-btn');
    const uploadProgressEl = document.getElementById('upload-progress');
    const uploadProgressTextEl = document.getElementById('upload-progress-text');
    const submitBtn = document.getElementById('media-submit-btn');

    const contextualFieldsLabel = document.getElementById('contextual-fields-label');
    const episodesStudioGroup = document.querySelector('[data-field-group="episodes-studio"]');
    const episodesWrap = document.querySelector('[data-field-wrap="episodes"]');
    const studioWrap = document.querySelector('[data-field-wrap="studio"]');
    const chaptersAuthorGroup = document.querySelector('[data-field-group="chapters-author"]');
    const countryWrap = document.querySelector('[data-field-wrap="country"]');

    const previewBox = document.getElementById('cover-preview-box');
    const previewImg = document.getElementById('cover-preview-img');
    const previewLabel = document.getElementById('cover-preview-label');
    const previewName = document.getElementById('cover-preview-name');
    const previewMeta = document.getElementById('cover-preview-meta');

    // List elements
    const studioCount = document.getElementById('studio-count');
    const searchForm = document.getElementById('studio-search-form');
    const searchInput = document.getElementById('studio-search-input');
    const searchClearBtn = document.getElementById('studio-search-clear');
    const typeTabs = Array.from(document.querySelectorAll('.studio-type-tab'));
    const loadingEl = document.getElementById('studio-loading');
    const errorEl = document.getElementById('studio-error');
    const errorMessageEl = document.getElementById('studio-error-message');
    const retryBtn = document.getElementById('studio-retry-btn');
    const emptyEl = document.getElementById('studio-empty');
    const listEl = document.getElementById('studio-list');
    const paginationEl = document.getElementById('studio-pagination');

    // Delete modal elements
    const deleteModal = document.getElementById('delete-modal');
    const deleteTargetBox = document.getElementById('delete-target-box');
    const deleteModalDesc = document.getElementById('delete-modal-desc');
    const deleteModalError = document.getElementById('delete-modal-error');
    const confirmDeleteBtn = document.getElementById('confirm-delete-btn');

    bindModalDismiss(deleteModal);

    function setListView(view) {
        loadingEl.hidden = view !== 'loading';
        errorEl.hidden = view !== 'error';
        emptyEl.hidden = view !== 'empty';
        listEl.hidden = view !== 'ready';
        if (view !== 'ready') {
            paginationEl.hidden = true;
        }
    }

    function revokePreviewObjectUrl() {
        if (state.previewObjectUrl) {
            URL.revokeObjectURL(state.previewObjectUrl);
            state.previewObjectUrl = null;
        }
    }

    function clearFieldError(fieldName) {
        const errorSlot = mediaForm.querySelector(`[data-error-for="${fieldName}"]`);
        if (errorSlot) {
            errorSlot.textContent = '';
            errorSlot.hidden = true;
        }
        const field = mediaForm.elements.namedItem(fieldName);
        if (field && typeof field.removeAttribute === 'function') {
            field.removeAttribute('aria-invalid');
        }
        if (fieldName === 'cover') {
            coverDropzone.classList.remove('is-invalid');
        }
    }

    function showCoverPreview(src, label, name, meta = '', { canClear = false } = {}) {
        if (!src) {
            previewBox.hidden = true;
            previewImg.hidden = true;
            previewImg.removeAttribute('src');
            previewLabel.textContent = 'Pratinjau cover';
            previewName.textContent = '';
            previewMeta.textContent = '';
            coverClearBtn.hidden = true;
            coverBrowseLabel.textContent = 'Pilih File';
            return;
        }
        previewImg.hidden = false;
        previewImg.src = src;
        previewLabel.textContent = label;
        previewName.textContent = name || '';
        previewMeta.textContent = meta || '';
        coverClearBtn.hidden = !canClear;
        coverBrowseLabel.textContent = 'Ganti File';
        previewBox.hidden = false;
    }

    function applySelectedFile(file) {
        revokePreviewObjectUrl();
        clearFieldError('cover');

        if (!file) {
            state.selectedFile = null;
            if (state.editingCoverUrl) {
                showCoverPreview(
                    state.editingCoverUrl,
                    'Cover saat ini',
                    'Cover tersimpan',
                    'Kosongkan jika ingin mempertahankan file lama.',
                    { canClear: false }
                );
            } else {
                showCoverPreview(null, '', '');
            }
            return;
        }

        state.selectedFile = file;
        const mimeText = file.type || 'Format tidak terdeteksi';
        const sizeText = formatFileSize(file.size);

        if (file.type && file.type.startsWith('image/')) {
            state.previewObjectUrl = URL.createObjectURL(file);
            showCoverPreview(
                state.previewObjectUrl,
                'File baru siap diunggah',
                file.name,
                `${sizeText} | ${mimeText}`,
                { canClear: true }
            );
        } else {
            // Tetap izinkan file non-gambar dikirim agar validasi 422 backend dapat diuji.
            previewImg.hidden = true;
            previewImg.removeAttribute('src');
            previewLabel.textContent = 'File dipilih (validasi saat simpan)';
            previewName.textContent = file.name;
            previewMeta.textContent = `${sizeText} | ${mimeText}`;
            coverClearBtn.hidden = false;
            coverBrowseLabel.textContent = 'Ganti File';
            previewBox.hidden = false;
        }
    }

    function syncContextualFields() {
        const selectedType = typeSelect.value;

        if (selectedType === 'Manga') {
            contextualFieldsLabel.textContent = 'Atribut Khusus Manga';
            episodesStudioGroup.hidden = true;
            chaptersAuthorGroup.hidden = false;
            countryWrap.hidden = true;
        } else if (selectedType === 'Drama') {
            contextualFieldsLabel.textContent = 'Atribut Khusus Drama';
            episodesStudioGroup.hidden = false;
            episodesWrap.hidden = false;
            studioWrap.hidden = true;
            chaptersAuthorGroup.hidden = true;
            countryWrap.hidden = false;
        } else {
            contextualFieldsLabel.textContent = 'Atribut Khusus Anime';
            episodesStudioGroup.hidden = false;
            episodesWrap.hidden = false;
            studioWrap.hidden = false;
            chaptersAuthorGroup.hidden = true;
            countryWrap.hidden = true;
        }
    }

    function syncEditingHighlight() {
        listEl.querySelectorAll('.studio-item').forEach((card) => {
            const isActive = state.editingId !== null && String(card.dataset.mediaId) === String(state.editingId);
            card.classList.toggle('is-editing', isActive);
            const tag = card.querySelector('.studio-editing-tag');
            if (tag) {
                tag.hidden = !isActive;
            }
        });
    }

    function setFormFieldsDisabled(disabled) {
        const controls = mediaForm.querySelectorAll('input, select, textarea, button');
        controls.forEach((control) => {
            if (control === submitBtn) {
                return;
            }
            control.disabled = disabled;
        });
        cancelEditBtn.disabled = disabled;
        if (newContentBtn) {
            newContentBtn.disabled = disabled;
        }
        coverDropzone.setAttribute('aria-disabled', disabled ? 'true' : 'false');
    }

    function resetFormMode() {
        state.editingId = null;
        state.editingCoverUrl = null;
        state.selectedFile = null;
        revokePreviewObjectUrl();
        mediaForm.reset();
        clearFieldErrors(mediaForm);
        coverDropzone.classList.remove('is-invalid');
        formPanelTitle.textContent = 'Tambah Konten Baru';
        modeTitle.textContent = '';
        modeBanner.hidden = true;
        submitBtn.dataset.originalLabel = 'Simpan Konten';
        submitBtn.textContent = 'Simpan Konten';
        showCoverPreview(null, '', '');
        syncContextualFields();
        syncEditingHighlight();
    }

    function enterEditMode(media) {
        state.editingId = media.id;
        state.editingCoverUrl = media.cover_url || null;
        state.selectedFile = null;
        revokePreviewObjectUrl();
        clearFieldErrors(mediaForm);
        coverDropzone.classList.remove('is-invalid');
        hideBanner(formBanner);

        formPanelTitle.textContent = 'Edit Konten';
        modeTitle.textContent = media.title || 'Tanpa judul';
        modeBanner.hidden = false;
        submitBtn.dataset.originalLabel = 'Simpan Perubahan';
        submitBtn.textContent = 'Simpan Perubahan';

        mediaForm.elements.title.value = media.title || '';
        mediaForm.elements.type.value = media.type || '';
        mediaForm.elements.genre.value = media.genre || '';
        mediaForm.elements.rating.value = media.rating !== null && media.rating !== undefined ? String(media.rating) : '';
        mediaForm.elements.release_year.value = media.release_year !== null && media.release_year !== undefined ? String(media.release_year) : '';
        mediaForm.elements.episodes.value = media.episodes !== null && media.episodes !== undefined ? String(media.episodes) : '';
        mediaForm.elements.studio.value = media.studio || '';
        mediaForm.elements.chapters.value = media.chapters !== null && media.chapters !== undefined ? String(media.chapters) : '';
        mediaForm.elements.author.value = media.author || '';
        mediaForm.elements.country.value = media.country || '';
        mediaForm.elements.description.value = media.description || '';
        coverInput.value = '';

        syncContextualFields();

        if (media.cover_url) {
            showCoverPreview(
                media.cover_url,
                'Cover saat ini',
                media.cover_path || 'Cover tersimpan',
                'Kosongkan jika ingin mempertahankan file lama.',
                { canClear: false }
            );
        } else {
            showCoverPreview(null, '', '');
        }

        mediaForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
        mediaForm.elements.title.focus();
        syncEditingHighlight();
    }

    function buildFormData({ isEdit }) {
        const formData = new FormData();
        const fields = [
            'title',
            'type',
            'genre',
            'rating',
            'release_year',
            'episodes',
            'chapters',
            'author',
            'studio',
            'country',
            'description',
        ];
        const requiredFields = new Set(['title', 'type', 'genre']);

        fields.forEach((fieldName) => {
            const el = mediaForm.elements.namedItem(fieldName);
            if (!el) {
                return;
            }
            // Jangan kirim field kontekstual yang sedang disembunyikan sesuai jenis media.
            const wrap = el.closest('[data-field-wrap]');
            const group = el.closest('[data-field-group]');
            if (!requiredFields.has(fieldName) && ((wrap && wrap.hidden) || (group && group.hidden))) {
                return;
            }

            const value = el.value.trim();
            // Selalu kirim field wajib (title, type, genre) agar validasi 422 backend berjalan.
            if (value !== '' || requiredFields.has(fieldName)) {
                formData.append(fieldName, value);
            }
        });

        const coverFile = state.selectedFile || (coverInput.files && coverInput.files[0]);
        if (coverFile) {
            formData.append('cover', coverFile);
        }

        // Laravel membutuhkan POST + _method=PATCH untuk multipart/form-data saat update file.
        if (isEdit) {
            formData.append('_method', 'PATCH');
        }

        return formData;
    }

    function buildEditorialThumb(media) {
        const typeKey = String(media.type || 'Anime').toLowerCase();
        const extraClass =
            typeKey === 'manga'
                ? ' studio-item-thumb-manga'
                : typeKey === 'drama'
                  ? ' studio-item-thumb-drama'
                  : '';
        const words = String(media.title || 'FP').trim().split(/\s+/).filter(Boolean);
        const initial = words.length >= 2
            ? `${words[0][0]}${words[1][0]}`.toUpperCase()
            : String(media.title || 'FP').slice(0, 2).toUpperCase();

        return createEl('div', { className: `studio-item-thumb-editorial${extraClass}` }, [
            createEl('span', { className: 'studio-item-thumb-initial', textContent: initial }),
            createEl('span', { className: 'studio-item-thumb-type', textContent: media.type || 'Media' }),
        ]);
    }

    function buildThumbnail(media) {
        if (!media.cover_url) {
            return buildEditorialThumb(media);
        }

        const img = createEl('img', {
            src: media.cover_url,
            alt: `Cover ${media.title}`,
            className: 'studio-item-thumb',
            width: '74',
            height: '98',
            loading: 'lazy',
        });

        img.addEventListener('error', () => {
            const parent = img.parentElement;
            if (parent) {
                parent.replaceChild(buildEditorialThumb(media), img);
            }
        });

        return img;
    }

    function buildMetaText(media) {
        const parts = [media.genre || 'Genre belum diatur'];
        if (media.studio) {
            parts.push(`Studio: ${media.studio}`);
        } else if (media.author) {
            parts.push(`Penulis: ${media.author}`);
        } else if (media.country) {
            parts.push(media.country);
        }
        return parts.join(' | ');
    }

    function openDeleteConfirmation(media, triggerEl) {
        state.deletingMedia = media;
        deleteTargetBox.textContent = '';

        const headBadges = [
            createEl('span', {
                className: getTypeBadgeClass(media.type),
                textContent: media.type || 'Media',
            }),
            createEl('span', {
                className: 'rating-badge',
            }, [createStarIcon(), createEl('span', { textContent: formatRating(media.rating) })]),
        ];

        if (media.release_year) {
            headBadges.push(createEl('span', {
                className: 'studio-year-pill',
                textContent: String(media.release_year),
            }));
        }

        deleteTargetBox.appendChild(createEl('div', { className: 'delete-target-head' }, headBadges));
        deleteTargetBox.appendChild(createEl('p', {
            className: 'delete-target-title',
            textContent: media.title || 'Tanpa judul',
        }));
        deleteTargetBox.appendChild(createEl('p', {
            className: 'delete-target-meta',
            textContent: buildMetaText(media),
        }));
        deleteTargetBox.hidden = false;

        deleteModalDesc.textContent = media.cover_url
            ? 'Konten ini dan file cover yang tersimpan di server akan dihapus secara permanen. Tindakan ini tidak dapat dibatalkan.'
            : 'Konten ini akan dihapus secara permanen dari katalog FlipPlay. Tindakan ini tidak dapat dibatalkan.';

        hideBanner(deleteModalError);
        openModal(deleteModal, triggerEl);
    }

    function renderStudioItem(media) {
        const editBtn = createEl('button', {
            type: 'button',
            className: 'btn btn-secondary btn-sm',
            textContent: 'Edit',
            onClick: () => enterEditMode(media),
        });

        const deleteBtn = createEl('button', {
            type: 'button',
            className: 'btn btn-danger btn-sm',
            textContent: 'Hapus',
            onClick: (event) => openDeleteConfirmation(media, event.currentTarget),
        });

        const isEditing = state.editingId !== null && String(media.id) === String(state.editingId);

        const badges = [
            createEl('span', {
                className: getTypeBadgeClass(media.type),
                textContent: media.type || 'Media',
            }),
            createEl('span', { className: 'rating-badge' }, [
                createStarIcon(),
                createEl('span', { textContent: formatRating(media.rating) }),
            ]),
        ];

        if (media.release_year) {
            badges.push(createEl('span', {
                className: 'studio-year-pill',
                textContent: String(media.release_year),
            }));
        }

        badges.push(createEl('span', {
            className: media.cover_url
                ? 'studio-cover-pill studio-cover-pill-ok'
                : 'studio-cover-pill studio-cover-pill-none',
            textContent: media.cover_url ? 'Ada Cover' : 'Tanpa Cover',
        }));

        badges.push(createEl('span', {
            className: 'studio-editing-tag',
            textContent: 'Sedang diedit',
            hidden: !isEditing,
        }));

        const infoChildren = [
            createEl('div', { className: 'studio-item-badges' }, badges),
            createEl('h3', { className: 'studio-item-title', textContent: media.title || 'Tanpa judul' }),
            createEl('p', { className: 'studio-item-meta', textContent: buildMetaText(media) }),
        ];

        if (media.cover_url) {
            infoChildren.push(createEl('div', { className: 'studio-item-footer' }, [
                createEl('a', {
                    href: media.cover_url,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                    className: 'text-link',
                    textContent: 'Buka URL cover',
                }),
            ]));
        }

        return createEl('article', {
            className: `studio-item${isEditing ? ' is-editing' : ''}`,
            'data-media-id': String(media.id),
        }, [
            buildThumbnail(media),
            createEl('div', { className: 'studio-item-info' }, infoChildren),
            createEl('div', { className: 'studio-item-actions' }, [editBtn, deleteBtn]),
        ]);
    }

    function renderPagination(meta) {
        paginationEl.textContent = '';

        if (!meta || !meta.last_page || meta.last_page <= 1) {
            paginationEl.hidden = true;
            return;
        }

        const current = meta.current_page;
        const last = meta.last_page;

        const prevBtn = createEl('button', {
            type: 'button',
            className: 'btn btn-secondary btn-sm',
            textContent: 'Sebelumnya',
            disabled: current <= 1,
            onClick: () => {
                if (current > 1) {
                    state.page = current - 1;
                    loadStudioMedia();
                }
            },
        });

        const info = createEl('span', {
            className: 'page-info',
            textContent: `Halaman ${current} dari ${last}`,
        });

        const nextBtn = createEl('button', {
            type: 'button',
            className: 'btn btn-secondary btn-sm',
            textContent: 'Berikutnya',
            disabled: current >= last,
            onClick: () => {
                if (current < last) {
                    state.page = current + 1;
                    loadStudioMedia();
                }
            },
        });

        paginationEl.appendChild(prevBtn);
        paginationEl.appendChild(info);
        paginationEl.appendChild(nextBtn);
        paginationEl.hidden = false;
    }

    function handleForbidden(message) {
        // Jangan hapus token valid saat 403; cukup tampilkan pesan akses ditolak.
        studioOverview.hidden = true;
        studioWorkbench.hidden = true;
        showBanner(
            studioBanner,
            message || 'Akses ditolak (403). Akun Anda tidak memiliki hak akses Creator Studio.',
            'error'
        );
    }

    async function loadStudioOverview() {
        try {
            const result = await apiFetch('/creator-studio/media?page=1&per_page=100', {
                method: 'GET',
            });

            const items = Array.isArray(result?.data) ? result.data : [];
            const meta = result?.meta || null;
            const total = meta && typeof meta.total === 'number' ? meta.total : items.length;
            const withCovers = items.filter((item) => Boolean(item.cover_url)).length;
            const animeCount = items.filter((item) => String(item.type || '').toLowerCase() === 'anime').length;
            const otherCount = items.filter((item) => {
                const t = String(item.type || '').toLowerCase();
                return t === 'manga' || t === 'drama';
            }).length;

            statTotalEl.textContent = String(total);
            statCoversEl.textContent = String(withCovers);
            statAnimeEl.textContent = String(animeCount);
            statOtherEl.textContent = String(otherCount);
        } catch (error) {
            if (error.status === 401) {
                return;
            }
            if (error.status === 403) {
                handleForbidden(error.message);
                return;
            }
            statTotalEl.textContent = '-';
            statCoversEl.textContent = '-';
            statAnimeEl.textContent = '-';
            statOtherEl.textContent = '-';
        }
    }

    async function loadStudioMedia() {
        setListView('loading');
        studioCount.textContent = 'Memuat...';

        const params = new URLSearchParams();
        params.set('page', String(state.page));
        params.set('per_page', String(state.perPage));
        if (state.search) {
            params.set('search', state.search);
        }
        if (state.type) {
            params.set('type', state.type);
        }

        try {
            const result = await apiFetch(`/creator-studio/media?${params.toString()}`, {
                method: 'GET',
            });

            const items = Array.isArray(result?.data) ? result.data : [];
            const meta = result?.meta || null;
            const total = meta && typeof meta.total === 'number' ? meta.total : items.length;

            studioCount.textContent = `${total} konten`;
            listEl.textContent = '';

            if (items.length === 0) {
                setListView('empty');
                return;
            }

            items.forEach((media) => {
                listEl.appendChild(renderStudioItem(media));
            });

            renderPagination(meta);
            setListView('ready');
            triggerEnterAnimation(listEl);
        } catch (error) {
            if (error.status === 401) {
                return;
            }
            if (error.status === 403) {
                handleForbidden(error.message);
                return;
            }
            studioCount.textContent = 'Gagal memuat';
            errorMessageEl.textContent = error.message;
            setListView('error');
        }
    }

    // Sinkronisasi tab filter jenis konten
    typeTabs.forEach((tab) => {
        tab.addEventListener('click', () => {
            const nextType = tab.dataset.type || '';
            if (state.type === nextType) {
                return;
            }
            state.type = nextType;
            state.page = 1;
            typeTabs.forEach((btn) => {
                const isActive = (btn.dataset.type || '') === state.type;
                btn.classList.toggle('is-active', isActive);
                btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
            });
            loadStudioMedia();
        });
    });

    // Tombol Konten Baru di header
    newContentBtn.addEventListener('click', () => {
        hideBanner(formBanner);
        resetFormMode();
        mediaForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
        mediaForm.elements.title.focus();
    });

    // Clear error langsung saat pengguna memperbaiki input
    mediaForm.querySelectorAll('input, select, textarea').forEach((field) => {
        if (!field.name || field.name === 'cover') {
            return;
        }
        const eventName = field.tagName === 'SELECT' ? 'change' : 'input';
        field.addEventListener(eventName, () => clearFieldError(field.name));
    });

    // Pilih file cover via Browse
    coverInput.addEventListener('change', () => {
        const file = coverInput.files && coverInput.files[0];
        applySelectedFile(file || null);
    });

    // Hapus file cover yang baru dipilih
    coverClearBtn.addEventListener('click', () => {
        coverInput.value = '';
        applySelectedFile(null);
    });

    // Drag and drop file cover
    ['dragenter', 'dragover'].forEach((eventName) => {
        coverDropzone.addEventListener(eventName, (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (coverInput.disabled) {
                return;
            }
            coverDropzone.classList.add('is-dragover');
        });
    });

    ['dragleave', 'drop'].forEach((eventName) => {
        coverDropzone.addEventListener(eventName, (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (eventName === 'dragleave' && coverDropzone.contains(event.relatedTarget)) {
                return;
            }
            coverDropzone.classList.remove('is-dragover');
        });
    });

    coverDropzone.addEventListener('drop', (event) => {
        if (coverInput.disabled) {
            return;
        }
        const files = event.dataTransfer && event.dataTransfer.files;
        if (files && files.length > 0) {
            applySelectedFile(files[0]);
        }
    });

    typeSelect.addEventListener('change', syncContextualFields);

    cancelEditBtn.addEventListener('click', () => {
        hideBanner(formBanner);
        resetFormMode();
    });

    // Submit form tambah / edit menggunakan FormData
    mediaForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        clearFieldErrors(mediaForm);
        coverDropzone.classList.remove('is-invalid');
        hideBanner(formBanner);
        hideBanner(studioBanner);

        const isEdit = state.editingId !== null;
        const endpoint = isEdit
            ? `/creator-studio/media/${encodeURIComponent(state.editingId)}`
            : '/creator-studio/media';

        const formData = buildFormData({ isEdit });
        const hasCoverFile = Boolean(state.selectedFile || (coverInput.files && coverInput.files[0]));

        uploadProgressTextEl.textContent = hasCoverFile
            ? 'Mengunggah file cover dan menyimpan konten...'
            : isEdit
              ? 'Menyimpan perubahan ke server...'
              : 'Menyimpan konten baru ke server...';
        uploadProgressEl.hidden = false;
        setFormFieldsDisabled(true);
        setSubmitState(
            submitBtn,
            true,
            isEdit ? 'Memperbarui konten...' : hasCoverFile ? 'Mengunggah & menyimpan...' : 'Menyimpan...'
        );

        try {
            await apiFetch(endpoint, {
                method: 'POST',
                body: formData,
            });

            const successMsg = isEdit
                ? 'Konten berhasil diperbarui.'
                : 'Konten baru berhasil ditambahkan ke katalog FlipPlay.';

            resetFormMode();
            showBanner(formBanner, successMsg, 'success');
            showToast(successMsg, 'success');

            state.page = 1;
            await Promise.all([loadStudioMedia(), loadStudioOverview()]);
        } catch (error) {
            if (error.status === 401) {
                return;
            }
            if (error.status === 403) {
                handleForbidden(error.message);
                return;
            }
            if (error.status === 422 && error.errors) {
                const count = applyFieldErrors(mediaForm, error.errors);
                if (error.errors.cover) {
                    coverDropzone.classList.add('is-invalid');
                }
                showBanner(
                    formBanner,
                    count > 0
                        ? 'Periksa kembali kolom yang ditandai merah.'
                        : error.message,
                    'error'
                );
            } else {
                showBanner(formBanner, error.message, 'error');
            }
        } finally {
            uploadProgressEl.hidden = true;
            setFormFieldsDisabled(false);
            setSubmitState(submitBtn, false);
        }
    });

    // Konfirmasi hapus konten
    confirmDeleteBtn.addEventListener('click', async () => {
        const target = state.deletingMedia;
        if (!target) {
            return;
        }

        hideBanner(deleteModalError);
        setSubmitState(confirmDeleteBtn, true, 'Menghapus...');

        try {
            await apiFetch(`/creator-studio/media/${encodeURIComponent(target.id)}`, {
                method: 'DELETE',
            });

            const deletedTitle = target.title;
            const deletedId = target.id;
            state.deletingMedia = null;
            closeModal(deleteModal);

            if (state.editingId === deletedId) {
                resetFormMode();
            }

            const deleteMsg = `Konten "${deletedTitle}" berhasil dihapus.`;
            showBanner(studioBanner, deleteMsg, 'success');
            showToast(deleteMsg, 'success');
            await Promise.all([loadStudioMedia(), loadStudioOverview()]);
        } catch (error) {
            if (error.status === 401) {
                return;
            }
            if (error.status === 403) {
                closeModal(deleteModal);
                handleForbidden(error.message);
                return;
            }
            showBanner(deleteModalError, error.message, 'error');
        } finally {
            setSubmitState(confirmDeleteBtn, false);
        }
    });

    // Pencarian daftar konten
    searchForm.addEventListener('submit', (event) => {
        event.preventDefault();
        state.search = searchInput.value.trim();
        state.page = 1;
        searchClearBtn.hidden = state.search.length === 0;
        loadStudioMedia();
    });

    searchInput.addEventListener('input', () => {
        searchClearBtn.hidden = searchInput.value.trim().length === 0;
    });

    searchClearBtn.addEventListener('click', () => {
        searchInput.value = '';
        state.search = '';
        state.page = 1;
        searchClearBtn.hidden = true;
        loadStudioMedia();
        searchInput.focus();
    });

    retryBtn.addEventListener('click', () => {
        loadStudioMedia();
        loadStudioOverview();
    });

    // Inisialisasi awal
    syncContextualFields();
    loadStudioMedia();
    loadStudioOverview();
}
