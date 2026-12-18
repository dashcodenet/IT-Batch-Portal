/**
 * News.js - صفحة الأخبار (SPA + Cache + عدم إعادة تحميل الصور عند تبديل اللغة)
 */
(function() {
    let cachedNewsData = null;

    async function initNewsPage() {
        const grid = document.getElementById('news-grid');
        if (!grid) return;

        if (window.ErrorHandler) ErrorHandler.init();
        if (window.I18n && !I18n.isLoaded) await I18n.init();
        if (window.LangSwitcher) LangSwitcher.init();

        await loadNews();
    }

    async function loadNews() {
        const grid = document.getElementById('news-grid');
        if (!grid) return;

        grid.innerHTML = `<div class="skeleton" style="height:260px;"></div><div class="skeleton" style="height:260px;"></div>`;
        const newsData = await Api.getNews();
        cachedNewsData = newsData || [];
        renderNewsGrid(cachedNewsData);
    }

    function renderNewsGrid(newsData) {
        const grid = document.getElementById('news-grid');
        if (!grid) return;

        if (!newsData || newsData.length === 0) {
            grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--color-text-muted);">
                <i data-lucide="newspaper" style="width:48px;height:48px;margin-bottom:16px;"></i>
                <p>${I18n.currentLang === 'ar' ? 'لا توجد أخبار حالياً' : 'No news available'}</p>
            </div>`;
            if (window.lucide) lucide.createIcons();
            return;
        }

        grid.innerHTML = '';
        newsData.forEach((news, idx) => {
            const isPinned = news.pinned ? `<span class="badge badge-gold"><i data-lucide="pin" style="width:12px;height:12px;"></i> ${I18n.t('common.pinned')}</span>` : '';
            const isAr = I18n.currentLang === 'ar';
            const title = isAr ? (news.titleAr || news.titleEn) : (news.titleEn || news.titleAr);
            const body = isAr ? (news.bodyAr || news.bodyEn) : (news.bodyEn || news.bodyAr);

            const card = document.createElement('div');
            card.className = 'card card-hover news-card fade-up';
            card.dataset.newsIndex = String(idx);

            const hasMedia = news.imageUrl || (news.previewUrl && news.fileType !== 'text');
            let mediaHtml = '';
            if (news.imageUrl) {
                mediaHtml = `
                    <div class="news-image-wrapper" style="position:relative;cursor:pointer;overflow:hidden;border-radius:var(--radius-md);margin-bottom:var(--space-4);height:210px;background:rgba(15,23,42,0.85);">
                        <img src="${news.imageUrl}" alt="" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:blur(16px);opacity:0.4;transform:scale(1.15);">
                        <img src="${news.imageUrl}" alt="" class="news-image" style="position:relative;z-index:1;width:100%;height:100%;object-fit:contain;transition:transform 0.3s;" onerror="this.closest('.news-image-wrapper').style.display='none'">
                    </div>
                `;
            } else if (hasMedia) {
                mediaHtml = `
                    <div style="margin-bottom:var(--space-3);">
                        <button type="button" class="btn btn-secondary news-attach-btn" style="width:100%;">
                            <i data-lucide="paperclip"></i> <span>${isAr ? 'معاينة المرفق' : 'Preview Attachment'}</span>
                        </button>
                    </div>
                `;
            }

            card.innerHTML = `
                ${mediaHtml}
                <div class="news-meta" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                    <div>${isPinned}</div>
                    <span><i data-lucide="calendar" style="width:14px;height:14px;vertical-align:middle;margin-inline-end:4px;"></i> ${news.date || ''}</span>
                </div>
                <h3 class="news-title">${title || ''}</h3>
                ${body ? `<p class="news-body">${body}</p>` : ''}
            `;

            const imgWrapper = card.querySelector('.news-image-wrapper');
            if (imgWrapper && news.imageUrl) {
                imgWrapper.addEventListener('click', () => {
                    const t = I18n.currentLang === 'ar' ? news.titleAr : news.titleEn;
                    PreviewManager.open(news.previewUrl || news.imageUrl, news.downloadUrl || news.imageUrl, t, 'photo', news.name || 'image.jpg');
                });
            }
            const attachBtn = card.querySelector('.news-attach-btn');
            if (attachBtn && news.previewUrl) {
                attachBtn.addEventListener('click', () => {
                    const t = I18n.currentLang === 'ar' ? news.titleAr : news.titleEn;
                    PreviewManager.open(news.previewUrl, news.downloadUrl, t, news.fileType, news.name);
                });
            }

            grid.appendChild(card);
        });

        if (window.lucide) lucide.createIcons();
    }

    function updateNewsLocale() {
        const grid = document.getElementById('news-grid');
        if (!grid || !cachedNewsData) return;

        const isAr = I18n.currentLang === 'ar';
        const cards = grid.querySelectorAll('.news-card[data-news-index]');
        if (cards.length === 0) {
            renderNewsGrid(cachedNewsData);
            return;
        }
        cards.forEach(card => {
            const news = cachedNewsData[Number(card.dataset.newsIndex)];
            if (!news) return;
            const tEl = card.querySelector('.news-title');
            const bEl = card.querySelector('.news-body');
            if (tEl) tEl.textContent = isAr ? (news.titleAr || news.titleEn) : (news.titleEn || news.titleAr);
            if (bEl) bEl.textContent = isAr ? (news.bodyAr || news.bodyEn) : (news.bodyEn || news.bodyAr);
        });
    }

    document.addEventListener('DOMContentLoaded', initNewsPage);
    window.addEventListener('spaNavigate', initNewsPage);
    window.addEventListener('languageChanged', updateNewsLocale);
})();
