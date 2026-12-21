import { apiFetch } from './api.js';
import { getUserId, getUserRole, isAuthenticated } from './auth.js';
import { initNavigation } from './navigation.js';
import {
    bindModalDismiss,
    createEl,
    createHeartIcon,
    createStarIcon,
    formatRating,
    hideBanner,
    openModal,
    pulseElement,
    setSubmitState,
    showBanner,
    showToast,
    triggerEnterAnimation,
} from './ui.js';

initNavigation();

const state = {
    page: 1,
    perPage: 12,
    search: '',
    type: '', // '', 'Anime', 'Manga', 'Drama', atau '__collection__'
    sort: 'latest',
    currentItems: [],
    currentMeta: null,
    overviewItems: [],
    collectionIds: new Set(),
    collectionLoaded: false,
    activeDetailMedia: null,
};

// Elemen hero, spotlight, dan statistik live
const statTotalEl = document.getElementById('stat-total');
const statAnimeEl = document.getElementById('stat-anime');
const statMangaEl = document.getElementById('stat-manga');
const statDramaEl = document.getElementById('stat-drama');
const spotlightCard = document.getElementById('spotlight-card');
const rankedSection = document.getElementById('pilihan');
const rankedGrid = document.getElementById('ranked-grid');

// Elemen format cards
const formatCountAnime = document.getElementById('format-count-anime');
const formatCountManga = document.getElementById('format-count-manga');
const formatCountDrama = document.getElementById('format-count-drama');
const formatListAnime = document.getElementById('format-list-anime');
const formatListManga = document.getElementById('format-list-manga');
const formatListDrama = document.getElementById('format-list-drama');

// Elemen navigasi koleksi & shortcut
const navWatchlistBtn = document.getElementById('nav-watchlist-btn');
const navWatchlistCount = document.getElementById('nav-watchlist-count');
const mobileWatchlistBtn = document.getElementById('mobile-watchlist-btn');
const mobileWatchlistCount = document.getElementById('mobile-watchlist-count');
const tabCollectionCount = document.getElementById('tab-collection-count');
const navSearchShortcut = document.getElementById('nav-search-shortcut');
const mobileSearchBtn = document.getElementById('mobile-search-btn');
const mobileDrawer = document.getElementById('mobile-drawer');
const menuToggle = document.getElementById('menu-toggle');

// Elemen katalog utama
const homeBanner = document.getElementById('home-banner');
const catalogSection = document.getElementById('katalog');
const catalogCount = document.getElementById('catalog-count');
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const searchClearBtn = document.getElementById('search-clear');
const sortSelect = document.getElementById('sort-select');
const filterTabs = Array.from(document.querySelectorAll('.filter-tab'));
const collectionTab = document.getElementById('tab-collection');
const activeFiltersBar = document.getElementById('active-filters-bar');
const activeFiltersText = document.getElementById('active-filters-text');
const activeFiltersClearBtn = document.getElementById('active-filters-clear');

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
const detailLoginHint = document.getElementById('detail-login-hint');

bindModalDismiss(detailModal);

// Tampilkan tab Koleksi Saya hanya untuk pengguna yang sudah login.
const hasUserSession = isAuthenticated() && Boolean(getUserId());
if (collectionTab) {
    collectionTab.hidden = !hasUserSession;
}

function getTypeKey(type) {
    const lower = String(type || '').toLowerCase();
    if (lower === 'manga') return 'manga';
    if (lower === 'drama') return 'drama';
    return 'anime';
}

function getInitials(title) {
    const clean = String(title || 'FP').trim();
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
        return `${words[0][0]}${words[1][0]}`.toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
}

function getTypeBadgeClass(type) {
    return `type-badge type-badge-${getTypeKey(type)}`;
}

