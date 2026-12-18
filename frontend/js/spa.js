/**
 * Spa.js - التنقل الداخلي السريع بدون إعادة تحميل الصفحة
 * يدعم انتظار تحميل السكربتات قبل إطلاق spaNavigate وتنظيف المؤقتات
 */
const SpaRouter = {
    isNavigating: false,

    init() {
        document.body.addEventListener('click', (e) => {
            const link = e.target.closest('a');
            if (!link) return;
            const href = link.getAttribute('href');
            if (!href ||
                href.startsWith('http') ||
                href.startsWith('#') ||
                href.startsWith('mailto:') ||
                href.startsWith('tel:') ||
                link.getAttribute('target') === '_blank' ||
                link.hasAttribute('download')) {
                return;
            }

            // لوحة الإدارة و admin-upload يتم فتحهما بتحميل مستقل لضمان عزل حالة الجلسة والستايل
            const cleanTarget = href.split('?')[0].split('/').pop();
            if (cleanTarget === 'admin.html' || cleanTarget === 'admin-upload.html') {
                return;
            }

            e.preventDefault();
            this.navigate(href);
        });

        window.addEventListener('popstate', () => {
            this.navigate(location.pathname + location.search, false);
        });
    },

    async navigate(url, pushState = true) {
        if (this.isNavigating) return;
        this.isNavigating = true;

        try {
            if (window.Layout && typeof Layout.closeMobileMenu === 'function') {
                Layout.closeMobileMenu();
            }
            if (window.Ui && typeof Ui.cleanupNewsSlider === 'function') {
                Ui.cleanupNewsSlider();
            }

            document.body.style.opacity = '0.6';
            document.body.style.transition = 'opacity 0.16s ease';

            const response = await fetch(url);
            if (!response.ok) throw new Error('Network error');
            const htmlText = await response.text();
            const doc = new DOMParser().parseFromString(htmlText, 'text/html');

            const newMain = doc.querySelector('main');
            if (!newMain) { window.location.href = url; return; }

            const currentMain = document.querySelector('main');
            if (currentMain) {
                currentMain.innerHTML = newMain.innerHTML;
                currentMain.className = newMain.className;
                currentMain.setAttribute('style', newMain.getAttribute('style') || '');
            }

            if (doc.title) document.title = doc.title;
            if (pushState) history.pushState({}, '', url);
            this.updateActiveLinks(url);

            this.loadPageStyles(doc);
            await this.loadPageScripts(doc);

            if (window.I18n) I18n.updateDOM();
            if (window.lucide) lucide.createIcons();

            window.dispatchEvent(new CustomEvent('spaNavigate', { detail: { url } }));
            window.scrollTo({ top: 0, behavior: 'instant' });
            document.body.style.opacity = '1';
        } catch (error) {
            console.error('SPA Navigation failed:', error);
            window.location.href = url;
            document.body.style.opacity = '1';
        } finally {
            this.isNavigating = false;
        }
    },

    updateActiveLinks(url) {
        const path = new URL(url, location.origin).pathname.split('/').pop() || 'index.html';
        document.querySelectorAll('.nav-link, .mobile-nav-link, .bottom-nav-link').forEach(link => {
            const href = link.getAttribute('href');
            if (!href) return;
            link.classList.remove('active');
            const linkPath = href.split('?')[0];
            const isMatch = linkPath === path ||
                (path === 'index.html' && linkPath === '/') ||
                (path === 'files.html' && linkPath === 'materials.html') ||
                (path === 'schedule.html' && linkPath === 'services.html' && link.classList.contains('nav-link'));
            if (isMatch) link.classList.add('active');
        });
    },

    loadPageStyles(doc) {
        const links = Array.from(doc.querySelectorAll('link[rel="stylesheet"][href]'));
        const existingBaseHrefs = new Set(
            Array.from(document.querySelectorAll('link[rel="stylesheet"][href]')).map(l => l.getAttribute('href').split('?')[0])
        );
        for (const link of links) {
            const href = link.getAttribute('href');
            const baseHref = href.split('?')[0];
            if (existingBaseHrefs.has(baseHref)) continue;
            existingBaseHrefs.add(baseHref);
            const newLink = document.createElement('link');
            newLink.rel = 'stylesheet';
            newLink.href = href;
            document.head.appendChild(newLink);
        }
    },

    async loadPageScripts(doc) {
        const scripts = Array.from(doc.querySelectorAll('script[src]'));
        const existingBaseSrcs = new Set(
            Array.from(document.querySelectorAll('script[src]')).map(s => s.getAttribute('src').split('?')[0])
        );

        for (const script of scripts) {
            const scriptSrc = script.getAttribute('src');
            const baseSrc = scriptSrc.split('?')[0];
            if (existingBaseSrcs.has(baseSrc)) continue;

            existingBaseSrcs.add(baseSrc);
            await new Promise((resolve) => {
                const newScript = document.createElement('script');
                newScript.src = scriptSrc;
                newScript.async = false;
                newScript.onload = resolve;
                newScript.onerror = resolve;
                document.body.appendChild(newScript);
            });
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    SpaRouter.init();
});
