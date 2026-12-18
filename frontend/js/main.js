/**
 * Main.js - الصفحة الرئيسية (متوافق مع SPA وتبديل اللغة بدون إعادة تحميل)
 */
(function() {
    let cachedYearsData = null;
    let cachedImagesData = null;
    let heroTimer = null;

    async function initHomePage() {
        const newsSliderContainer = document.getElementById('news-slider-container');
        const yearsGrid = document.getElementById('years-grid');
        if (!newsSliderContainer && !yearsGrid) return;

        if (window.ErrorHandler) ErrorHandler.init();
        if (window.I18n && !I18n.isLoaded) await I18n.init();
        if (window.LangSwitcher) LangSwitcher.init();

        initHeroTextRotator();
        loadYears();
        loadImages();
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

        yearsGrid.innerHTML = `<p style="text-align:center;width:100%;grid-column:1/-1;">${I18n.t('common.loading')}</p>`;

        try {
            const yearsData = await Api.getYears(false);
            let yearsArray = null;
            if (Array.isArray(yearsData)) yearsArray = yearsData;
            else if (yearsData && Array.isArray(yearsData.years)) yearsArray = yearsData.years;

            if (yearsArray && yearsArray.length > 0) {
                cachedYearsData = yearsArray;
                Ui.renderYears('years-grid', yearsArray);
            } else {
                yearsGrid.innerHTML = `<p style="color:var(--color-danger);text-align:center;width:100%;grid-column:1/-1;">${I18n.t('common.error')}</p>`;
            }
        } catch (error) {
            console.error('Error loading years:', error);
            yearsGrid.innerHTML = `<p style="color:var(--color-danger);text-align:center;width:100%;grid-column:1/-1;">${I18n.t('common.error')}</p>`;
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
                newsSliderContainer.innerHTML = `<p style="text-align:center;width:100%;color:var(--color-text-muted);">${I18n.currentLang === 'ar' ? 'لا توجد تعميمات حالياً' : 'No announcements currently'}</p>`;
            }
            return;
        }

        newsSliderContainer.innerHTML = `<p style="text-align:center;width:100%;">${I18n.t('common.loading')}</p>`;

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
                newsSliderContainer.innerHTML = `<p style="text-align:center;width:100%;color:var(--color-text-muted);">${I18n.currentLang === 'ar' ? 'لا توجد تعميمات حالياً' : 'No announcements currently'}</p>`;
            }
        } catch (error) {
            console.error('Error loading news images:', error);
            newsSliderContainer.innerHTML = `<p style="color:var(--color-danger);text-align:center;width:100%;">${I18n.t('common.error')}</p>`;
        }
    }

    document.addEventListener('DOMContentLoaded', initHomePage);
    window.addEventListener('spaNavigate', initHomePage);
    window.addEventListener('languageChanged', () => {
        if (!document.getElementById('news-slider-container') && !document.getElementById('years-grid')) return;
        loadYears(true);
        loadImages(true);
    });
})();