function updateCollectionCounters({ pulse = false } = {}) {
    const count = String(state.collectionIds.size);
    [navWatchlistCount, mobileWatchlistCount, tabCollectionCount].forEach((el) => {
        if (!el) return;
        el.textContent = count;
        if (pulse) {
            pulseElement(el);
        }
    });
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

function focusSearchInput() {
    if (catalogSection) {
        catalogSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    window.setTimeout(() => {
        if (searchInput) searchInput.focus();
    }, 220);
}

function buildEditorialPoster(media, { compact = false } = {}) {
    const typeKey = getTypeKey(media.type);
    const children = [
        createEl('span', {
            className: 'editorial-poster-monogram',
            'aria-hidden': 'true',
            textContent: getInitials(media.title),
        }),
    ];

    if (!compact) {
        const creditText = media.studio || media.author || media.country || media.genre || '';
        const stampParts = [String(media.type || 'Media').toUpperCase()];
        if (media.release_year) {
            stampParts.push(String(media.release_year));
        }

        if (creditText) {
            children.push(createEl('p', { className: 'editorial-poster-credit', textContent: creditText }));
        }
        children.push(
            createEl('p', { className: 'editorial-poster-stamp', textContent: stampParts.join(' / ') }),
            createEl('p', { className: 'editorial-poster-note', textContent: 'Cover belum diunggah' })
        );
    }

    return createEl('div', { className: `editorial-poster editorial-poster-${typeKey}` }, children);
}

function updateActiveFiltersBar() {
    if (!activeFiltersBar || !activeFiltersText) return;
    const parts = [];
    if (state.type === '__collection__') {
        parts.push('Tampilan: Koleksi Saya');
    } else if (state.type) {
        parts.push(`Jenis: ${state.type}`);
    }
    if (state.search) {
        parts.push(`Pencarian: "${state.search}"`);
    }
    if (parts.length === 0) {
        activeFiltersBar.hidden = true;
        activeFiltersText.textContent = '';
        return;
    }
    activeFiltersText.textContent = `Filter aktif: ${parts.join(' | ')}`;
    activeFiltersBar.hidden = false;
}

async function toggleCollectionForMedia(media, buttonEl, { showBannerIn = null } = {}) {
    const userId = getUserId();
    if (!hasUserSession || !userId || !media) {
        return;
    }

    const notify = (msg, type) => {
        if (showBannerIn) {
            showBanner(showBannerIn, msg, type);
        } else {
            showToast(msg, type);
        }
    };

    const mediaId = Number(media.id);
    const isRemoving = state.collectionIds.has(mediaId);
    const isWideButton = Boolean(buttonEl && buttonEl.dataset.bookmarkWide === 'true');
    if (buttonEl) {
        buttonEl.disabled = true;
        buttonEl.setAttribute('aria-busy', 'true');
        buttonEl.textContent = '';
        buttonEl.appendChild(createEl('span', { className: 'spinner spinner-sm', 'aria-hidden': 'true' }));
        if (isWideButton) {
            buttonEl.appendChild(createEl('span', { textContent: isRemoving ? 'Menghapus...' : 'Menyimpan...' }));
        }
    }

    try {
        const endpoint = `/users/${encodeURIComponent(userId)}/collection/${encodeURIComponent(mediaId)}`;
        if (isRemoving) {
            await apiFetch(endpoint, { method: 'DELETE' });
            state.collectionIds.delete(mediaId);
            notify(`"${media.title}" dihapus dari Koleksi Saya.`, 'success');
        } else {
            await apiFetch(endpoint, { method: 'POST' });
            state.collectionIds.add(mediaId);
            notify(`"${media.title}" disimpan ke Koleksi Saya.`, 'success');
        }
        updateCollectionCounters({ pulse: true });
        syncBookmarkButtons();
        document.querySelectorAll(`[data-bookmark-id="${mediaId}"]`).forEach((btn) => {
            pulseElement(btn);
        });
        if (state.activeDetailMedia && Number(state.activeDetailMedia.id) === mediaId) {
            updateDetailCollectionButton(mediaId);
        }
        if (state.type === '__collection__') {
            loadCatalog();
        }
    } catch (error) {
        if (error.status === 401) {
            return;
        }
        if (error.status === 409) {
            state.collectionIds.add(mediaId);
            updateCollectionCounters({ pulse: true });
            syncBookmarkButtons();
            notify(error.message, 'info');
        } else {
            notify(error.message, 'error');
        }
    } finally {
        if (buttonEl) {
            buttonEl.disabled = false;
            buttonEl.removeAttribute('aria-busy');
        }
        syncBookmarkButtons();
    }
}

function createBookmarkButton(media, { wide = false } = {}) {
    const mediaId = Number(media.id);
    const saved = state.collectionIds.has(mediaId);
    const labelText = saved ? `Hapus ${media.title} dari Koleksi` : `Simpan ${media.title} ke Koleksi`;

    const children = [createHeartIcon({ filled: saved })];
    if (wide) {
        children.push(createEl('span', { textContent: saved ? 'Tersimpan' : 'Simpan' }));
    }

    return createEl(
        'button',
        {
            type: 'button',
            className: `btn-bookmark${wide ? ' btn-bookmark-wide' : ''}${saved ? ' is-saved' : ''}`,
            'data-bookmark-id': String(mediaId),
            'data-bookmark-wide': wide ? 'true' : 'false',
            'data-bookmark-title': media.title || 'media',
            'aria-pressed': saved ? 'true' : 'false',
            'aria-label': labelText,
            title: labelText,
            onClick: (event) => toggleCollectionForMedia(media, event.currentTarget),
        },
        children
    );
}

function syncBookmarkButtons() {
    document.querySelectorAll('[data-bookmark-id]').forEach((btn) => {
        const mediaId = Number(btn.dataset.bookmarkId);
        const wide = btn.dataset.bookmarkWide === 'true';
        const title = btn.dataset.bookmarkTitle || 'media';
        const saved = state.collectionIds.has(mediaId);
        const labelText = saved ? `Hapus ${title} dari Koleksi` : `Simpan ${title} ke Koleksi`;

        btn.classList.toggle('is-saved', saved);
        btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
        btn.setAttribute('aria-label', labelText);
        btn.title = labelText;
        btn.textContent = '';
        btn.appendChild(createHeartIcon({ filled: saved }));
        if (wide) {
            btn.appendChild(createEl('span', { textContent: saved ? 'Tersimpan' : 'Simpan' }));
        }
    });
}

function createRatingBadge(rating) {
    return createEl('span', { className: 'rating-badge' }, [
        createStarIcon(),
        document.createTextNode(formatRating(rating)),
    ]);
}

function buildCoverElement(media, { isFirstCard = false } = {}) {
    const wrap = createEl('div', { className: 'media-cover-wrap' });

    const overlay = createEl('div', { className: 'media-overlay-top' }, [
        createEl('span', { className: getTypeBadgeClass(media.type), textContent: media.type || 'Media' }),
        createRatingBadge(media.rating),
    ]);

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
            const oldImg = wrap.querySelector('.media-cover-img');
            const oldScrim = wrap.querySelector('.media-cover-scrim');
            if (oldImg) oldImg.remove();
            if (oldScrim) oldScrim.remove();
            wrap.insertBefore(buildEditorialPoster(media), overlay);
        });

        wrap.appendChild(img);
        wrap.appendChild(createEl('div', { className: 'media-cover-scrim', 'aria-hidden': 'true' }));
    } else {
        wrap.appendChild(buildEditorialPoster(media));
    }

    wrap.appendChild(overlay);
    wrap.appendChild(createEl('span', {
        className: 'media-hover-cue',
        'aria-hidden': 'true',
        textContent: 'Lihat Detail',
    }));
    return wrap;
}

