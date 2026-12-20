import { apiFetch } from './api.js';
import { getUserId, isAuthenticated } from './auth.js';
import { initNavigation } from './navigation.js';
import {
    bindModalDismiss,
    createEl,
    createStarIcon,
    formatRating,
    hideBanner,
    openModal,
    setSubmitState,
    showBanner,
} from './ui.js';

initNavigation();

const state = {
    page: 1,
    perPage: 12,
    search: '',
    type: '', // '', 'Anime', 'Manga', 'Drama', atau '__collection__'
    collectionIds: new Set(),
    collectionLoaded: false,
    activeDetailMedia: null,
};

// Elemen DOM utama
const homeBanner = document.getElementById('home-banner');
const catalogCount = document.getElementById('catalog-count');
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const searchClearBtn = document.getElementById('search-clear');
const filterTabs = Array.from(document.querySelectorAll('.filter-tab'));
const collectionTab = document.getElementById('tab-collection');

const loadingEl = document.getElementById('catalog-loading');
const errorEl = document.getElementById('catalog-error');
const errorMessageEl = document.getElementById('catalog-error-message');
const retryBtn = document.getElementById('catalog-retry-btn');
const emptyEl = document.getElementById('catalog-empty');
const emptyTitleEl = document.getElementById('catalog-empty-title');
const emptyDescEl = document.getElementById('catalog-empty-desc');
const resetBtn = document.getElementById('catalog-reset-btn');
const gridEl = document.getElementById('media-grid');
const paginationEl = document.getElementById('pagination');

// Elemen modal detail
const detailModal = document.getElementById('detail-modal');
const detailTitle = document.getElementById('detail-modal-title');
const detailBanner = document.getElementById('detail-banner');
const detailLoading = document.getElementById('detail-loading');
const detailContent = document.getElementById('detail-content');
const detailCollectionBtn = document.getElementById('detail-collection-btn');

bindModalDismiss(detailModal);

// Tampilkan tab Koleksi Saya hanya untuk pengguna yang sudah login.
if (collectionTab) {
    collectionTab.hidden = !isAuthenticated() || !getUserId();
}

function setViewState(view) {
    loadingEl.hidden = view !== 'loading';
    errorEl.hidden = view !== 'error';
    emptyEl.hidden = view !== 'empty';
    gridEl.hidden = view !== 'ready';
    if (view !== 'ready') {
        paginationEl.hidden = true;
    }
}

function updateActiveTab() {
    filterTabs.forEach((tab) => {
        const isActive = tab.dataset.type === state.type;
        tab.classList.toggle('is-active', isActive);
        tab.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
}

function updateSearchClearVisibility() {
    if (searchClearBtn) {
        searchClearBtn.hidden = searchInput.value.trim().length === 0;
    }
}

function buildCoverElement(media, { isFirstCard = false } = {}) {
    const wrap = createEl('div', { className: 'media-cover-wrap' });

    if (media.cover_url) {
        const img = createEl('img', {
            src: media.cover_url,
            alt: `Cover ${media.title}`,
            className: 'media-cover-img',
            width: '300',
            height: '400',
            loading: isFirstCard ? 'eager' : 'lazy',
            fetchpriority: isFirstCard ? 'high' : undefined,
        });

        img.addEventListener('error', () => {
            wrap.textContent = '';
            wrap.appendChild(buildNoCoverFallback(media.type));
        });

        wrap.appendChild(img);
    } else {
        wrap.appendChild(buildNoCoverFallback(media.type));
    }

    return wrap;
}

function buildNoCoverFallback(mediaType) {
    return createEl('div', { className: 'media-cover-placeholder' }, [
        createEl('span', { className: 'media-cover-placeholder-type', textContent: mediaType || 'Media' }),
        createEl('span', { className: 'media-cover-placeholder-label', textContent: 'Tanpa gambar cover' }),
    ]);
}

function renderMediaCard(media, index) {
    const yearText = media.release_year ? `Tahun ${media.release_year}` : 'Tahun belum tersedia';

    const ratingSpan = createEl('span', { className: 'media-rating' }, [
        createStarIcon(),
        document.createTextNode(formatRating(media.rating)),
    ]);

    const detailBtn = createEl('button', {
        type: 'button',
        className: 'btn btn-secondary btn-full btn-sm',
        textContent: 'Lihat Detail',
        onClick: (event) => openMediaDetail(media.id, event.currentTarget),
    });

    return createEl('article', { className: 'media-card' }, [
        buildCoverElement(media, { isFirstCard: index === 0 }),
        createEl('div', { className: 'media-body' }, [
            createEl('div', { className: 'media-meta-row' }, [
                createEl('span', { className: 'media-type-tag', textContent: media.type || 'Media' }),
                ratingSpan,
            ]),
            createEl('h2', { className: 'media-title', textContent: media.title || 'Tanpa judul' }),
            createEl('p', { className: 'media-genre', textContent: media.genre || 'Genre tidak dicantumkan' }),
            createEl('p', { className: 'media-year-line', textContent: yearText }),
            createEl('div', { className: 'media-footer' }, [detailBtn]),
        ]),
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
                loadCatalog();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        },
    });

    const pageInfo = createEl('span', {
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
                loadCatalog();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        },
    });

    paginationEl.appendChild(prevBtn);
    paginationEl.appendChild(pageInfo);
    paginationEl.appendChild(nextBtn);
    paginationEl.hidden = false;
}

