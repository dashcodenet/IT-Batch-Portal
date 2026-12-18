/**
 * Layout.js - يحقن الهيدر، شريط التنبيه، الفوتر، القائمة الجانبية، وشريط التنقل السفلي للهاتف
 * مع دعم إيماءات السحب (Touch Gestures) وروابط التواصل الديناميكية
 */
const Layout = {
    siteConfigData: null,

    inject() {
        let path = window.location.pathname.split('/').pop();
        if (!path || path === '') path = 'index.html';
        const active = (page) => path === page ? 'active' : '';
        const isMaterialsActive = (path === 'materials.html' || path === 'files.html') ? 'active' : '';

        const headerHTML = `
            <div id="site-notice-banner" class="site-notice-banner" style="display:none;"></div>
            <header class="site-header">
                <div class="container">
                    <a href="index.html" class="logo">
                        <i data-lucide="graduation-cap" class="logo-icon"></i>
                        <span>IT Batch Portal</span>
                    </a>
                    <nav class="main-nav">
                        <a href="index.html" class="nav-link ${active('index.html')}" data-i18n="nav.home">الرئيسية</a>
                        <a href="materials.html" class="nav-link ${isMaterialsActive}" data-i18n="nav.materials">المواد</a>
                        <a href="news.html" class="nav-link ${active('news.html')}" data-i18n="nav.news">الأخبار</a>
                        <a href="announcements.html" class="nav-link ${active('announcements.html')}" data-i18n="nav.announcements">الإعلانات</a>
                        <a href="services.html" class="nav-link ${active('services.html')} ${active('schedule.html')}" data-i18n="nav.services">خدماتنا</a>
                        <a href="favorites.html" class="nav-link ${active('favorites.html')}">
                            <i data-lucide="heart" style="width:16px;height:16px;vertical-align:middle;margin-inline-end:4px;"></i>
                            <span data-i18n="nav.favorites">المفضلة</span>
                        </a>
                        <a href="about.html" class="nav-link ${active('about.html')}" data-i18n="nav.about">عن الموقع</a>
                    </nav>
                    <div class="header-actions">
                        <button id="lang-toggle" class="btn-icon" aria-label="Switch Language">EN</button>
                    </div>
                </div>
            </header>
        `;

        const footerHTML = `
            <footer class="site-footer">
                <div class="container">
                    <div class="footer-content">
                        <div>
                            <a href="index.html" class="logo" style="margin-bottom:16px;">
                                <i data-lucide="graduation-cap" class="logo-icon"></i>
                                <span>IT Batch Portal</span>
                            </a>
                            <p data-i18n="footer.desc_main" style="color:var(--color-text-muted);font-size:0.9rem;line-height:1.6;">
                                بوابة أكاديمية لدفعة تكنولوجيا المعلومات. صُممت لتسهيل الوصول إلى المحتوى العلمي وتنظيم الملفات في مكان واحد.
                            </p>
                        </div>
                        <div>
                            <h4 data-i18n="footer.made_with_love" style="margin-bottom:16px; font-weight:700; font-size:1.1rem;">صُنع بجهد وشغف</h4>
                            <p data-i18n="footer.desc_personal" style="color:var(--color-text-muted);font-size:0.9rem;margin-bottom:12px;line-height:1.6;">
                                تم تطوير هذه المنصة عبر فريق Dash Code بكل حب لخدمة طلابنا. إذا واجهتك أي مشكلة، أو كان لديك اقتراح لتطوير الموقع، فلا تتردد في التواصل معنا.
                            </p>
                            <p data-i18n="footer.suggestions_welcome" style="color:var(--color-primary);font-size:0.85rem;font-weight:600; display:flex; align-items:center; gap:4px;">
                                <i data-lucide="lightbulb" style="width:16px;height:16px;"></i> نرحب بأفكاركم دائماً!
                            </p>
                        </div>
                        <div>
                            <h4 data-i18n="footer.contact_us" style="margin-bottom:16px; font-weight:700; font-size:1.1rem;">تواصل معنا</h4>
                            <div id="footer-social-links" style="display:flex; gap:12px; flex-wrap:wrap;">
                                <a id="social-whatsapp" href="https://wa.me/774828273" target="_blank" rel="noopener" title="WhatsApp" style="display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:50%;background:rgba(16, 185, 129, 0.1);color:var(--color-accent);transition:all 0.3s;">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                                </a>
                                <a id="social-telegram" href="#" target="_blank" rel="noopener" title="Telegram" style="display:none;align-items:center;justify-content:center;width:44px;height:44px;border-radius:50%;background:rgba(14, 165, 233, 0.1);color:var(--color-secondary);transition:all 0.3s;">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                                </a>
                                <a id="social-instagram" href="#" target="_blank" rel="noopener" title="Instagram" style="display:none;align-items:center;justify-content:center;width:44px;height:44px;border-radius:50%;background:rgba(220, 38, 38, 0.1);color:var(--color-danger);transition:all 0.3s;">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>
                                </a>
                                <a id="social-github" href="#" target="_blank" rel="noopener" title="GitHub" style="display:none;align-items:center;justify-content:center;width:44px;height:44px;border-radius:50%;background:var(--color-surface);color:var(--color-text);border:1px solid var(--color-border);transition:all 0.3s;">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path></svg>
                                </a>
                            </div>
                        </div>
                    </div>
                    <div class="footer-bottom" style="display:flex; flex-wrap:wrap; gap:12px; align-items:center; justify-content:center; text-align:center;">
                        <p>&copy; 2026 Dash Code team. <span data-i18n="footer.all_rights_reserved">جميع الحقوق محفوظة.</span></p>
                        <span style="opacity:0.35;">•</span>
                        <a href="admin.html" style="color:var(--color-text-muted);font-size:0.85rem;display:inline-flex;align-items:center;gap:4px;">
                            <i data-lucide="shield" style="width:14px;height:14px;"></i>
                            <span data-i18n="nav.admin">لوحة الإدارة</span>
                        </a>
                    </div>
                </div>
            </footer>

            <!-- القائمة الجانبية للهاتف -->
            <div id="mobile-menu-overlay" class="mobile-menu-overlay"></div>
            <aside id="mobile-menu-drawer" class="mobile-menu-drawer" aria-label="القائمة الجانبية">
                <div class="mobile-drawer-header">
                    <a href="index.html" class="logo">
                        <i data-lucide="graduation-cap" class="logo-icon"></i>
                        <span>IT Batch Portal</span>
                    </a>
                    <button id="close-menu-btn" class="btn-icon" aria-label="إغلاق القائمة"><i data-lucide="x"></i></button>
                </div>
                <nav class="mobile-nav">
                    <a href="index.html" class="mobile-nav-link ${active('index.html')}"><i data-lucide="home"></i><span data-i18n="nav.home">الرئيسية</span></a>
                    <a href="materials.html" class="mobile-nav-link ${isMaterialsActive}"><i data-lucide="archive"></i><span data-i18n="nav.materials">المواد</span></a>
                    <a href="schedule.html" class="mobile-nav-link ${active('schedule.html')}"><i data-lucide="calendar-days"></i><span data-i18n="nav.schedule">الجدول</span></a>
                    <a href="news.html" class="mobile-nav-link ${active('news.html')}"><i data-lucide="newspaper"></i><span data-i18n="nav.news">الأخبار</span></a>
                    <a href="announcements.html" class="mobile-nav-link ${active('announcements.html')}"><i data-lucide="megaphone"></i><span data-i18n="nav.announcements">الإعلانات</span></a>
                    <a href="services.html" class="mobile-nav-link ${active('services.html')}"><i data-lucide="layout-grid"></i><span data-i18n="nav.services">خدماتنا</span></a>
                    <a href="favorites.html" class="mobile-nav-link ${active('favorites.html')}"><i data-lucide="heart"></i><span data-i18n="nav.favorites">المفضلة</span></a>
                    <a href="about.html" class="mobile-nav-link ${active('about.html')}"><i data-lucide="info"></i><span data-i18n="nav.about">عن الموقع</span></a>
                </nav>
                <div class="mobile-drawer-footer">
                    <button type="button" id="pwa-install-btn" class="drawer-install-btn">
                        <i data-lucide="download-cloud" style="width:16px;height:16px;"></i>
                        <span data-i18n="drawer.install_app">تثبيت التطبيق على جهازك</span>
                    </button>

                    <a href="admin.html" class="mobile-nav-link" style="color:var(--color-primary); background:rgba(59,130,246,0.08);">
                        <i data-lucide="shield"></i>
                        <span data-i18n="nav.admin">لوحة الإدارة</span>
                    </a>

                    <div class="drawer-social-row" id="drawer-social-links">
                        <a id="drawer-social-whatsapp" href="https://wa.me/774828273" target="_blank" rel="noopener" title="WhatsApp" class="drawer-social-link" style="color:var(--color-accent);">
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                        </a>
                        <a id="drawer-social-telegram" href="#" target="_blank" rel="noopener" title="Telegram" class="drawer-social-link" style="display:none;color:var(--color-secondary);">
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                        </a>
                        <a id="drawer-social-instagram" href="#" target="_blank" rel="noopener" title="Instagram" class="drawer-social-link" style="display:none;color:var(--color-danger);">
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>
                        </a>
                        <a id="drawer-social-github" href="#" target="_blank" rel="noopener" title="GitHub" class="drawer-social-link" style="display:none;color:var(--color-text);">
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path></svg>
                        </a>
                    </div>

                    <div class="drawer-about-card">
                        <div class="drawer-version-row">
                            <span>IT Batch Portal</span>
                            <span class="drawer-version-badge">v2.0</span>
                        </div>
                        <div class="drawer-rights-text">
                            &copy; 2026 Dash Code Team — <span data-i18n="footer.all_rights_reserved">جميع الحقوق محفوظة.</span>
                        </div>
                    </div>
                </div>
            </aside>

            <!-- شريط التنقل السفلي للهاتف -->
            <nav class="mobile-bottom-nav" aria-label="التنقل السريع">
                <a href="index.html" class="bottom-nav-link ${active('index.html')}">
                    <i data-lucide="home"></i>
                    <span data-i18n="nav.home">الرئيسية</span>
                </a>
                <a href="materials.html" class="bottom-nav-link ${isMaterialsActive}">
                    <i data-lucide="archive"></i>
                    <span data-i18n="nav.materials">المواد</span>
                </a>
                <a href="news.html" class="bottom-nav-link ${active('news.html')}">
                    <i data-lucide="newspaper"></i>
                    <span data-i18n="nav.news">الأخبار</span>
                </a>
                <a href="favorites.html" class="bottom-nav-link ${active('favorites.html')}">
                    <i data-lucide="heart"></i>
                    <span data-i18n="nav.favorites">المفضلة</span>
                </a>
                <button type="button" id="bottom-more-btn" class="bottom-nav-link">
                    <i data-lucide="menu"></i>
                    <span data-i18n="nav.more">المزيد</span>
                </button>
            </nav>

            <!-- زر العودة السريعة للأعلى -->
            <button type="button" id="scroll-top-btn" class="scroll-top-btn" aria-label="العودة للأعلى" title="العودة للأعلى">
                <i data-lucide="arrow-up" style="width:20px;height:20px;"></i>
            </button>
        `;

        document.body.insertAdjacentHTML('afterbegin', headerHTML);
        document.body.insertAdjacentHTML('beforeend', footerHTML);

        this.bindMobileDrawerAndGestures();
        this.bindScrollTopButton();
        this.loadDynamicSiteConfig();

        window.addEventListener('languageChanged', () => {
            this.renderSiteBanner();
        });

        document.dispatchEvent(new Event('layoutReady'));
        if (window.I18n && window.I18n.isLoaded) I18n.updateDOM();
    },

    bindMobileDrawerAndGestures() {
        const menuBtn = document.getElementById('mobile-menu-btn');
        const bottomMoreBtn = document.getElementById('bottom-more-btn');
        const closeBtn = document.getElementById('close-menu-btn');
        const drawer = document.getElementById('mobile-menu-drawer');
        const overlay = document.getElementById('mobile-menu-overlay');
        if (!drawer || !overlay) return;

        const openMenu = () => {
            drawer.classList.add('active');
            overlay.classList.add('active');
            document.body.style.overflow = 'hidden';
        };
        const closeMenu = () => {
            drawer.classList.remove('active');
            overlay.classList.remove('active');
            document.body.style.overflow = '';
        };

        this.closeMobileMenu = closeMenu;

        if (menuBtn) menuBtn.addEventListener('click', openMenu);
        if (bottomMoreBtn) bottomMoreBtn.addEventListener('click', openMenu);
        if (closeBtn) closeBtn.addEventListener('click', closeMenu);
        overlay.addEventListener('click', closeMenu);

        drawer.querySelectorAll('a').forEach(a => {
            a.addEventListener('click', closeMenu);
        });

        // إيماءات السحب باللمس لفتح وإغلاق القائمة الجانبية (متوافقة مع RTL و LTR)
        let touchStartX = 0;
        let touchStartY = 0;
        let edgeSwipeCandidate = false;

        document.addEventListener('touchstart', (e) => {
            if (e.touches.length !== 1) return;
            const t = e.touches[0];
            touchStartX = t.clientX;
            touchStartY = t.clientY;
            const isRTL = document.documentElement.dir === 'rtl';
            const vw = window.innerWidth;
            edgeSwipeCandidate = isRTL ? (touchStartX >= vw - 28) : (touchStartX <= 28);
        }, { passive: true });

        document.addEventListener('touchend', (e) => {
            if (e.changedTouches.length !== 1) return;
            const t = e.changedTouches[0];
            const dx = t.clientX - touchStartX;
            const dy = t.clientY - touchStartY;
            if (Math.abs(dy) > Math.abs(dx) * 0.8) return;

            const isRTL = document.documentElement.dir === 'rtl';
            const isOpen = drawer.classList.contains('active');

            if (!isOpen && edgeSwipeCandidate) {
                if ((isRTL && dx < -50) || (!isRTL && dx > 50)) {
                    openMenu();
                }
            } else if (isOpen) {
                if ((isRTL && dx > 55) || (!isRTL && dx < -55)) {
                    closeMenu();
                }
            }
            edgeSwipeCandidate = false;
        }, { passive: true });
    },

    bindScrollTopButton() {
        const btn = document.getElementById('scroll-top-btn');
        if (!btn) return;
        const toggle = () => {
            btn.classList.toggle('visible', window.scrollY > 320);
        };
        window.addEventListener('scroll', toggle, { passive: true });
        btn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        toggle();
    },

    async loadDynamicSiteConfig() {
        if (typeof Api === 'undefined' || typeof Api.getSiteConfig !== 'function') return;
        try {
            const cfg = await Api.getSiteConfig();
            if (!cfg) return;
            this.siteConfigData = cfg;
            this.applySocialLinks(cfg);
            this.renderSiteBanner();
        } catch {}
    },

    applySocialLinks(cfg) {
        const map = {
            'social-whatsapp': cfg.whatsapp,
            'social-telegram': cfg.telegram,
            'social-instagram': cfg.instagram,
            'social-github': cfg.github,
            'drawer-social-whatsapp': cfg.whatsapp,
            'drawer-social-telegram': cfg.telegram,
            'drawer-social-instagram': cfg.instagram,
            'drawer-social-github': cfg.github
        };
        Object.entries(map).forEach(([id, url]) => {
            const el = document.getElementById(id);
            if (!el) return;
            const isDrawer = id.startsWith('drawer-');
            if (url && String(url).trim()) {
                el.href = String(url).trim();
                el.style.display = isDrawer ? 'inline-flex' : 'flex';
            } else if (!id.endsWith('whatsapp')) {
                el.style.display = 'none';
            }
        });
    },

    renderSiteBanner() {
        const banner = document.getElementById('site-notice-banner');
        const cfg = this.siteConfigData;
        if (!banner || !cfg) return;

        const isActive = cfg.bannerActive === 'true';
        const isAr = !window.I18n || I18n.currentLang === 'ar';
        const text = isAr ? (cfg.bannerAr || cfg.bannerEn) : (cfg.bannerEn || cfg.bannerAr);

        if (isActive && text) {
            banner.innerHTML = `<i data-lucide="bell" style="width:16px;height:16px;flex-shrink:0;"></i> <span></span>`;
            banner.querySelector('span').textContent = text;
            banner.style.display = 'flex';
            if (window.lucide) lucide.createIcons({ root: banner });
        } else {
            banner.style.display = 'none';
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    Layout.inject();
    if (window.lucide) lucide.createIcons();
});