function getCreatorInfoText(media) {
    if (media.studio) return media.studio;
    if (media.author) return media.author;
    if (media.country) return media.country;
    return media.genre || '';
}

function getUnitInfoText(media) {
    if (media.episodes) return `${media.episodes} Episode`;
    if (media.chapters) return `${media.chapters} Chapter`;
    if (media.release_year) return `Tahun ${media.release_year}`;
    return '';
}

function renderSpotlight(media) {
    if (!spotlightCard) return;
    spotlightCard.textContent = '';

    if (!media) {
        spotlightCard.appendChild(
            createEl('div', { className: 'spotlight-loading' }, [
                createEl('p', { className: 'state-title', textContent: 'Belum ada sorotan' }),
                createEl('p', {
                    className: 'state-desc',
                    textContent: 'Tambahkan media melalui Creator Studio untuk menampilkan sorotan utama.',
                }),
            ])
        );
        return;
    }

    const typeKey = getTypeKey(media.type);
    const feature = createEl('div', { className: `spotlight-feature spotlight-feature-${typeKey}` });

    if (media.cover_url) {
        const bgImg = createEl('img', {
            src: media.cover_url,
            alt: '',
            'aria-hidden': 'true',
            className: 'spotlight-backdrop-img',
            width: '480',
            height: '320',
            loading: 'eager',
        });
        bgImg.addEventListener('error', () => bgImg.remove());
        feature.appendChild(bgImg);
    }

    feature.appendChild(createEl('div', { className: 'spotlight-scrim', 'aria-hidden': 'true' }));

    const posterWrap = createEl('div', { className: 'spotlight-poster' });
    if (media.cover_url) {
        const img = createEl('img', {
            src: media.cover_url,
            alt: `Cover sorotan ${media.title}`,
            width: '168',
            height: '224',
            loading: 'eager',
            fetchpriority: 'high',
        });
        img.addEventListener('error', () => {
            posterWrap.textContent = '';
            posterWrap.appendChild(buildEditorialPoster(media, { compact: true }));
        });
        posterWrap.appendChild(img);
    } else {
        posterWrap.appendChild(buildEditorialPoster(media, { compact: true }));
    }

    const ratingCallout = createEl('span', { className: 'spotlight-rating' }, [
        createStarIcon(),
        document.createTextNode(formatRating(media.rating)),
        createEl('span', { className: 'spotlight-rating-max', textContent: '/ 10' }),
    ]);

    const metaParts = [
        media.genre,
        media.release_year ? String(media.release_year) : '',
        getCreatorInfoText(media) !== media.genre ? getCreatorInfoText(media) : '',
        getUnitInfoText(media) && !getUnitInfoText(media).startsWith('Tahun') ? getUnitInfoText(media) : '',
    ].filter(Boolean);

    const spotlightActionButtons = [
        createEl('button', {
            type: 'button',
            className: 'btn btn-primary',
            textContent: 'Buka Detail',
            onClick: (event) => openMediaDetail(media.id, event.currentTarget),
        }),
    ];

    if (hasUserSession) {
        spotlightActionButtons.push(createBookmarkButton(media, { wide: true }));
    } else {
        spotlightActionButtons.push(
            createEl('button', {
                type: 'button',
                className: 'btn btn-secondary',
                textContent: `Filter ${media.type || 'Semua'}`,
                onClick: () => jumpToType(media.type || ''),
            })
        );
    }

    const info = createEl('div', { className: 'spotlight-info' }, [
        createEl('div', { className: 'spotlight-top-row' }, [
            createEl('div', { className: 'spotlight-badges' }, [
                createEl('span', { className: 'spotlight-tag', textContent: 'Sorotan Utama' }),
                createEl('span', { className: getTypeBadgeClass(media.type), textContent: media.type || 'Media' }),
            ]),
            ratingCallout,
        ]),
        createEl('h2', { className: 'spotlight-title', textContent: media.title || 'Tanpa judul' }),
        createEl('p', { className: 'spotlight-meta', textContent: metaParts.join(' / ') }),
        createEl('p', {
            className: 'spotlight-desc',
            textContent: media.description || 'Klik Buka Detail untuk membaca informasi lengkap media ini.',
        }),
        createEl('div', { className: 'spotlight-actions' }, spotlightActionButtons),
    ]);

    feature.appendChild(posterWrap);
    feature.appendChild(info);
    spotlightCard.appendChild(feature);
}