async function fetchUserCollection() {
    const userId = getUserId();
    if (!isAuthenticated() || !userId) {
        return [];
    }
    const result = await apiFetch(`/users/${encodeURIComponent(userId)}/collection`, {
        method: 'GET',
    });
    const list = Array.isArray(result?.data) ? result.data : [];
    state.collectionIds = new Set(list.map((item) => Number(item.id)));
    state.collectionLoaded = true;
    return list;
}

async function loadCatalog() {
    hideBanner(homeBanner);
    setViewState('loading');
    catalogCount.textContent = 'Memuat katalog...';

    try {
        if (state.type === '__collection__') {
            const list = await fetchUserCollection();
            const keyword = state.search.toLowerCase();
            const filtered = keyword
                ? list.filter((item) => String(item.title || '').toLowerCase().includes(keyword))
                : list;

            catalogCount.textContent = `${filtered.length} media di koleksi`;
            gridEl.textContent = '';
            paginationEl.hidden = true;

            if (filtered.length === 0) {
                emptyTitleEl.textContent = keyword
                    ? 'Tidak ada media cocok di koleksi'
                    : 'Koleksi Anda masih kosong';
                emptyDescEl.textContent = keyword
                    ? 'Coba kata kunci lain atau kembali ke katalog penuh.'
                    : 'Buka detail media di katalog lalu klik Simpan ke Koleksi.';
                setViewState('empty');
                return;
            }

            filtered.forEach((media, index) => {
                gridEl.appendChild(renderMediaCard(media, index));
            });
            setViewState('ready');
            return;
        }

        const params = new URLSearchParams();
        params.set('page', String(state.page));
        params.set('per_page', String(state.perPage));
        if (state.search) {
            params.set('search', state.search);
        }
        if (state.type) {
            params.set('type', state.type);
        }

        const result = await apiFetch(`/media?${params.toString()}`, {
            method: 'GET',
            skipAuthRedirect: true,
        });

        const items = Array.isArray(result?.data) ? result.data : [];
        const meta = result?.meta || null;
        const total = meta && typeof meta.total === 'number' ? meta.total : items.length;

        catalogCount.textContent = `${total} media tersedia`;
        gridEl.textContent = '';

        if (items.length === 0) {
            emptyTitleEl.textContent = state.search || state.type
                ? 'Tidak ada media yang cocok'
                : 'Katalog media masih kosong';
            emptyDescEl.textContent = state.search || state.type
                ? 'Ubah kata kunci pencarian atau pilih filter jenis media lain.'
                : 'Belum ada konten yang dipublikasikan oleh creator.';
            setViewState('empty');
            return;
        }

        items.forEach((media, index) => {
            gridEl.appendChild(renderMediaCard(media, index));
        });

        renderPagination(meta);
        setViewState('ready');
    } catch (error) {
        catalogCount.textContent = 'Gagal memuat data';
        errorMessageEl.textContent = error.message;
        setViewState('error');
    }
}

