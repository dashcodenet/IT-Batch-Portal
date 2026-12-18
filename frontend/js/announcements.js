/**
 * Announcements.js - صفحة الإعلانات والتعاميم (SPA + Cache + Locale Switching)
 */
(function() {
    let cachedAnnouncementsData = null;

    async function initAnnouncementsPage() {
        const list = document.getElementById('announcements-grid');
        if (!list) return;

        if (window.ErrorHandler) ErrorHandler.init();
        if (window.I18n && !I18n.isLoaded) await I18n.init();
        if (window.LangSwitcher) LangSwitcher.init();

        await loadAnnouncements();
    }

    async function loadAnnouncements() {
        const list = document.getElementById('announcements-grid');
        if (!list) return;

        list.innerHTML = `<div class="skeleton" style="height:150px;"></div><div class="skeleton" style="height:150px;"></div>`;
        const data = await Api.getAnnouncements();
        cachedAnnouncementsData = data || [];
        renderAnnouncements(cachedAnnouncementsData);
    }

    function renderAnnouncements(data) {
        const list = document.getElementById('announcements-grid');
        if (!list) return;

        if (!data || data.length === 0) {
            list.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--color-text-muted);">
                <i data-lucide="megaphone" style="width:48px;height:48px;margin-bottom:16px;"></i>
                <p>${I18n.currentLang === 'ar' ? 'لا توجد إعلانات حالياً' : 'No announcements available'}</p>
            </div>`;
            if (window.lucide) lucide.createIcons();
            return;
        }

        list.innerHTML = '';
        const isAr = I18n.currentLang === 'ar';

        data.forEach(ann => {
            const isPinned = ann.pinned ? `<span class="badge badge-gold"><i data-lucide="pin" style="width:12px;height:12px;"></i> ${I18n.t('common.pinned')}</span>` : '';
            const card = document.createElement('div');
            card.className = 'card card-hover ann-card fade-up';
            card.style.borderInlineStart = ann.pinned ? '4px solid var(--color-gold)' : '4px solid var(--color-primary)';

            const title = isAr ? (ann.titleAr || ann.titleEn) : (ann.titleEn || ann.titleAr);
            const body = isAr ? (ann.bodyAr || ann.bodyEn) : (ann.bodyEn || ann.bodyAr);

            card.innerHTML = `
                <div class="news-meta" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                    <div>${isPinned}</div>
                    <span><i data-lucide="calendar" style="width:14px;height:14px;vertical-align:middle;margin-inline-end:4px;"></i> ${ann.date || ''}</span>
                </div>
                <h3 class="news-title" style="font-size:1.1rem;">${title || ''}</h3>
                ${body ? `<p class="news-body" style="-webkit-line-clamp: unset;">${body}</p>` : ''}
                ${ann.previewUrl ? `<div style="margin-top:12px;"><button type="button" class="btn btn-secondary ann-view-btn" style="height:36px;padding:0 12px;font-size:0.85rem;"><i data-lucide="paperclip"></i> ${I18n.t('common.preview')}</button></div>` : ''}
            `;

            const viewBtn = card.querySelector('.ann-view-btn');
            if (viewBtn && ann.previewUrl) {
                viewBtn.addEventListener('click', () => {
                    PreviewManager.open(ann.previewUrl, ann.downloadUrl, title, ann.fileType, ann.name);
                });
            }
            list.appendChild(card);
        });

        if (window.lucide) lucide.createIcons();
    }

    document.addEventListener('DOMContentLoaded', initAnnouncementsPage);
    window.addEventListener('spaNavigate', initAnnouncementsPage);
    window.addEventListener('languageChanged', () => {
        if (!document.getElementById('announcements-grid') || !cachedAnnouncementsData) return;
        renderAnnouncements(cachedAnnouncementsData);
    });
})();