function renderFormatPicks(listEl, items, emptyLabel) {
    if (!listEl) return;
    listEl.textContent = '';

    const sorted = [...items]
        .sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0))
        .slice(0, 3);

    if (sorted.length === 0) {
        listEl.appendChild(createEl('li', { className: 'format-picks-empty', textContent: emptyLabel }));
        return;
    }

    sorted.forEach((media) => {
        const btn = createEl(
            'button',
            {
                type: 'button',
                className: 'format-pick-btn',
                onClick: (event) => openMediaDetail(media.id, event.currentTarget),
            },
            [
                createEl('span', { className: 'format-pick-title', textContent: media.title || 'Tanpa judul' }),
                createEl('span', { className: 'format-pick-rating' }, [
                    createStarIcon(),
                    document.createTextNode(formatRating(media.rating)),
                ]),
            ]
        );
        listEl.appendChild(createEl('li', {}, [btn]));
    });
}

function renderRankedShowcase(items) {
    if (!rankedGrid) return;
    rankedGrid.textContent = '';

    const topThree = [...items]
        .sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0))
        .slice(0, 3);

    if (topThree.length === 0) {
        if (rankedSection) rankedSection.hidden = true;
        return;
    }
    if (rankedSection) rankedSection.hidden = false;

    topThree.forEach((media, idx) => {
        const thumbWrap = createEl('div', { className: 'ranked-thumb' });
        if (media.cover_url) {
            const img = createEl('img', {
                src: media.cover_url,
                alt: `Cover ${media.title}`,
                width: '72',
                height: '96',
                loading: 'lazy',
            });
            img.addEventListener('error', () => {
                thumbWrap.textContent = '';
                thumbWrap.appendChild(buildEditorialPoster(media, { compact: true }));
            });
            thumbWrap.appendChild(img);
        } else {
            thumbWrap.appendChild(buildEditorialPoster(media, { compact: true }));
        }

        const metaParts = [media.genre || ''];
        if (media.release_year) metaParts.push(String(media.release_year));
        const metaText = metaParts.filter(Boolean).join(' / ') || 'Detail tersedia';

        const card = createEl(
            'button',
            {
                type: 'button',
                className: 'ranked-card',
                onClick: (event) => openMediaDetail(media.id, event.currentTarget),
            },
            [
                createEl('span', { className: 'ranked-num', 'aria-hidden': 'true', textContent: String(idx + 1) }),
                thumbWrap,
                createEl('div', { className: 'ranked-info' }, [
                    createEl('div', { className: 'ranked-badges' }, [
                        createEl('span', { className: getTypeBadgeClass(media.type), textContent: media.type || 'Media' }),
                        createRatingBadge(media.rating),
                    ]),
                    createEl('span', { className: 'ranked-title', textContent: media.title || 'Tanpa judul' }),
                    createEl('span', { className: 'ranked-meta', textContent: metaText }),
                ]),
            ]
        );
        rankedGrid.appendChild(card);
    });
}