function updateDetailCollectionButton(mediaId) {
    if (!detailCollectionBtn) {
        return;
    }

    if (!isAuthenticated() || !getUserId()) {
        detailCollectionBtn.hidden = true;
        return;
    }

    const inCollection = state.collectionIds.has(Number(mediaId));
    detailCollectionBtn.hidden = false;
    detailCollectionBtn.disabled = false;
    detailCollectionBtn.dataset.inCollection = inCollection ? 'true' : 'false';
    detailCollectionBtn.dataset.originalLabel = inCollection
        ? 'Hapus dari Koleksi'
        : 'Simpan ke Koleksi';
    detailCollectionBtn.textContent = detailCollectionBtn.dataset.originalLabel;
    detailCollectionBtn.className = inCollection ? 'btn btn-danger' : 'btn btn-primary';
}

function buildDetailItem(label, value) {
    return createEl('div', {}, [
        createEl('dt', { textContent: label }),
        createEl('dd', { textContent: String(value) }),
    ]);
}

async function openMediaDetail(mediaId, triggerEl) {
    state.activeDetailMedia = null;
    detailTitle.textContent = 'Detail Media';
    detailContent.textContent = '';
    detailContent.hidden = true;
    detailLoading.hidden = false;
    detailCollectionBtn.hidden = true;
    hideBanner(detailBanner);

    openModal(detailModal, triggerEl);

    try {
        const result = await apiFetch(`/media/${encodeURIComponent(mediaId)}`, {
            method: 'GET',
            skipAuthRedirect: true,
        });
        const media = result?.data;
        if (!media) {
            throw new Error('Data detail media tidak ditemukan.');
        }

        state.activeDetailMedia = media;
        detailTitle.textContent = media.title || 'Detail Media';

        // Muat status koleksi pengguna jika sudah login.
        if (isAuthenticated() && getUserId() && !state.collectionLoaded) {
            try {
                await fetchUserCollection();
            } catch (err) {
                if (err.status === 401) {
                    return;
                }
            }
        }

        let coverNode;
        if (media.cover_url) {
            const img = createEl('img', {
                src: media.cover_url,
                alt: `Cover ${media.title}`,
                className: 'modal-detail-cover',
                width: '210',
                height: '280',
            });
            img.addEventListener('error', () => {
                const parent = img.parentElement;
                if (parent) {
                    parent.replaceChild(
                        createEl('div', { className: 'modal-detail-placeholder' }, [
                            createEl('span', {
                                className: 'media-cover-placeholder-type',
                                textContent: media.type || 'Media',
                            }),
                            createEl('span', {
                                textContent: 'Gambar cover tidak dapat dimuat',
                            }),
                        ]),
                        img
                    );
                }
            });
            coverNode = img;
        } else {
            coverNode = createEl('div', { className: 'modal-detail-placeholder' }, [
                createEl('span', {
                    className: 'media-cover-placeholder-type',
                    textContent: media.type || 'Media',
                }),
                createEl('span', { textContent: 'Tanpa gambar cover' }),
            ]);
        }

        const dlItems = [
            buildDetailItem('Jenis Media', media.type || '-'),
            buildDetailItem('Genre', media.genre || '-'),
            buildDetailItem('Rating', formatRating(media.rating)),
            buildDetailItem('Tahun Rilis', media.release_year || '-'),
        ];

        if (media.episodes !== undefined && media.episodes !== null) {
            dlItems.push(buildDetailItem('Episode', media.episodes));
        }
        if (media.chapters !== undefined && media.chapters !== null) {
            dlItems.push(buildDetailItem('Chapter', media.chapters));
        }
        if (media.studio) {
            dlItems.push(buildDetailItem('Studio', media.studio));
        }
        if (media.author) {
            dlItems.push(buildDetailItem('Penulis', media.author));
        }
        if (media.country) {
            dlItems.push(buildDetailItem('Negara', media.country));
        }

        const infoColumn = createEl('div', {}, [
            createEl('dl', { className: 'detail-dl' }, dlItems),
            createEl('p', {
                className: 'detail-synopsis',
                textContent: media.description || 'Belum ada deskripsi untuk media ini.',
            }),
        ]);

        if (media.cover_url) {
            infoColumn.appendChild(
                createEl('a', {
                    href: media.cover_url,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                    className: 'text-link',
                    textContent: 'Buka URL gambar cover',
                })
            );
        }

        const layout = createEl('div', { className: 'modal-detail-layout' }, [
            coverNode,
            infoColumn,
        ]);

        detailContent.textContent = '';
        detailContent.appendChild(layout);
        detailContent.hidden = false;

        updateDetailCollectionButton(media.id);
    } catch (error) {
        showBanner(detailBanner, error.message, 'error');
    } finally {
        detailLoading.hidden = true;
    }
}

