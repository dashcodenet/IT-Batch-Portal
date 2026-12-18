/**
 * Materials.js - صفحة السنوات والتروم والمواد (SPA + Cache Friendly)
 */
(function() {
    const state = {
        yearId: null,
        termId: null,
        yearsData: null,
        termsData: null,
        subjectsByTerm: {}
    };

    function formatYearLabel(y) {
        if (I18n.currentLang === 'en') {
            return y === 'year-1' ? 'Year 1' : y === 'year-2' ? 'Year 2' : y === 'year-3' ? 'Year 3' : 'Year 4';
        }
        return y === 'year-1' ? 'السنة الأولى' : y === 'year-2' ? 'السنة الثانية' : y === 'year-3' ? 'السنة الثالثة' : 'السنة الرابعة';
    }

    function navigateTo(url) {
        if (window.SpaRouter) SpaRouter.navigate(url);
        else window.location.href = url;
    }

    function renderYearsGrid(yearsData) {
        const yearsGrid = document.getElementById('years-grid');
        if (!yearsGrid) return;

        if (yearsData && yearsData.length > 0) {
            yearsGrid.innerHTML = '';
            yearsData.forEach(year => {
                const card = document.createElement('div');
                card.className = 'card card-hover year-card fade-up';
                card.style.cursor = 'pointer';

                card.innerHTML = `
                    <div class="year-icon">
                        <i data-lucide="calendar"></i>
                    </div>
                    <h3>${I18n.currentLang === 'ar' ? year.nameAr : year.nameEn}</h3>
                    <div class="year-stats" style="margin-bottom:var(--space-4);color:var(--color-text-muted);">
                        <span>${I18n.currentLang === 'ar' ? 'اضغط للاستعراض' : 'Click to view'}</span>
                    </div>
                    <button class="btn btn-secondary" style="width:100%;margin-top:auto;">
                        ${I18n.currentLang === 'ar' ? 'ادخل' : 'Enter'}
                        <i data-lucide="${I18n.currentLang === 'ar' ? 'arrow-left' : 'arrow-right'}"></i>
                    </button>
                `;

                card.addEventListener('click', () => navigateTo(`materials.html?year=${encodeURIComponent(year.id)}`));
                yearsGrid.appendChild(card);
            });
            if (window.lucide) lucide.createIcons();
        } else {
            yearsGrid.innerHTML = `<p style="color:var(--color-danger);text-align:center;width:100%;grid-column:1/-1;">${I18n.t('common.error')}</p>`;
        }
    }

    async function renderTermsTabs(terms, yearId, selectedTermId = null) {
        const tabsContainer = document.getElementById('terms-tabs');
        if (!tabsContainer) return;
        tabsContainer.innerHTML = '';

        const activeId = selectedTermId || (terms[0] && terms[0].id);

        terms.forEach((term) => {
            const btn = document.createElement('button');
            const isActive = term.id === activeId;
            btn.className = `tab-btn ${isActive ? 'active' : ''}`;
            btn.textContent = I18n.currentLang === 'ar' ? term.nameAr : term.nameEn;
            btn.dataset.termId = term.id;

            btn.addEventListener('click', () => {
                tabsContainer.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                loadSubjects(yearId, term.id);
            });

            tabsContainer.appendChild(btn);
            if (isActive) loadSubjects(yearId, term.id);
        });
    }

    async function loadSubjects(yearId, termId) {
        state.termId = termId;
        const grid = document.getElementById('subjects-grid');
        if (!grid) return;

        const cacheKey = `${yearId}_${termId}`;
        if (state.subjectsByTerm[cacheKey]) {
            renderSubjectsGrid(state.subjectsByTerm[cacheKey], yearId, termId);
            return;
        }

        grid.innerHTML = `<div class="skeleton" style="height:100px;"></div><div class="skeleton" style="height:100px;"></div>`;
        const subjectsData = await Api.getSubjects(yearId, termId);
        state.subjectsByTerm[cacheKey] = subjectsData;
        renderSubjectsGrid(subjectsData, yearId, termId);
    }

    function renderSubjectsGrid(subjectsData, yearId, termId) {
        const grid = document.getElementById('subjects-grid');
        if (!grid) return;

        if (!subjectsData || subjectsData.length === 0) {
            grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;text-align:center;padding:40px;">
                <i data-lucide="inbox" style="width:48px;height:48px;color:var(--color-text-muted);margin-bottom:16px;"></i>
                <p>${I18n.currentLang === 'ar' ? 'لا توجد مواد في هذا الترم' : 'No subjects in this term'}</p>
            </div>`;
            if (window.lucide) lucide.createIcons();
            return;
        }

        grid.innerHTML = '';
        subjectsData.forEach(subject => {
            const card = document.createElement('div');
            card.className = 'card card-hover subject-card fade-up';

            let totalFiles = 0;
            if (subject.counts) {
                totalFiles = Object.values(subject.counts).reduce((a, b) => a + b, 0);
            }

            card.innerHTML = `
                <div class="subject-icon" style="background: ${subject.color || '#1E40AF'}15; color: ${subject.color || '#1E40AF'};">
                    <i data-lucide="${subject.icon || 'book'}"></i>
                </div>
                <div class="subject-info" style="flex:1;">
                    <h3>${I18n.currentLang === 'ar' ? subject.nameAr : subject.nameEn}</h3>
                    <p>${totalFiles} ${I18n.currentLang === 'ar' ? 'ملف' : 'Files'}</p>
                </div>
                <i data-lucide="${I18n.currentLang === 'ar' ? 'chevron-left' : 'chevron-right'}" style="color:var(--color-text-muted);"></i>
            `;

            card.addEventListener('click', () => {
                navigateTo(`files.html?year=${encodeURIComponent(yearId)}&term=${encodeURIComponent(termId)}&subject=${encodeURIComponent(subject.id)}`);
            });

            grid.appendChild(card);
        });

        if (window.lucide) lucide.createIcons();
    }

    async function initMaterialsPage() {
        const termsTabs = document.getElementById('terms-tabs');
        const subjectsGrid = document.getElementById('subjects-grid');
        const yearsGrid = document.getElementById('years-grid');
        if (!termsTabs || !subjectsGrid || !yearsGrid) return;

        if (window.ErrorHandler) ErrorHandler.init();
        if (window.I18n && !I18n.isLoaded) await I18n.init();
        if (window.LangSwitcher) LangSwitcher.init();

        const urlParams = new URLSearchParams(window.location.search);
        const yearId = urlParams.get('year');
        state.yearId = yearId;
        state.termId = null;

        const pageTitle = document.getElementById('page-title');
        const breadcrumb = document.getElementById('current-breadcrumb');

        if (!yearId) {
            pageTitle.textContent = I18n.currentLang === 'ar' ? 'الأرشيف' : 'Archive';
            breadcrumb.textContent = I18n.currentLang === 'ar' ? 'الأرشيف' : 'Archive';

            yearsGrid.style.display = 'grid';
            termsTabs.style.display = 'none';
            subjectsGrid.style.display = 'none';

            const yearsData = state.yearsData || await Api.getYears();
            state.yearsData = yearsData;
            renderYearsGrid(yearsData);
            return;
        }

        pageTitle.textContent = I18n.currentLang === 'ar' ? 'المواد الدراسية' : 'Subjects';
        breadcrumb.textContent = formatYearLabel(yearId);

        yearsGrid.style.display = 'none';
        termsTabs.style.display = 'flex';
        subjectsGrid.style.display = 'grid';

        const termsData = await Api.getTerms(yearId);
        state.termsData = termsData;
        if (termsData && termsData.length > 0) {
            renderTermsTabs(termsData, yearId);
        } else {
            subjectsGrid.innerHTML = `<div style="text-align:center;padding:40px;"><p>${I18n.t('common.empty')}</p></div>`;
        }
    }

    document.addEventListener('DOMContentLoaded', initMaterialsPage);
    window.addEventListener('spaNavigate', initMaterialsPage);
    window.addEventListener('languageChanged', () => {
        const termsTabs = document.getElementById('terms-tabs');
        const pageTitle = document.getElementById('page-title');
        const breadcrumb = document.getElementById('current-breadcrumb');
        if (!termsTabs || !pageTitle || !breadcrumb) return;

        if (!state.yearId) {
            pageTitle.textContent = I18n.currentLang === 'ar' ? 'الأرشيف' : 'Archive';
            breadcrumb.textContent = I18n.currentLang === 'ar' ? 'الأرشيف' : 'Archive';
            if (state.yearsData) renderYearsGrid(state.yearsData);
            return;
        }
        pageTitle.textContent = I18n.currentLang === 'ar' ? 'المواد الدراسية' : 'Subjects';
        breadcrumb.textContent = formatYearLabel(state.yearId);
        if (state.termsData) {
            renderTermsTabs(state.termsData, state.yearId, state.termId);
        }
    });
})();
