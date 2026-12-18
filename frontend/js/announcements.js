/**
 * Announcements.js - لوحة التعاميم الرسمية والقرارات الأكاديمية (منفصلة منطقياً وشكلياً عن الأخبار)
 */
(function() {
    let cachedAnnouncementsData = [];
    let activeFilter = 'all';
    let searchQuery = '';

    function esc(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function bindControls() {
        const pills = document.getElementById('circ-filter-pills');
        const search = document.getElementById('circ-search-input');

        if (pills && pills.dataset.bound !== '1') {
            pills.dataset.bound = '1';
            pills.addEventListener('click', (e) => {
                const btn = e.target.closest('.filter-pill');
                if (!btn) return;
                activeFilter = btn.getAttribute('data-filter') || 'all';
                pills.querySelectorAll('.filter-pill').forEach(p => p.classList.toggle('active', p === btn));
                renderAnnouncements();
            });
        }
        if (search && search.dataset.bound !== '1') {
            search.dataset.bound = '1';
            search.addEventListener('input', () => {
                searchQuery = search.value || '';
                renderAnnouncements();
            });
        }
    }

    async function initAnnouncementsPage() {
        const list = document.getElementById('announcements-grid');
        if (!list) return;

        if (window.ErrorHandler) ErrorHandler.init();
        if (window.I18n && !I18n.isLoaded) await I18n.init();
        if (window.LangSwitcher) LangSwitcher.init();

        bindControls();

        list.innerHTML = `<div class="skeleton" style="height:170px;"></div><div class="skeleton" style="height:170px;"></div>`;
        const data = await Api.getAnnouncements();
        cachedAnnouncementsData = Array.isArray(data) ? data : [];
        renderAnnouncements();
    }

    function renderAnnouncements() {
        const list = document.getElementById('announcements-grid');
        if (!list) return;
        const isAr = !window.I18n || I18n.currentLang === 'ar';
        const q = searchQuery.trim().toLowerCase();

        let items = cachedAnnouncementsData.slice();
        if (activeFilter === 'pinned') items = items.filter(a => a.pinned);
        else if (activeFilter === 'attached') items = items.filter(a => !!a.previewUrl);

        if (q) {
            items = items.filter(a =>
                (a.titleAr || '').toLowerCase().includes(q) ||
                (a.titleEn || '').toLowerCase().includes(q) ||
                (a.bodyAr || '').toLowerCase().includes(q) ||
                (a.bodyEn || '').toLowerCase().includes(q)
            );
        }

        if (items.length === 0) {
            list.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:48px 20px;color:var(--color-text-muted);">
                <i data-lucide="megaphone" style="width:48px;height:48px;margin-bottom:14px;"></i>
                <p>${isAr ? 'لا توجد تعاميم رسمية مطابقة حالياً' : 'No official circulars found'}</p>
            </div>`;
            if (window.lucide) lucide.createIcons();
            return;
        }

        list.innerHTML = '';
        items.forEach(ann => {
            const card = document.createElement('article');
            card.className = `card card-hover circular-card fade-up ${ann.pinned ? 'is-pinned' : ''}`;

            const title = isAr ? (ann.titleAr || ann.titleEn) : (ann.titleEn || ann.titleAr);
            const body = isAr ? (ann.bodyAr || ann.bodyEn) : (ann.bodyEn || ann.bodyAr);
            const pinnedBadge = ann.pinned
                ? `<span class="badge badge-gold"><i data-lucide="pin" style="width:12px;height:12px;"></i> ${I18n.t('common.pinned')}</span>`
                : `<span class="circular-official-tag"><i data-lucide="shield-check" style="width:13px;height:13px;"></i> ${isAr ? 'تعميم رسمي' : 'Official Notice'}</span>`;

            card.innerHTML = `
                <div class="news-meta">
                    <div>${pinnedBadge}</div>
                    <span><i data-lucide="calendar" style="width:14px;height:14px;vertical-align:middle;"></i> ${esc(ann.date || '')}</span>
                </div>
                <h3 style="font-size:1.12rem;margin:0;line-height:1.45;">${esc(title || '')}</h3>
                ${body ? `<p style="color:var(--color-text-muted);font-size:0.93rem;line-height:1.75;white-space:pre-wrap;margin:0;">${esc(body)}</p>` : ''}
                ${ann.imageUrl ? `<img src="${esc(ann.imageUrl)}" alt="${esc(title)}" style="width:100%;max-height:200px;object-fit:contain;border-radius:var(--radius-sm);background:rgba(2,6,23,0.65);cursor:pointer;" class="circ-thumb">` : ''}
                <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:auto;padding-top:10px;border-top:1px solid var(--color-border);">
                    <div style="display:flex;gap:8px;">
                        ${ann.previewUrl ? `<button type="button" class="btn btn-secondary btn-sm ann-view-btn"><i data-lucide="eye"></i> ${I18n.t('common.preview')}</button>` : ''}
                        ${ann.downloadUrl && ann.storageType !== 'external' ? `<a href="${esc(ann.downloadUrl)}" class="btn btn-primary btn-sm"><i data-lucide="download"></i> ${I18n.t('common.download')}</a>` : ''}
                    </div>
                </div>
            `;

            const viewBtn = card.querySelector('.ann-view-btn');
            if (viewBtn && ann.previewUrl) {
                viewBtn.addEventListener('click', () => {
                    PreviewManager.open(ann.previewUrl, ann.downloadUrl, title, ann.fileType, ann.name);
                });
            }
            const thumb = card.querySelector('.circ-thumb');
            if (thumb && ann.imageUrl) {
                thumb.addEventListener('click', () => {
                    PreviewManager.open(ann.previewUrl || ann.imageUrl, ann.downloadUrl || ann.imageUrl, title, 'photo', ann.name);
                });
            }
            list.appendChild(card);
        });

        if (window.lucide) lucide.createIcons();
    }

    document.addEventListener('DOMContentLoaded', initAnnouncementsPage);
    window.addEventListener('spaNavigate', initAnnouncementsPage);
    window.addEventListener('languageChanged', () => {
        if (!document.getElementById('announcements-grid')) return;
        renderAnnouncements();
    });
})();
