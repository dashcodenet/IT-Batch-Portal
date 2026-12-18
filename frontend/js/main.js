/**
 * Main.js - الصفحة الرئيسية الذكية (SPA + لوحة الطالب اليومية + السنوات الأربع + السلايدر + أحدث الأخبار)
 */
(function() {
    let cachedYearsData = null;
    let cachedImagesData = null;
    let cachedNewsList = null;
    let heroTimer = null;

    function esc(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function getMyYear() {
        const y = localStorage.getItem('itp_my_year') || 'year-1';
        return /^year-[1-4]$/.test(y) ? y : 'year-1';
    }

    function getMyTerm() {
        const t = localStorage.getItem('itp_my_term') || 'term-1';
        return /^term-[1-2]$/.test(t) ? t : 'term-1';
    }

    async function initHomePage() {
        const newsSliderContainer = document.getElementById('news-slider-container');
        const yearsGrid = document.getElementById('years-grid');
        if (!newsSliderContainer && !yearsGrid) return;

        if (window.ErrorHandler) ErrorHandler.init();
        if (window.I18n && !I18n.isLoaded) await I18n.init();
        if (window.LangSwitcher) LangSwitcher.init();

        initHeroTextRotator();
        bindSmartDashboard();
        renderRecentFilesWidget();
        loadTodayScheduleWidget();
        loadYears();
        loadImages();
        loadLatestNews();
    }

    function bindSmartDashboard() {
        const yearWrap = document.getElementById('home-year-pills');
        const termWrap = document.getElementById('home-term-pills');
        const myYear = getMyYear();
        const myTerm = getMyTerm();

        if (yearWrap) {
            yearWrap.querySelectorAll('.smart-pill').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.year === myYear);
            });
            if (yearWrap.dataset.bound !== '1') {
                yearWrap.dataset.bound = '1';
                yearWrap.addEventListener('click', (e) => {
                    const btn = e.target.closest('.smart-pill[data-year]');
                    if (!btn) return;
                    localStorage.setItem('itp_my_year', btn.dataset.year);
                    yearWrap.querySelectorAll('.smart-pill').forEach(b => b.classList.toggle('active', b === btn));
                    loadTodayScheduleWidget();
                });
            }
        }

        if (termWrap) {
            termWrap.querySelectorAll('.smart-pill').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.term === myTerm);
            });
            if (termWrap.dataset.bound !== '1') {
                termWrap.dataset.bound = '1';
                termWrap.addEventListener('click', (e) => {
                    const btn = e.target.closest('.smart-pill[data-term]');
                    if (!btn) return;
                    localStorage.setItem('itp_my_term', btn.dataset.term);
                    termWrap.querySelectorAll('.smart-pill').forEach(b => b.classList.toggle('active', b === btn));
                    loadTodayScheduleWidget();
                });
            }
        }
    }

    async function loadTodayScheduleWidget() {
        const box = document.getElementById('home-today-schedule');
        if (!box) return;
        const isAr = !window.I18n || I18n.currentLang === 'ar';
        const year = getMyYear();
        const term = getMyTerm();

        box.innerHTML = `<div class="smart-widget-head"><strong><i data-lucide="calendar-clock"></i> ${isAr ? 'محاضرات اليوم' : "Today's Classes"}</strong></div><div class="skeleton" style="height:68px;"></div>`;
        if (window.lucide) lucide.createIcons({ root: box });

        try {
            const data = await Api.getSchedule(year, term);
            const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
            const todayKey = dayKeys[new Date().getDay()];
            const todayObj = (data && Array.isArray(data.days)) ? data.days.find(d => String(d.id).toLowerCase() === todayKey) : null;
            const slots = (todayObj && Array.isArray(todayObj.slots)) ? todayObj.slots : [];

            const yearNum = year.replace('year-', '');
            const scheduleHref = `schedule.html?year=${encodeURIComponent(year)}`;

            if (slots.length === 0) {
                box.innerHTML = `
                    <div class="smart-widget-head">
                        <strong><i data-lucide="calendar-clock"></i> ${isAr ? `محاضرات اليوم (سنة ${yearNum})` : `Today's Classes (Year ${yearNum})`}</strong>
                        <a href="${scheduleHref}" class="smart-link">${isAr ? 'الجدول الكامل' : 'Full Schedule'}</a>
                    </div>
                    <div class="smart-empty-mini">
                        <i data-lucide="coffee"></i>
                        <span>${isAr ? 'لا توجد محاضرات مجدولة اليوم' : 'No classes scheduled today'}</span>
                    </div>
                `;
            } else {
                const itemsHtml = slots.slice(0, 3).map(s => `
                    <div class="today-slot-chip">
                        <span class="today-slot-time">${esc(s.time)}</span>
                        <span class="today-slot-subj">${esc(isAr ? s.subjectAr : (s.subjectEn || s.subjectAr))}</span>
                        ${s.room ? `<span class="today-slot-room">${esc(s.room)}</span>` : ''}
                    </div>
                `).join('');
                box.innerHTML = `
                    <div class="smart-widget-head">
                        <strong><i data-lucide="calendar-clock"></i> ${isAr ? `محاضرات اليوم (سنة ${yearNum})` : `Today's Classes (Year ${yearNum})`}</strong>
                        <a href="${scheduleHref}" class="smart-link">${isAr ? 'عرض الكل' : 'View All'}</a>
                    </div>
                    <div class="today-slots-list">${itemsHtml}</div>
                `;
            }
        } catch {
            box.innerHTML = `
                <div class="smart-widget-head">
                    <strong><i data-lucide="calendar-clock"></i> ${isAr ? 'الجدول الدراسي' : 'Study Schedule'}</strong>
                    <a href="schedule.html" class="smart-link">${isAr ? 'فتح الجدول' : 'Open'}</a>
                </div>
                <div class="smart-empty-mini"><span>${isAr ? 'افتح صفحة الجدول لعرض حصصك' : 'Open Schedule page to view classes'}</span></div>
            `;
        }
        if (window.lucide) lucide.createIcons({ root: box });
    }

    function renderRecentFilesWidget() {
        const box = document.getElementById('home-recent-files');
        if (!box) return;
        const isAr = !window.I18n || I18n.currentLang === 'ar';

        let recents = [];
        try { recents = JSON.parse(localStorage.getItem('itp_recent_files') || '[]'); } catch {}

        if (!Array.isArray(recents) || recents.length === 0) {
            const yr = getMyYear();
            box.innerHTML = `
                <div class="smart-widget-head">
                    <strong><i data-lucide="history"></i> ${isAr ? 'أكمل من حيث توقفت' : 'Continue Where You Left Off'}</strong>
                    <a href="materials.html?year=${encodeURIComponent(yr)}" class="smart-link">${isAr ? 'تصفح المواد' : 'Subjects'}</a>
                </div>
                <div class="smart-empty-mini">
                    <i data-lucide="book-open"></i>
                    <span>${isAr ? 'ستظهر هنا آخر 3 ملفات فتحتها للوصول السريع' : 'Your last 3 opened files will appear here for quick access'}</span>
                </div>
            `;
            if (window.lucide) lucide.createIcons({ root: box });
            return;
        }

        box.innerHTML = `
            <div class="smart-widget-head">
                <strong><i data-lucide="history"></i> ${isAr ? 'أكمل من حيث توقفت' : 'Continue Learning'}</strong>
                <a href="favorites.html" class="smart-link">${isAr ? 'المفضلة' : 'Favorites'}</a>
            </div>
            <div class="recent-files-list">
                ${recents.slice(0, 3).map((f, idx) => `
                    <button type="button" class="recent-file-row" data-recent-idx="${idx}">
                        <i data-lucide="file-text" style="width:16px;height:16px;color:var(--color-secondary);flex-shrink:0;"></i>
                        <span class="recent-file-name">${esc(isAr ? (f.displayAr || f.name) : (f.displayEn || f.name))}</span>
                        <span class="recent-file-subj">${esc(f.subject || '')}</span>
                    </button>
                `).join('')}
            </div>
        `;

        box.querySelectorAll('.recent-file-row').forEach(btn => {
            btn.addEventListener('click', () => {
                const item = recents[Number(btn.dataset.recentIdx)];
                if (!item) return;
                if (item.previewUrl && typeof PreviewManager !== 'undefined') {
                    PreviewManager.open(item.previewUrl, item.downloadUrl, item.name, item.fileType, item.name);
                } else if (item.year && item.term && item.subject) {
                    const target = `files.html?year=${encodeURIComponent(item.year)}&term=${encodeURIComponent(item.term)}&subject=${encodeURIComponent(item.subject)}`;
                    if (window.SpaRouter) SpaRouter.navigate(target);
                    else window.location.href = target;
                }
            });
        });

        if (window.lucide) lucide.createIcons({ root: box });
    }

    function initHeroTextRotator() {
        if (heroTimer) {
            clearInterval(heroTimer);
            heroTimer = null;
        }
        const heroTitle = document.querySelector('.hero h1');
        if (!heroTitle) return;

        const phrasesAr = [
            'بوابة تكنولوجيا المعلومات',
            'وجهتك الأكاديمية الشاملة',
            'الإصدار الثاني 2026',
            'كل ما تحتاجه في مكان واحد',
            'مستقبلك التقني يبدأ هنا'
        ];
        const phrasesEn = [
            'IT Batch Portal',
            'Your Academic Destination',
            'Second Edition 2026',
            'Everything You Need in One Place',
            'Your Tech Future Starts Here'
        ];

        let currentIndex = 0;
        const isArInit = !window.I18n || I18n.currentLang === 'ar';
        heroTitle.textContent = isArInit ? phrasesAr[0] : phrasesEn[0];

        heroTimer = setInterval(() => {
            const activeHero = document.querySelector('.hero h1');
            if (!activeHero) {
                clearInterval(heroTimer);
                heroTimer = null;
                return;
            }
            activeHero.classList.add('fade-out-text');
            setTimeout(() => {
                currentIndex = (currentIndex + 1) % phrasesAr.length;
                const isAr = !window.I18n || I18n.currentLang === 'ar';
                activeHero.textContent = isAr ? phrasesAr[currentIndex] : phrasesEn[currentIndex];
                activeHero.classList.remove('fade-out-text');
                activeHero.classList.add('fade-in-text');
                setTimeout(() => activeHero.classList.remove('fade-in-text'), 500);
            }, 450);
        }, 6000);
    }

    async function loadYears(useCacheOnly = false) {
        const yearsGrid = document.getElementById('years-grid');
        if (!yearsGrid) return;

        if (useCacheOnly && cachedYearsData) {
            Ui.renderYears('years-grid', cachedYearsData);
            return;
        }

        yearsGrid.innerHTML = `<div class="skeleton" style="height:160px;"></div><div class="skeleton" style="height:160px;"></div><div class="skeleton" style="height:160px;"></div><div class="skeleton" style="height:160px;"></div>`;

        try {
            const yearsData = await Api.getYears(false);
            let yearsArray = null;
            if (Array.isArray(yearsData)) yearsArray = yearsData;
            else if (yearsData && Array.isArray(yearsData.years)) yearsArray = yearsData.years;

            cachedYearsData = yearsArray;
            Ui.renderYears('years-grid', yearsArray);
        } catch (error) {
            console.error('Error loading years:', error);
            Ui.renderYears('years-grid', null);
        }
    }

    async function loadImages(useCacheOnly = false) {
        const newsSliderContainer = document.getElementById('news-slider-container');
        if (!newsSliderContainer) return;

        if (useCacheOnly && cachedImagesData !== null) {
            if (newsSliderContainer.querySelector('.news-coverflow-stage')) {
                Ui.updateNewsSliderLocale('news-slider-container');
                return;
            }
            if (cachedImagesData.length > 0) {
                Ui.renderNewsSlider('news-slider-container', cachedImagesData);
            } else {
                newsSliderContainer.innerHTML = `<p style="text-align:center;width:100%;color:var(--color-text-muted);">${I18n.currentLang === 'ar' ? 'لا توجد صور حالياً' : 'No highlights currently'}</p>`;
            }
            return;
        }

        newsSliderContainer.innerHTML = `<div class="skeleton" style="height:260px;width:100%;"></div>`;

        try {
            const imagesData = await Api.getNewsImages(false);
            if (imagesData && imagesData.length > 0) {
                cachedImagesData = imagesData.map(img => ({
                    id: img.id,
                    name: img.name,
                    imageUrl: img.imageUrl,
                    previewUrl: img.previewUrl || img.imageUrl,
                    downloadUrl: img.downloadUrl || ''
                }));
                Ui.renderNewsSlider('news-slider-container', cachedImagesData);
            } else {
                cachedImagesData = [];
                newsSliderContainer.innerHTML = `<p style="text-align:center;width:100%;color:var(--color-text-muted);">${I18n.currentLang === 'ar' ? 'لا توجد صور حالياً' : 'No highlights currently'}</p>`;
            }
        } catch (error) {
            console.error('Error loading news images:', error);
            newsSliderContainer.innerHTML = `<p style="color:var(--color-danger);text-align:center;width:100%;">${I18n.t('common.error')}</p>`;
        }
    }

    async function loadLatestNews(useCacheOnly = false) {
        const container = document.getElementById('home-latest-news');
        if (!container) return;

        if (useCacheOnly && cachedNewsList) {
            Ui.renderNews('home-latest-news', cachedNewsList);
            return;
        }

        container.innerHTML = `<div class="skeleton" style="height:170px;"></div><div class="skeleton" style="height:170px;"></div><div class="skeleton" style="height:170px;"></div>`;
        try {
            const list = await Api.getNews(false);
            cachedNewsList = Array.isArray(list) ? list : [];
            Ui.renderNews('home-latest-news', cachedNewsList);
        } catch {
            container.innerHTML = `<p class="text-muted">${I18n.t('common.empty')}</p>`;
        }
    }

    document.addEventListener('DOMContentLoaded', initHomePage);
    window.addEventListener('spaNavigate', initHomePage);
    window.addEventListener('languageChanged', () => {
        if (!document.getElementById('news-slider-container') && !document.getElementById('years-grid')) return;
        loadYears(true);
        loadImages(true);
        loadLatestNews(true);
        renderRecentFilesWidget();
        loadTodayScheduleWidget();
    });
})();