function renderStatsAndFormats(items, totalFallback) {
    const animeList = items.filter((m) => m.type === 'Anime');
    const mangaList = items.filter((m) => m.type === 'Manga');
    const dramaList = items.filter((m) => m.type === 'Drama');

    const total = typeof totalFallback === 'number' ? totalFallback : items.length;
    if (statTotalEl) statTotalEl.textContent = String(total);
    if (statAnimeEl) statAnimeEl.textContent = String(animeList.length);
    if (statMangaEl) statMangaEl.textContent = String(mangaList.length);
    if (statDramaEl) statDramaEl.textContent = String(dramaList.length);

    if (formatCountAnime) formatCountAnime.textContent = String(animeList.length);
    if (formatCountManga) formatCountManga.textContent = String(mangaList.length);
    if (formatCountDrama) formatCountDrama.textContent = String(dramaList.length);

    renderFormatPicks(formatListAnime, animeList, 'Belum ada judul Anime.');
    renderFormatPicks(formatListManga, mangaList, 'Belum ada judul Manga.');
    renderFormatPicks(formatListDrama, dramaList, 'Belum ada judul Drama.');
    renderRankedShowcase(items);

    const overallTop = [...items].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0))[0] || null;
    renderSpotlight(overallTop);
}

async function loadOverviewData() {
    try {
        const result = await apiFetch('/media?page=1&per_page=100', {
            method: 'GET',
            skipAuthRedirect: true,
        });
        const items = Array.isArray(result?.data) ? result.data : [];
        const total = result?.meta?.total;
        state.overviewItems = items;
        renderStatsAndFormats(items, total);
    } catch {
        if (spotlightCard) {
            spotlightCard.textContent = '';
            spotlightCard.appendChild(
                createEl('div', { className: 'spotlight-loading' }, [
                    createEl('p', { className: 'state-title', textContent: 'Sorotan belum dapat dimuat' }),
                    createEl('p', {
                        className: 'state-desc',
                        textContent: 'Pastikan server API Laravel sedang berjalan.',
                    }),
                ])
            );
        }
        if (rankedGrid) {
            rankedGrid.textContent = '';
            rankedGrid.appendChild(
                createEl('p', {
                    className: 'state-desc',
                    textContent: 'Pilihan rating tertinggi belum dapat dimuat dari API.',
                })
            );
        }
        [formatListAnime, formatListManga, formatListDrama].forEach((el) => {
            if (!el) return;
            el.textContent = '';
            el.appendChild(createEl('li', { className: 'format-picks-empty', textContent: 'Gagal memuat dari API.' }));
        });
    }
}

function getSortedItems(items) {
    const list = [...items];
    if (state.sort === 'rating-desc') {
        list.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
    } else if (state.sort === 'title-asc') {
        list.sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
    } else if (state.sort === 'year-desc') {
        list.sort((a, b) => (Number(b.release_year) || 0) - (Number(a.release_year) || 0));
    }
    return list;
}

function renderMediaCard(media, index) {
    const metaPieces = [media.genre || ''].filter(Boolean);
    if (media.release_year) metaPieces.push(String(media.release_year));
    const unitText = getUnitInfoText(media);
    if (unitText && !unitText.startsWith('Tahun')) metaPieces.push(unitText);
    const submetaText = metaPieces.length > 0 ? metaPieces.join(' / ') : 'Detail tersedia';

    const coverTrigger = createEl(
        'button',
        {
            type: 'button',
            className: 'media-cover-btn',
            'aria-label': `Lihat detail ${media.title || 'media'}`,
            onClick: (event) => openMediaDetail(media.id, event.currentTarget),
        },
        [buildCoverElement(media, { isFirstCard: index === 0 })]
    );

    const titleBtn = createEl('button', {
        type: 'button',
        className: 'media-title-btn',
        textContent: media.title || 'Tanpa judul',
        onClick: (event) => openMediaDetail(media.id, event.currentTarget),
    });

    const detailBtn = createEl('button', {
        type: 'button',
        className: 'btn-card-link',
        textContent: 'Detail',
        onClick: (event) => openMediaDetail(media.id, event.currentTarget),
    });

    const actionChildren = [detailBtn];
    if (hasUserSession) {
        actionChildren.push(createBookmarkButton(media));
    }

    return createEl('article', { className: 'media-card' }, [
        coverTrigger,
        createEl('div', { className: 'media-body' }, [
            createEl('h3', { className: 'media-title' }, [titleBtn]),
            createEl('p', { className: 'media-submeta', textContent: submetaText }),
            createEl('div', { className: 'media-actions-row' }, actionChildren),
        ]),
    ]);
}

