/**
 * Ui.js - DOM Manipulation and Component Rendering (Optimized)
 * النسخة النهائية: حل جذري لمشكلة الفراغات والالتفاف اللانهائي (RTL & LTR)
 */
const Ui = {
    sliderAutoTimer: null,
    sliderObserver: null,
    sliderAbortController: null,

    escapeAttr(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    },

    cleanupNewsSlider() {
        if (this.sliderAutoTimer) {
            clearInterval(this.sliderAutoTimer);
            this.sliderAutoTimer = null;
        }
        if (this.sliderObserver) {
            this.sliderObserver.disconnect();
            this.sliderObserver = null;
        }
        if (this.sliderAbortController) {
            this.sliderAbortController.abort();
            this.sliderAbortController = null;
        }
    },

    el(tag, className = '', innerHTML = '') {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (innerHTML) element.innerHTML = innerHTML;
        return element;
    },

    initMobileMenu() {
        const menuBtn = document.getElementById('mobile-menu-btn');
        const closeBtn = document.getElementById('close-menu-btn');
        const drawer = document.getElementById('mobile-menu-drawer');
        const overlay = document.getElementById('mobile-menu-overlay');

        if (!menuBtn || !drawer || !overlay || menuBtn.dataset.bound === 'true') return;
        menuBtn.dataset.bound = 'true';

        menuBtn.addEventListener('click', () => {
            drawer.classList.add('active');
            overlay.classList.add('active');
            document.body.style.overflow = 'hidden';
        });

        const closeMenu = () => {
            drawer.classList.remove('active');
            overlay.classList.remove('active');
            document.body.style.overflow = '';
        };

        if (closeBtn) closeBtn.addEventListener('click', closeMenu);
        overlay.addEventListener('click', closeMenu);
    },

    renderYears(containerId, yearsData) {
        const container = document.getElementById(containerId);
        if (!container) return;

        container.innerHTML = '';
        const list = Array.isArray(yearsData) && yearsData.length > 0 ? yearsData : [
            { id: 'year-1', nameAr: 'السنة الأولى', nameEn: 'Year 1' },
            { id: 'year-2', nameAr: 'السنة الثانية', nameEn: 'Year 2' },
            { id: 'year-3', nameAr: 'السنة الثالثة', nameEn: 'Year 3' },
            { id: 'year-4', nameAr: 'السنة الرابعة', nameEn: 'Year 4' }
        ];

        const icons = ['graduation-cap', 'cpu', 'code-2', 'rocket'];
        const accents = ['#3B82F6', '#0EA5E9', '#10B981', '#F59E0B'];
        const isAr = !window.I18n || I18n.currentLang === 'ar';
        const fragment = document.createDocumentFragment();

        list.forEach((year, idx) => {
            const card = this.el('div', 'card card-hover year-card fade-up');
            card.style.cursor = 'pointer';
            const color = accents[idx % accents.length];
            const icon = icons[idx % icons.length];
            const title = isAr ? (year.nameAr || year.id) : (year.nameEn || year.id);

            card.innerHTML = `
                <div class="year-icon" style="background: ${color}1a; color: ${color};">
                    <i data-lucide="${icon}"></i>
                </div>
                <h3>${this.escapeAttr(title)}</h3>
                <div class="year-stats" style="margin-bottom:var(--space-4);color:var(--color-text-muted);">
                    <span>${isAr ? 'مواد الترم الأول والثاني' : 'Term 1 & Term 2'}</span>
                </div>
                <button class="btn btn-secondary" style="width:100%;margin-top:auto;">
                    ${isAr ? 'دخول السنة' : 'Open Year'}
                    <i data-lucide="${isAr ? 'arrow-left' : 'arrow-right'}"></i>
                </button>
            `;

            card.addEventListener('click', () => {
                const target = `materials.html?year=${encodeURIComponent(year.id)}`;
                if (window.SpaRouter) SpaRouter.navigate(target);
                else window.location.href = target;
            });

            fragment.appendChild(card);
        });

        container.appendChild(fragment);
        if (window.lucide) lucide.createIcons();
    },

    renderNewsSlider(containerId, imagesData) {
        const container = document.getElementById(containerId);
        if (!container) return;

        this.cleanupNewsSlider();

        if (!imagesData || imagesData.length === 0) {
            container.innerHTML = `<p style="text-align:center;color:var(--color-text-muted);width:100%;">${I18n.currentLang === 'ar' ? 'لا توجد تعميمات حالياً' : 'No announcements currently'}</p>`;
            return;
        }

        const totalImages = imagesData.length;
        const isAr = I18n.currentLang === 'ar';
        const errorLabel = isAr ? 'تعذر تحميل الصورة' : 'Image unavailable';

        let html = `<div class="news-coverflow-stage ${totalImages === 1 ? 'single-mode' : ''}" dir="ltr">`;
        imagesData.forEach((img, index) => {
            const rawName = String(img.name || '').trim();
            const displayName = rawName.replace(/\.[^.]+$/, '');
            const safeName = this.escapeAttr(rawName || 'image');
            const safeCaption = this.escapeAttr(displayName);
            const previewUrl = img.previewUrl || img.imageUrl || '';
            const downloadUrl = img.downloadUrl || (previewUrl ? previewUrl.replace('mode=preview', 'mode=download') : '');

            html += `
                <div class="news-slide ${index === 0 ? 'is-active' : ''}" role="button" tabindex="0"
                     data-index="${index}"
                     data-url="${this.escapeAttr(previewUrl)}"
                     data-download="${this.escapeAttr(downloadUrl)}"
                     data-name="${safeName}">
                    <img class="news-slide-bg" src="${this.escapeAttr(img.imageUrl)}" alt="" aria-hidden="true" loading="eager" decoding="async">
                    <img class="news-slide-img" src="${this.escapeAttr(img.imageUrl)}" alt="${safeName}" loading="eager" decoding="async">
                    <div class="news-slide-badge" aria-hidden="true"><i data-lucide="maximize-2"></i></div>
                    ${safeCaption ? `<div class="news-slide-caption">${safeCaption}</div>` : ''}
                    <div class="news-slide-fallback">
                        <i data-lucide="image-off" style="width:32px;height:32px;opacity:0.6;"></i>
                        <span>${errorLabel}</span>
                    </div>
                </div>
            `;
        });
        html += `</div>`;

        if (totalImages > 1) {
            html += `
                <button type="button" class="news-slider-nav prev" aria-label="${isAr ? 'السابق' : 'Previous'}">
                    <i data-lucide="chevron-left"></i>
                </button>
                <button type="button" class="news-slider-nav next" aria-label="${isAr ? 'التالي' : 'Next'}">
                    <i data-lucide="chevron-right"></i>
                </button>
                <div class="news-slider-dots" role="tablist">
                    ${imagesData.map((_, i) => `
                        <button type="button" class="news-slider-dot ${i === 0 ? 'active' : ''}"
                                data-index="${i}"
                                aria-label="${isAr ? `صورة ${i + 1}` : `Slide ${i + 1}`}"></button>
                    `).join('')}
                </div>
            `;
        }

        container.innerHTML = html;

        if (window.lucide) lucide.createIcons({ root: container });

        const stage = container.querySelector('.news-coverflow-stage');
        const slides = Array.from(stage.querySelectorAll('.news-slide'));

        slides.forEach(slide => {
            const mainImg = slide.querySelector('.news-slide-img');
            const bgImg = slide.querySelector('.news-slide-bg');
            if (mainImg) {
                mainImg.addEventListener('error', () => slide.classList.add('is-error'));
            }
            if (bgImg) {
                bgImg.addEventListener('error', () => { bgImg.style.display = 'none'; });
            }
        });

        this.initCoverflowSlider(container, stage, slides);
    },

    updateNewsSliderLocale(containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const isAr = I18n.currentLang === 'ar';
        const prevBtn = container.querySelector('.news-slider-nav.prev');
        const nextBtn = container.querySelector('.news-slider-nav.next');
        if (prevBtn) prevBtn.setAttribute('aria-label', isAr ? 'السابق' : 'Previous');
        if (nextBtn) nextBtn.setAttribute('aria-label', isAr ? 'التالي' : 'Next');

        container.querySelectorAll('.news-slider-dot').forEach((dot, i) => {
            dot.setAttribute('aria-label', isAr ? `صورة ${i + 1}` : `Slide ${i + 1}`);
        });

        const errorLabel = isAr ? 'تعذر تحميل الصورة' : 'Image unavailable';
        container.querySelectorAll('.news-slide-fallback span').forEach(span => {
            span.textContent = errorLabel;
        });
    },

    initCoverflowSlider(container, stage, slides) {
        const total = slides.length;
        if (total === 0) return;

        const openSlidePreview = (slide) => {
            const url = slide.getAttribute('data-url');
            const downloadUrl = slide.getAttribute('data-download');
            const name = slide.getAttribute('data-name');
            if (typeof PreviewManager !== 'undefined' && url) {
                PreviewManager.open(url, downloadUrl, name, 'photo', name);
            }
        };

        if (total === 1) {
            const onlySlide = slides[0];
            onlySlide.style.transform = 'translate3d(0, 0, 0) scale(1)';
            onlySlide.style.opacity = '1';
            onlySlide.style.zIndex = '30';
            onlySlide.addEventListener('click', () => openSlidePreview(onlySlide));
            onlySlide.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openSlidePreview(onlySlide);
                }
            });
            return;
        }

        this.sliderAbortController = new AbortController();
        const { signal } = this.sliderAbortController;
        const dots = Array.from(container.querySelectorAll('.news-slider-dot'));
        let activeIndex = 0;
        let isPaused = false;
        let isVisible = true;

        const getWrappedOffset = (index) => {
            let offset = index - activeIndex;
            const half = total / 2;
            while (offset > half) offset -= total;
            while (offset <= -half) offset += total;
            return offset;
        };

        const applyLayout = () => {
            const isMobile = window.innerWidth <= 640;
            // عرض البطاقة الأساسية بالبكسل (يتوافق مع min(400px,72vw) في الـ CSS)
            const cardW = Math.min(400, window.innerWidth * 0.72);
            // المسافة بين مركز البطاقة الأمامية ومركز البطاقة الجانبية
            const step1 = isMobile ? cardW * 0.52 : cardW * 0.60;
            const step2 = isMobile ? cardW * 0.90 : cardW * 1.05;
            const step3 = isMobile ? cardW * 1.15 : cardW * 1.30;

            slides.forEach((slide, idx) => {
                const offset = getWrappedOffset(idx);
                const absOffset = Math.abs(offset);
                const isActive = offset === 0;

                slide.classList.toggle('is-active', isActive);
                slide.setAttribute('aria-current', isActive ? 'true' : 'false');

                if (isActive) {
                    slide.style.transform = 'translate3d(0px, 0px, 0px) scale(1) rotateY(0deg)';
                    slide.style.opacity = '1';
                    slide.style.zIndex = '30';
                    slide.style.pointerEvents = 'auto';
                } else if (absOffset === 1) {
                    const dir = offset > 0 ? 1 : -1;
                    slide.style.transform = `translate3d(${dir * step1}px, 0px, -180px) scale(0.82) rotateY(${-dir * 22}deg)`;
                    slide.style.opacity = '0.70';
                    slide.style.zIndex = '20';
                    slide.style.pointerEvents = 'auto';
                } else if (absOffset === 2) {
                    const dir = offset > 0 ? 1 : -1;
                    slide.style.transform = `translate3d(${dir * step2}px, 0px, -300px) scale(0.65) rotateY(${-dir * 30}deg)`;
                    slide.style.opacity = '0.35';
                    slide.style.zIndex = '10';
                    slide.style.pointerEvents = 'auto';
                } else {
                    const dir = offset > 0 ? 1 : -1;
                    slide.style.transform = `translate3d(${dir * step3}px, 0px, -400px) scale(0.52) rotateY(${-dir * 35}deg)`;
                    slide.style.opacity = '0';
                    slide.style.zIndex = '1';
                    slide.style.pointerEvents = 'none';
                }
            });

            dots.forEach((dot, idx) => {
                dot.classList.toggle('active', idx === activeIndex);
            });
        };

        const goTo = (index) => {
            activeIndex = ((index % total) + total) % total;
            applyLayout();
        };

        const startAutoRotate = () => {
            if (this.sliderAutoTimer) clearInterval(this.sliderAutoTimer);
            this.sliderAutoTimer = setInterval(() => {
                if (!isPaused && isVisible) {
                    const isRTL = document.documentElement.dir === 'rtl' || document.body.dir === 'rtl';
                    goTo(activeIndex + (isRTL ? -1 : 1));
                }
            }, 4000);
        };

        const resetAutoRotate = () => {
            startAutoRotate();
        };

        slides.forEach((slide, idx) => {
            let startX = 0;
            let startY = 0;

            slide.addEventListener('pointerdown', (e) => {
                startX = e.clientX;
                startY = e.clientY;
            }, { signal });

            slide.addEventListener('click', (e) => {
                const distX = Math.abs(e.clientX - startX);
                const distY = Math.abs(e.clientY - startY);
                if (distX > 12 || distY > 12) return;

                if (idx === activeIndex) {
                    openSlidePreview(slide);
                } else {
                    goTo(idx);
                    resetAutoRotate();
                }
            }, { signal });

            slide.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (idx === activeIndex) {
                        openSlidePreview(slide);
                    } else {
                        goTo(idx);
                        resetAutoRotate();
                    }
                } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    goTo(activeIndex - 1);
                    resetAutoRotate();
                } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    goTo(activeIndex + 1);
                    resetAutoRotate();
                }
            }, { signal });
        });

        let swipeStartX = 0;
        let swipeStartY = 0;
        stage.addEventListener('pointerdown', (e) => {
            swipeStartX = e.clientX;
            swipeStartY = e.clientY;
        }, { signal });

        stage.addEventListener('pointerup', (e) => {
            const dx = e.clientX - swipeStartX;
            const dy = e.clientY - swipeStartY;
            if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
                goTo(activeIndex + (dx < 0 ? 1 : -1));
                resetAutoRotate();
            }
        }, { signal });

        const prevBtn = container.querySelector('.news-slider-nav.prev');
        const nextBtn = container.querySelector('.news-slider-nav.next');
        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                goTo(activeIndex - 1);
                resetAutoRotate();
            }, { signal });
        }
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                goTo(activeIndex + 1);
                resetAutoRotate();
            }, { signal });
        }

        dots.forEach((dot, idx) => {
            dot.addEventListener('click', () => {
                goTo(idx);
                resetAutoRotate();
            }, { signal });
        });

        container.addEventListener('mouseenter', () => { isPaused = true; }, { signal });
        container.addEventListener('mouseleave', () => { isPaused = false; }, { signal });
        container.addEventListener('focusin', () => { isPaused = true; }, { signal });
        container.addEventListener('focusout', () => { isPaused = false; }, { signal });
        window.addEventListener('resize', applyLayout, { signal });

        this.sliderObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                isVisible = entry.isIntersecting;
            });
        }, { threshold: 0.1 });
        this.sliderObserver.observe(container);

        applyLayout();
        startAutoRotate();
    },

    renderNews(containerId, newsData) {
        const container = document.getElementById(containerId);
        if (!container) return;

        container.innerHTML = '';

        if (!newsData || newsData.length === 0) {
            container.innerHTML = `<p class="text-muted">${I18n.t('common.empty')}</p>`;
            return;
        }

        const topNews = newsData.slice(0, 3);
        const fragment = document.createDocumentFragment();

        topNews.forEach(news => {
            const isAr = !window.I18n || I18n.currentLang === 'ar';
            const isPinned = news.pinned ? `<span class="badge badge-gold"><i data-lucide="pin" style="width:12px;height:12px;"></i> ${I18n.t('common.pinned')}</span>` : '';
            const title = isAr ? (news.titleAr || news.titleEn) : (news.titleEn || news.titleAr);
            const body = isAr ? (news.bodyAr || news.bodyEn) : (news.bodyEn || news.bodyAr);

            const card = this.el('div', 'card card-hover');
            card.style.cursor = 'pointer';
            card.style.display = 'flex';
            card.style.flexDirection = 'column';
            card.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                    <div>${isPinned}</div>
                    <span style="font-size:0.82rem;color:var(--color-text-muted);">${this.escapeAttr(news.date || '')}</span>
                </div>
                <h3 style="margin-bottom:8px;font-size:1.05rem;">${this.escapeAttr(title || '')}</h3>
                <p style="color:var(--color-text-muted);font-size:0.9rem;margin-bottom:14px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.6;">
                    ${this.escapeAttr(body || '')}
                </p>
                <div style="margin-top:auto;display:flex;align-items:center;justify-content:space-between;padding-top:10px;border-top:1px solid var(--color-border);font-size:0.84rem;color:var(--color-text-muted);">
                    <div style="display:flex;gap:12px;">
                        <span>❤️ ${news.likesCount || 0}</span>
                        <span>💬 ${news.commentsCount || 0}</span>
                    </div>
                    <span style="color:var(--color-primary);font-weight:700;">${isAr ? 'اقرأ الخبر ←' : 'Read →'}</span>
                </div>
            `;
            card.addEventListener('click', () => {
                const target = `news.html?id=${encodeURIComponent(news.id)}`;
                if (window.SpaRouter) SpaRouter.navigate(target);
                else window.location.href = target;
            });
            fragment.appendChild(card);
        });

        container.appendChild(fragment);

        if (window.lucide) lucide.createIcons();
    }
};

document.addEventListener('DOMContentLoaded', () => {
    Ui.initMobileMenu();
});