if (detailCollectionBtn) {
    detailCollectionBtn.addEventListener('click', async () => {
        const media = state.activeDetailMedia;
        const userId = getUserId();
        if (!media || !userId) {
            return;
        }

        hideBanner(detailBanner);
        const isRemoving = detailCollectionBtn.dataset.inCollection === 'true';
        setSubmitState(
            detailCollectionBtn,
            true,
            isRemoving ? 'Menghapus...' : 'Menyimpan...'
        );

        try {
            const endpoint = `/users/${encodeURIComponent(userId)}/collection/${encodeURIComponent(media.id)}`;
            if (isRemoving) {
                await apiFetch(endpoint, { method: 'DELETE' });
                state.collectionIds.delete(Number(media.id));
                showBanner(detailBanner, 'Media berhasil dihapus dari koleksi Anda.', 'success');
            } else {
                await apiFetch(endpoint, { method: 'POST' });
                state.collectionIds.add(Number(media.id));
                showBanner(detailBanner, 'Media berhasil disimpan ke koleksi Anda.', 'success');
            }

            updateDetailCollectionButton(media.id);

            if (state.type === '__collection__') {
                loadCatalog();
            }
        } catch (error) {
            if (error.status === 401) {
                return;
            }
            if (error.status === 409) {
                state.collectionIds.add(Number(media.id));
                updateDetailCollectionButton(media.id);
                showBanner(detailBanner, error.message, 'info');
            } else {
                showBanner(detailBanner, error.message, 'error');
            }
        } finally {
            setSubmitState(detailCollectionBtn, false);
            if (state.activeDetailMedia) {
                updateDetailCollectionButton(state.activeDetailMedia.id);
            }
        }
    });
}

// Event pencarian dan filter
searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    state.search = searchInput.value.trim();
    state.page = 1;
    updateSearchClearVisibility();
    loadCatalog();
});

searchInput.addEventListener('input', updateSearchClearVisibility);

searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    state.search = '';
    state.page = 1;
    updateSearchClearVisibility();
    loadCatalog();
    searchInput.focus();
});

filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
        const nextType = tab.dataset.type || '';
        if (nextType === state.type) {
            return;
        }
        state.type = nextType;
        state.page = 1;
        updateActiveTab();
        loadCatalog();
    });
});

retryBtn.addEventListener('click', loadCatalog);

resetBtn.addEventListener('click', () => {
    searchInput.value = '';
    state.search = '';
    state.type = '';
    state.page = 1;
    updateSearchClearVisibility();
    updateActiveTab();
    loadCatalog();
});

// Muat katalog awal
loadCatalog();