function renderGridFromState() {
    const sorted = getSortedItems(state.currentItems);
    gridEl.textContent = '';

    sorted.forEach((media, index) => {
        gridEl.appendChild(renderMediaCard(media, index));
    });

    triggerEnterAnimation(gridEl);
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
                if (catalogSection) {
                    catalogSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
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
                if (catalogSection) {
                    catalogSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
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
    updateCollectionCounters();
    syncBookmarkButtons();
    return list;
}

async function loadCatalog() {
    hideBanner(homeBanner);
    updateActiveFiltersBar();
    setViewState('loading');
    catalogCount.textContent = 'Memuat katalog...';

    try {
        if (state.type === '__collection__') {
            const list = await fetchUserCollection();
            const keyword = state.search.toLowerCase();
            const filtered = keyword
                ? list.filter((item) => String(item.title || '').toLowerCase().includes(keyword))
                : list;

            state.currentItems = filtered;
            state.currentMeta = null;
            catalogCount.textContent = `${filtered.length} media di koleksi`;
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

            renderGridFromState();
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

        state.currentItems = items;
        state.currentMeta = meta;
        catalogCount.textContent = `${total} media tersedia`;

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

        renderGridFromState();
        renderPagination(meta);
        setViewState('ready');
    } catch (error) {
        catalogCount.textContent = 'Gagal memuat data';
        errorMessageEl.textContent = error.message;
        setViewState('error');
    }
}

function jumpToType(typeValue) {
    state.type = typeValue;
    state.page = 1;
    updateActiveTab();
    loadCatalog();
    if (catalogSection) {
        catalogSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

function updateDetailCollectionButton(mediaId) {
    if (!detailCollectionBtn) {
        return;
    }

    if (!isAuthenticated() || !getUserId()) {
        detailCollectionBtn.hidden = true;
        if (detailLoginHint) detailLoginHint.hidden = false;
        return;
    }

    if (detailLoginHint) detailLoginHint.hidden = true;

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
    if (detailLoginHint) detailLoginHint.hidden = true;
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

        const typeKey = getTypeKey(media.type);
        const hero = createEl('div', { className: `detail-hero detail-hero-${typeKey}` });

        if (media.cover_url) {
            const bgImg = createEl('img', {
                src: media.cover_url,
                alt: '',
                'aria-hidden': 'true',
                className: 'detail-hero-backdrop',
                width: '600',
                height: '320',
            });
            bgImg.addEventListener('error', () => bgImg.remove());
            hero.appendChild(bgImg);
        }
        hero.appendChild(createEl('div', { className: 'detail-hero-scrim', 'aria-hidden': 'true' }));

        const posterWrap = createEl('div', { className: 'detail-hero-poster' });
        if (media.cover_url) {
            const img = createEl('img', {
                src: media.cover_url,
                alt: `Cover ${media.title}`,
                width: '164',
                height: '219',
            });
            img.addEventListener('error', () => {
                posterWrap.textContent = '';
                posterWrap.appendChild(buildEditorialPoster(media, { compact: true }));
            });
            posterWrap.appendChild(img);
        } else {
            posterWrap.appendChild(buildEditorialPoster(media, { compact: true }));
        }

        const quickParts = [
            media.genre,
            media.release_year ? String(media.release_year) : '',
            getCreatorInfoText(media) !== media.genre ? getCreatorInfoText(media) : '',
        ].filter(Boolean);

        const heroInfo = createEl('div', { className: 'detail-hero-info' }, [
            createEl('div', { className: 'detail-hero-badges' }, [
                createEl('span', { className: getTypeBadgeClass(media.type), textContent: media.type || 'Media' }),
            ]),
            createEl('h3', { className: 'detail-hero-title', textContent: media.title || 'Detail Media' }),
            createEl('div', { className: 'detail-rating-callout' }, [
                createStarIcon(),
                document.createTextNode(formatRating(media.rating)),
                createEl('span', { className: 'detail-rating-max', textContent: '/ 10' }),
            ]),
            createEl('p', { className: 'detail-quick-facts', textContent: quickParts.join(' / ') }),
        ]);

        hero.appendChild(createEl('div', { className: 'detail-hero-inner' }, [posterWrap, heroInfo]));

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

        detailContent.textContent = '';
        detailContent.appendChild(hero);
        detailContent.appendChild(createEl('p', { className: 'detail-section-label', textContent: 'Sinopsis' }));
        detailContent.appendChild(
            createEl('p', {
                className: 'detail-synopsis',
                textContent: media.description || 'Belum ada deskripsi untuk media ini.',
            })
        );
        detailContent.appendChild(createEl('p', { className: 'detail-section-label', textContent: 'Informasi Media' }));
        detailContent.appendChild(createEl('dl', { className: 'detail-dl' }, dlItems));

        if (media.cover_url) {
            detailContent.appendChild(
                createEl('a', {
                    href: media.cover_url,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                    className: 'text-link',
                    textContent: 'Buka gambar cover asli',
                })
            );
        }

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
                const msg = 'Media berhasil dihapus dari koleksi Anda.';
                showBanner(detailBanner, msg, 'success');
                showToast(`"${media.title}" dihapus dari Koleksi Saya.`, 'success');
            } else {
                await apiFetch(endpoint, { method: 'POST' });
                state.collectionIds.add(Number(media.id));
                const msg = 'Media berhasil disimpan ke koleksi Anda.';
                showBanner(detailBanner, msg, 'success');
                showToast(`"${media.title}" disimpan ke Koleksi Saya.`, 'success');
            }

            updateCollectionCounters({ pulse: true });
            syncBookmarkButtons();
            document.querySelectorAll(`[data-bookmark-id="${Number(media.id)}"]`).forEach((btn) => {
                pulseElement(btn);
            });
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
                updateCollectionCounters();
                syncBookmarkButtons();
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

// Shortcut tombol Koleksi di header (desktop & mobile)
const openCollectionView = () => {
    if (mobileDrawer && mobileDrawer.classList.contains('is-open')) {
        mobileDrawer.classList.remove('is-open');
        if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
    }
    jumpToType('__collection__');
};

if (navWatchlistBtn && hasUserSession) {
    navWatchlistBtn.addEventListener('click', openCollectionView);
}
if (mobileWatchlistBtn && hasUserSession) {
    mobileWatchlistBtn.addEventListener('click', openCollectionView);
}

// Shortcut pencarian "/" di keyboard & tombol navbar
if (navSearchShortcut) {
    navSearchShortcut.addEventListener('click', (event) => {
        event.preventDefault();
        focusSearchInput();
    });
}

if (mobileSearchBtn) {
    mobileSearchBtn.addEventListener('click', () => {
        if (mobileDrawer && mobileDrawer.classList.contains('is-open')) {
            mobileDrawer.classList.remove('is-open');
            if (menuToggle) {
                menuToggle.setAttribute('aria-expanded', 'false');
                menuToggle.setAttribute('aria-label', 'Buka menu navigasi');
                const label = menuToggle.querySelector('.menu-toggle-label');
                if (label) label.textContent = 'Menu';
            }
        }
        focusSearchInput();
    });
}

document.addEventListener('keydown', (event) => {
    if (event.key !== '/') return;
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (detailModal && !detailModal.hidden) return;
    event.preventDefault();
    focusSearchInput();
});

// Format Hiburan jump buttons
document.querySelectorAll('[data-jump-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
        jumpToType(btn.dataset.jumpType || '');
    });
});

// Event pencarian, filter, dan sort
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

if (sortSelect) {
    sortSelect.addEventListener('change', () => {
        state.sort = sortSelect.value;
        if (state.currentItems.length > 0) {
            renderGridFromState();
        }
    });
}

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

retryBtn.addEventListener('click', () => {
    loadOverviewData();
    loadCatalog();
});

const resetAllFilters = () => {
    searchInput.value = '';
    state.search = '';
    state.type = '';
    state.page = 1;
    updateSearchClearVisibility();
    updateActiveTab();
    loadCatalog();
};

resetBtn.addEventListener('click', resetAllFilters);
if (activeFiltersClearBtn) {
    activeFiltersClearBtn.addEventListener('click', resetAllFilters);
}

// Buka tab Koleksi langsung jika datang dari tautan #koleksi
if (window.location.hash === '#koleksi' && hasUserSession) {
    state.type = '__collection__';
    updateActiveTab();
    if (catalogSection) {
        catalogSection.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
}

// Modal Permintaan Bantuan (Salin Laporan & Mailto nyata, tanpa backend baru)
const helpModal = document.getElementById('help-modal');
const openHelpModalBtn = document.getElementById('open-help-modal-btn');
const footerHelpBtn = document.getElementById('footer-help-btn');
const helpForm = document.getElementById('help-form');
const helpBanner = document.getElementById('help-banner');
const helpTopicEl = document.getElementById('help-topic');
const helpPageEl = document.getElementById('help-page');
const helpMessageEl = document.getElementById('help-message');
const helpMessageError = document.getElementById('help-message-error');
const helpMailtoLink = document.getElementById('help-mailto-link');

if (helpModal) {
    bindModalDismiss(helpModal);

    const buildHelpReportText = () => {
        const activeRole = isAuthenticated() ? getUserRole() || 'user' : 'guest';
        const topic = helpTopicEl ? helpTopicEl.value : 'Lainnya';
        const page = helpPageEl ? helpPageEl.value : 'Beranda & Katalog';
        const detail = helpMessageEl ? helpMessageEl.value.trim() : '';
        return [
            `Laporan Bantuan FlipPlay`,
            `Topik: ${topic}`,
            `Halaman: ${page}`,
            `Role aktif: ${activeRole}`,
            ``,
            `Detail kendala:`,
            detail || '(Silakan isi detail kendala)',
        ].join('\n');
    };

    const syncMailtoHref = () => {
        if (!helpMailtoLink) return;
        const topic = helpTopicEl ? helpTopicEl.value : 'Lainnya';
        const subject = encodeURIComponent(`[FlipPlay Bantuan] ${topic}`);
        const body = encodeURIComponent(buildHelpReportText());
        helpMailtoLink.href = `mailto:bantuan@flipplay.id?subject=${subject}&body=${body}`;
    };

    const openHelp = (trigger) => {
        hideBanner(helpBanner);
        if (helpMessageError) {
            helpMessageError.textContent = '';
            helpMessageError.hidden = true;
        }
        if (helpMessageEl) {
            helpMessageEl.removeAttribute('aria-invalid');
        }
        syncMailtoHref();
        openModal(helpModal, trigger);
    };

    if (openHelpModalBtn) {
        openHelpModalBtn.addEventListener('click', (e) => openHelp(e.currentTarget));
    }
    if (footerHelpBtn) {
        footerHelpBtn.addEventListener('click', (e) => openHelp(e.currentTarget));
    }
    [helpTopicEl, helpPageEl, helpMessageEl].forEach((el) => {
        if (!el) return;
        el.addEventListener('input', () => {
            syncMailtoHref();
            if (el === helpMessageEl && helpMessageError && !helpMessageError.hidden) {
                helpMessageError.textContent = '';
                helpMessageError.hidden = true;
                helpMessageEl.removeAttribute('aria-invalid');
            }
        });
        el.addEventListener('change', syncMailtoHref);
    });

    if (helpForm) {
        helpForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            hideBanner(helpBanner);
            const detail = helpMessageEl ? helpMessageEl.value.trim() : '';
            if (!detail) {
                if (helpMessageError) {
                    helpMessageError.textContent = 'Tuliskan detail kendala terlebih dahulu.';
                    helpMessageError.hidden = false;
                }
                if (helpMessageEl) {
                    helpMessageEl.setAttribute('aria-invalid', 'true');
                    helpMessageEl.focus();
                }
                return;
            }

            syncMailtoHref();
            const reportText = buildHelpReportText();
            let copied = false;
            try {
                if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                    await navigator.clipboard.writeText(reportText);
                    copied = true;
                }
            } catch {
                copied = false;
            }

            if (!copied) {
                const ta = document.createElement('textarea');
                ta.value = reportText;
                ta.setAttribute('readonly', '');
                ta.className = 'sr-only';
                document.body.appendChild(ta);
                ta.select();
                try {
                    copied = document.execCommand('copy');
                } catch {
                    copied = false;
                }
                ta.remove();
            }

            if (copied) {
                showBanner(helpBanner, 'Laporan bantuan disalin ke clipboard. Anda juga bisa mengirimnya lewat tombol Buka di Email.', 'success');
                showToast('Laporan bantuan berhasil disalin.', 'success');
            } else {
                showBanner(helpBanner, 'Clipboard tidak tersedia di browser ini. Gunakan tombol Buka di Email untuk mengirim laporan.', 'warning');
            }
        });
    }
}

// Muat ringkasan jumlah & spotlight, katalog awal, serta jumlah koleksi user jika login.
loadOverviewData();
loadCatalog();
if (hasUserSession) {
    fetchUserCollection().catch(() => {
        // Error 401 akan ditangani apiFetch secara terpusat.
    });
}
