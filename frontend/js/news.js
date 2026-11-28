/**
 * News.js - Logic for News page (Universal & Mobile Friendly)
 */
let cachedNewsData = null;

document.addEventListener('DOMContentLoaded', async () => {
    ErrorHandler.init();
    await I18n.init();
    ThemeManager.init();
    LangSwitcher.init();

    loadNews();

    window.addEventListener('languageChanged', () => {
        if (cachedNewsData !== null) {
            updateNewsLocale();
        }
    });
});

function updateNewsLocale() {
    const grid = document.getElementById('news-grid');
    if (!grid || !cachedNewsData) return;

    if (cachedNewsData.length === 0) {
        const emptyText = grid.querySelector('p');
        if (emptyText) emptyText.textContent = I18n.currentLang === 'ar' ? 'لا توجد أخبار حالياً' : 'No news available';
        return;
    }

    const isAr = I18n.currentLang === 'ar';
    grid.querySelectorAll('.news-card[data-news-index]').forEach(card => {
        const item = cachedNewsData[Number(card.dataset.newsIndex)];
        if (!item) return;

        const titleText = isAr ? item.titleAr : item.titleEn;
        const bodyText = isAr ? item.bodyAr : item.bodyEn;
        const titleEl = card.querySelector('.news-title');
        const bodyEl = card.querySelector('.news-body');
        const imgEl = card.querySelector('.news-image');
        const pinnedTextEl = card.querySelector('.badge-pinned-text');

        if (titleEl) titleEl.textContent = titleText;
        if (bodyEl) bodyEl.textContent = bodyText;
        if (imgEl) imgEl.alt = titleText || '';
        if (pinnedTextEl) pinnedTextEl.textContent = I18n.t('common.pinned');
    });
}

async function loadNews() {
    const grid = document.getElementById('news-grid');
    grid.innerHTML = `<div class="skeleton" style="height:300px;"></div><div class="skeleton" style="height:300px;"></div>`;

    const newsData = await Api.getNews();
    cachedNewsData = Array.isArray(newsData) ? newsData : [];

    if (!newsData || newsData.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--color-text-muted);">
            <i data-lucide="newspaper" style="width:48px;height:48px;margin-bottom:16px;"></i>
            <p>${I18n.currentLang === 'ar' ? 'لا توجد أخبار حالياً' : 'No news available'}</p>
        </div>`;
        if (window.lucide) lucide.createIcons();
        return;
    }

    grid.innerHTML = '';

    newsData.forEach((news, index) => {
        const isPinned = news.pinned ? `<span class="badge badge-gold"><i data-lucide="pin" style="width:12px;height:12px;"></i> <span class="badge-pinned-text">${I18n.t('common.pinned')}</span></span>` : '';
        
        const card = document.createElement('div');
        card.className = 'card card-hover news-card';
        card.dataset.newsIndex = String(index);
        
        const titleText = I18n.currentLang === 'ar' ? news.titleAr : news.titleEn;
        const safeAlt = String(titleText || '').replace(/"/g, '&quot;');
        const imageHtml = news.imageUrl ? `
            <div class="news-image-wrapper">
                <img src="${news.imageUrl}" alt="" aria-hidden="true" class="news-image-bg" onerror="this.style.display='none'">
                <img src="${news.imageUrl}" alt="${safeAlt}" class="news-image" onerror="this.closest('.news-image-wrapper').style.display='none'">
            </div>
        ` : '';

        card.innerHTML = `
            ${imageHtml}
            <div class="news-meta">
                ${isPinned}
                <span><i data-lucide="calendar" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"></i> ${news.date || ''}</span>
            </div>
            <h3 class="news-title">${titleText}</h3>
            <p class="news-body">${I18n.currentLang === 'ar' ? news.bodyAr : news.bodyEn}</p>
        `;

        // ⭐️ إضافة حدث النقر على الصورة لفتح المعاينة برمجياً (يعمل على كل الأجهزة)
        const imgWrapper = card.querySelector('.news-image-wrapper');
        if (imgWrapper && news.imageUrl) {
            imgWrapper.addEventListener('click', () => {
                const currentTitle = I18n.currentLang === 'ar' ? news.titleAr : news.titleEn;
                PreviewManager.open(news.imageUrl, news.imageUrl, currentTitle, 'photo', 'image.jpg');
            });
        }

        grid.appendChild(card);
    });

    if (window.lucide) lucide.createIcons();
}