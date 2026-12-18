/**
 * News.js - بوابة الأخبار التفاعلية (تصنيف، بحث، خبر بارز، نافذة قراءة مع تمرير، إعجابات وتعليقات)
 */
(function() {
    let allNewsData = [];
    let filteredNewsData = [];
    let activeFilter = 'all';
    let searchQuery = '';
    let currentReaderIndex = -1;
    let readerBound = false;

    function esc(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function isVideoNews(news) {
        if (!news) return false;
        if (news.fileType === 'video') return true;
        const n = String(news.name || news.previewUrl || '').toLowerCase();
        return /\.(mp4|webm|mov|m4v|mkv|avi)$/i.test(n) || /youtube\.com|youtu\.be|drive\.google\.com/i.test(n);
    }

    function buildNewsShareUrl(newsId) {
        return `${window.location.origin}/news.html?id=${encodeURIComponent(newsId)}`;
    }

    function applyFilterAndSearch() {
        const q = searchQuery.trim().toLowerCase();
        let list = allNewsData.slice();

        if (activeFilter === 'pinned') {
            list = list.filter(n => n.pinned);
        } else if (activeFilter === 'media') {
            list = list.filter(n => n.imageUrl || (n.previewUrl && n.fileType !== 'text'));
        } else if (activeFilter === 'popular') {
            list.sort((a, b) => ((b.likesCount || 0) + (b.commentsCount || 0)) - ((a.likesCount || 0) + (a.commentsCount || 0)));
        }

        if (q) {
            list = list.filter(n =>
                (n.titleAr || '').toLowerCase().includes(q) ||
                (n.titleEn || '').toLowerCase().includes(q) ||
                (n.bodyAr || '').toLowerCase().includes(q) ||
                (n.bodyEn || '').toLowerCase().includes(q)
            );
        }

        filteredNewsData = list;
        renderNewsView();
    }

    function bindToolbar() {
        const pillsWrap = document.getElementById('news-filter-pills');
        const searchInp = document.getElementById('news-search-input');

        if (pillsWrap && pillsWrap.dataset.bound !== '1') {
            pillsWrap.dataset.bound = '1';
            pillsWrap.addEventListener('click', (e) => {
                const btn = e.target.closest('.filter-pill');
                if (!btn) return;
                activeFilter = btn.getAttribute('data-filter') || 'all';
                pillsWrap.querySelectorAll('.filter-pill').forEach(p => p.classList.toggle('active', p === btn));
                applyFilterAndSearch();
            });
        }

        if (searchInp && searchInp.dataset.bound !== '1') {
            searchInp.dataset.bound = '1';
            searchInp.addEventListener('input', () => {
                searchQuery = searchInp.value || '';
                applyFilterAndSearch();
            });
        }
    }

    function bindReaderControls() {
        if (readerBound) return;
        readerBound = true;

        const closeModal = () => {
            const modal = document.getElementById('news-reader-modal');
            const body = document.getElementById('reader-modal-body');
            if (!modal) return;
            modal.querySelectorAll('video, audio').forEach(m => { try { m.pause(); } catch {} });
            modal.classList.remove('active');
            document.body.style.overflow = '';
            setTimeout(() => { if (body) body.innerHTML = ''; }, 200);
            const cleanUrl = new URL(window.location.href);
            cleanUrl.searchParams.delete('id');
            window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search);
        };

        document.addEventListener('click', (e) => {
            const modal = document.getElementById('news-reader-modal');
            if (!modal) return;
            if (e.target.closest('#reader-close-btn') || e.target === modal) {
                closeModal();
            } else if (e.target.closest('#reader-prev-btn')) {
                navigateReader(-1);
            } else if (e.target.closest('#reader-next-btn')) {
                navigateReader(1);
            }
        });

        document.addEventListener('keydown', (e) => {
            const modal = document.getElementById('news-reader-modal');
            if (!modal || !modal.classList.contains('active')) return;
            if (e.key === 'Escape') closeModal();
            if (e.key === 'ArrowRight') navigateReader(document.documentElement.dir === 'rtl' ? -1 : 1);
            if (e.key === 'ArrowLeft') navigateReader(document.documentElement.dir === 'rtl' ? 1 : -1);
        });

        // تمرير أفقي على الهاتف داخل قارئ الخبر للانتقال للخبر التالي/السابق
        let startX = 0;
        let startY = 0;
        document.addEventListener('touchstart', (e) => {
            const shell = e.target.closest('#news-reader-shell');
            if (!shell || e.touches.length !== 1) return;
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
        }, { passive: true });

        document.addEventListener('touchend', (e) => {
            const modal = document.getElementById('news-reader-modal');
            if (!modal || !modal.classList.contains('active') || e.changedTouches.length !== 1) return;
            if (!e.target.closest('#news-reader-shell')) return;
            const dx = e.changedTouches[0].clientX - startX;
            const dy = e.changedTouches[0].clientY - startY;
            if (Math.abs(dx) > 75 && Math.abs(dx) > Math.abs(dy) * 1.4) {
                const isRTL = document.documentElement.dir === 'rtl';
                const step = dx < 0 ? (isRTL ? -1 : 1) : (isRTL ? 1 : -1);
                navigateReader(step);
            }
        }, { passive: true });
    }

    function navigateReader(delta) {
        if (filteredNewsData.length <= 1 || currentReaderIndex < 0) return;
        const nextIdx = (currentReaderIndex + delta + filteredNewsData.length) % filteredNewsData.length;
        openArticleReader(nextIdx);
    }

    async function handleToggleLike(news, btnEl, onUpdated) {
        if (!news || btnEl.dataset.busy === '1') return;
        btnEl.dataset.busy = '1';

        const prevLiked = !!news.likedByMe;
        const prevCount = Number(news.likesCount || 0);
        news.likedByMe = !prevLiked;
        news.likesCount = Math.max(0, prevCount + (news.likedByMe ? 1 : -1));
        if (typeof onUpdated === 'function') onUpdated();

        try {
            const res = await Api.toggleNewsLike(news.id);
            if (res) {
                news.likedByMe = !!res.liked;
                news.likesCount = Number(res.likesCount || 0);
                if (typeof onUpdated === 'function') onUpdated();
            }
        } catch (err) {
            news.likedByMe = prevLiked;
            news.likesCount = prevCount;
            if (typeof onUpdated === 'function') onUpdated();
            if (window.Toast) Toast.show(err.message || 'تعذر تسجيل الإعجاب', 'error');
        } finally {
            btnEl.dataset.busy = '0';
        }
    }

    function renderMediaBadgeHtml(news, isAr) {
        if (isVideoNews(news)) {
            return `<span class="news-media-badge"><i data-lucide="play-circle" style="width:13px;height:13px;"></i> ${isAr ? 'فيديو' : 'Video'}</span>`;
        }
        if (news.imageUrl) {
            return `<span class="news-media-badge"><i data-lucide="image" style="width:13px;height:13px;"></i> ${isAr ? 'صورة' : 'Photo'}</span>`;
        }
        if (news.previewUrl && news.fileType !== 'text') {
            return `<span class="news-media-badge"><i data-lucide="paperclip" style="width:13px;height:13px;"></i> ${isAr ? 'مرفق' : 'Attachment'}</span>`;
        }
        return '';
    }

    function buildCardMediaHtml(news, isAr) {
        const badge = renderMediaBadgeHtml(news, isAr);
        if (news.imageUrl) {
            return `
                <div class="news-card-media">
                    ${badge}
                    <img class="cover-blur" src="${esc(news.imageUrl)}" alt="" aria-hidden="true">
                    <img class="cover-main" src="${esc(news.imageUrl)}" alt="${esc(news.titleAr)}" onerror="this.closest('.news-card-media').style.display='none'">
                </div>
            `;
        }
        if (isVideoNews(news)) {
            return `
                <div class="news-card-media">
                    ${badge}
                    <div style="text-align:center;color:var(--color-secondary);">
                        <i data-lucide="play-circle" style="width:46px;height:46px;"></i>
                        <div style="font-size:0.84rem;margin-top:6px;color:var(--color-text-muted);">${isAr ? 'انقر للمشاهدة والقراءة' : 'Click to watch & read'}</div>
                    </div>
                </div>
            `;
        }
        if (news.previewUrl && news.fileType !== 'text') {
            return `
                <div class="news-card-media" style="height:120px;">
                    ${badge}
                    <div style="text-align:center;color:var(--color-primary);">
                        <i data-lucide="file-text" style="width:36px;height:36px;"></i>
                        <div style="font-size:0.82rem;margin-top:4px;color:var(--color-text-muted);">${esc(news.name || (isAr ? 'مرفق' : 'File'))}</div>
                    </div>
                </div>
            `;
        }
        return '';
    }

    function renderNewsView() {
        const featuredSlot = document.getElementById('news-featured-slot');
        const grid = document.getElementById('news-grid');
        if (!grid) return;

        const isAr = !window.I18n || I18n.currentLang === 'ar';

        if (!filteredNewsData || filteredNewsData.length === 0) {
            if (featuredSlot) featuredSlot.innerHTML = '';
            grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:48px 20px;color:var(--color-text-muted);">
                <i data-lucide="newspaper" style="width:48px;height:48px;margin-bottom:14px;"></i>
                <p>${isAr ? 'لا توجد أخبار مطابقة حالياً' : 'No matching news found'}</p>
            </div>`;
            if (window.lucide) lucide.createIcons();
            return;
        }

        // عرض أول خبر كخبر رئيسي بارز في وضع الفرز الافتراضي أو المثبت إذا لم يكن هناك بحث ضيق
        const showFeatured = !searchQuery.trim() && filteredNewsData.length >= 2;
        const gridItems = showFeatured ? filteredNewsData.slice(1) : filteredNewsData;

        if (featuredSlot) {
            if (showFeatured) {
                const feat = filteredNewsData[0];
                const title = isAr ? (feat.titleAr || feat.titleEn) : (feat.titleEn || feat.titleAr);
                const body = isAr ? (feat.bodyAr || feat.bodyEn) : (feat.bodyEn || feat.bodyAr);
                const hasMedia = feat.imageUrl || isVideoNews(feat);

                featuredSlot.innerHTML = `
                    <article class="card card-hover news-featured-card fade-up" data-idx="0">
                        <div class="news-featured-media">
                            ${renderMediaBadgeHtml(feat, isAr)}
                            ${feat.imageUrl
                                ? `<img class="cover-img" src="${esc(feat.imageUrl)}" alt="${esc(title)}" onerror="this.style.display='none'">`
                                : (hasMedia
                                    ? `<div style="text-align:center;color:var(--color-secondary);padding:24px;"><i data-lucide="play-circle" style="width:56px;height:56px;"></i><p style="margin-top:8px;color:var(--color-text-muted);">${isAr ? 'محتوى مرئي — انقر للعرض' : 'Video Story — Click to open'}</p></div>`
                                    : `<div style="text-align:center;color:var(--color-primary);padding:24px;"><i data-lucide="newspaper" style="width:56px;height:56px;"></i></div>`)}
                        </div>
                        <div class="news-featured-body">
                            <div>
                                <div class="news-meta">
                                    <div style="display:flex;gap:6px;align-items:center;">
                                        <span class="badge badge-primary">${isAr ? 'أبرز الأخبار' : 'Featured'}</span>
                                        ${feat.pinned ? `<span class="badge badge-gold"><i data-lucide="pin" style="width:12px;height:12px;"></i> ${I18n.t('common.pinned')}</span>` : ''}
                                    </div>
                                    <span><i data-lucide="calendar" style="width:14px;height:14px;vertical-align:middle;"></i> ${esc(feat.date || '')}</span>
                                </div>
                                <h2>${esc(title)}</h2>
                                ${body ? `<p class="news-featured-excerpt">${esc(body)}</p>` : ''}
                            </div>
                            <div class="news-engagement-bar">
                                <div class="news-stats-group">
                                    <button type="button" class="news-like-btn ${feat.likedByMe ? 'liked' : ''}" data-like-idx="0">
                                        <i data-lucide="heart"></i> <span>${feat.likesCount || 0}</span>
                                    </button>
                                    <span class="news-comment-chip"><i data-lucide="message-circle"></i> <span>${feat.commentsCount || 0}</span></span>
                                </div>
                                <span style="color:var(--color-secondary);font-weight:700;font-size:0.9rem;">${isAr ? 'قراءة التفاصيل ←' : 'Read Story →'}</span>
                            </div>
                        </div>
                    </article>
                `;

                const featCard = featuredSlot.querySelector('.news-featured-card');
                const featLike = featuredSlot.querySelector('[data-like-idx="0"]');
                if (featLike) {
                    featLike.addEventListener('click', (e) => {
                        e.stopPropagation();
                        handleToggleLike(feat, featLike, () => renderNewsView());
                    });
                }
                if (featCard) {
                    featCard.addEventListener('click', () => openArticleReader(0));
                }
            } else {
                featuredSlot.innerHTML = '';
            }
        }

        grid.innerHTML = '';
        const offset = showFeatured ? 1 : 0;

        gridItems.forEach((news, localIdx) => {
            const realIdx = localIdx + offset;
            const title = isAr ? (news.titleAr || news.titleEn) : (news.titleEn || news.titleAr);
            const body = isAr ? (news.bodyAr || news.bodyEn) : (news.bodyEn || news.bodyAr);
            const pinnedHtml = news.pinned ? `<span class="badge badge-gold"><i data-lucide="pin" style="width:12px;height:12px;"></i> ${I18n.t('common.pinned')}</span>` : '';

            const card = document.createElement('article');
            card.className = 'card card-hover news-card fade-up';
            card.innerHTML = `
                ${buildCardMediaHtml(news, isAr)}
                <div class="news-body">
                    <div class="news-meta">
                        <div>${pinnedHtml}</div>
                        <span><i data-lucide="calendar" style="width:14px;height:14px;vertical-align:middle;"></i> ${esc(news.date || '')}</span>
                    </div>
                    <h3>${esc(title)}</h3>
                    ${body ? `<p class="news-excerpt">${esc(body)}</p>` : ''}
                    <div class="news-engagement-bar">
                        <div class="news-stats-group">
                            <button type="button" class="news-like-btn ${news.likedByMe ? 'liked' : ''}" data-like-idx="${realIdx}">
                                <i data-lucide="heart"></i> <span>${news.likesCount || 0}</span>
                            </button>
                            ${news.allowComments !== false ? `<span class="news-comment-chip"><i data-lucide="message-circle"></i> <span>${news.commentsCount || 0}</span></span>` : ''}
                        </div>
                        <span style="color:var(--color-primary);font-size:0.86rem;font-weight:700;">${isAr ? 'اقرأ المزيد ←' : 'Read →'}</span>
                    </div>
                </div>
            `;

            const likeBtn = card.querySelector('.news-like-btn');
            if (likeBtn) {
                likeBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    handleToggleLike(news, likeBtn, () => renderNewsView());
                });
            }
            card.addEventListener('click', () => openArticleReader(realIdx));
            grid.appendChild(card);
        });

        if (window.lucide) lucide.createIcons();
    }

    function renderReaderHeroMedia(news, isAr) {
        if (!news.previewUrl && !news.imageUrl) return '';
        if (news.imageUrl) {
            return `<div class="article-hero-media"><img src="${esc(news.imageUrl)}" alt="${esc(news.titleAr)}" style="cursor:zoom-in;" id="reader-zoom-cover"></div>`;
        }
        if (news.storageType === 'external' && typeof PreviewManager !== 'undefined') {
            const embed = PreviewManager._parseExternalEmbed(news.previewUrl);
            if (embed && embed.kind === 'iframe') {
                return `<div class="article-hero-media"><iframe src="${esc(embed.embedUrl)}" allowfullscreen allow="autoplay; encrypted-media"></iframe></div>`;
            }
        }
        if (isVideoNews(news)) {
            return `<div class="article-hero-media"><video controls playsinline preload="metadata" src="${esc(news.previewUrl)}"></video></div>`;
        }
        return `
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
                <button type="button" id="reader-open-attach" class="btn btn-secondary btn-sm"><i data-lucide="paperclip"></i> ${isAr ? 'معاينة المرفق' : 'Preview Attachment'}</button>
                ${news.downloadUrl ? `<a href="${esc(news.downloadUrl)}" class="btn btn-primary btn-sm"><i data-lucide="download"></i> ${isAr ? 'تحميل المرفق' : 'Download'}</a>` : ''}
            </div>
        `;
    }

    async function openArticleReader(idx) {
        const news = filteredNewsData[idx];
        if (!news) return;
        currentReaderIndex = idx;

        const modal = document.getElementById('news-reader-modal');
        const bodyEl = document.getElementById('reader-modal-body');
        const headerTitle = document.getElementById('reader-modal-header-title');
        const shareBtn = document.getElementById('reader-share-btn');
        const prevBtn = document.getElementById('reader-prev-btn');
        const nextBtn = document.getElementById('reader-next-btn');
        if (!modal || !bodyEl) return;

        const isAr = !window.I18n || I18n.currentLang === 'ar';
        const title = isAr ? (news.titleAr || news.titleEn) : (news.titleEn || news.titleAr);
        const body = isAr ? (news.bodyAr || news.bodyEn) : (news.bodyEn || news.bodyAr);

        if (headerTitle) headerTitle.textContent = title || (isAr ? 'تفاصيل الخبر' : 'News Story');
        if (prevBtn) prevBtn.style.visibility = filteredNewsData.length > 1 ? 'visible' : 'hidden';
        if (nextBtn) nextBtn.style.visibility = filteredNewsData.length > 1 ? 'visible' : 'hidden';
        if (shareBtn) {
            shareBtn.onclick = () => PreviewManager.copyOrShare(buildNewsShareUrl(news.id), title);
        }

        const savedAuthor = localStorage.getItem('itp_comment_author') || '';
        const commentsAllowed = news.allowComments !== false;

        bodyEl.innerHTML = `
            ${renderReaderHeroMedia(news, isAr)}
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:0.86rem;color:var(--color-text-muted);">
                <div style="display:flex;gap:8px;align-items:center;">
                    ${news.pinned ? `<span class="badge badge-gold"><i data-lucide="pin" style="width:12px;height:12px;"></i> ${I18n.t('common.pinned')}</span>` : ''}
                    <span class="badge badge-primary">${isAr ? 'أخبار الدفعة' : 'Batch News'}</span>
                </div>
                <span><i data-lucide="calendar" style="width:14px;height:14px;vertical-align:middle;"></i> ${esc(news.date || '')}</span>
            </div>
            <h2 class="article-full-title">${esc(title)}</h2>
            ${body ? `<div class="article-full-text">${esc(body)}</div>` : ''}
            <div class="article-actions-row">
                <button type="button" id="reader-like-btn" class="news-like-btn ${news.likedByMe ? 'liked' : ''}" style="padding:8px 16px;font-size:0.92rem;">
                    <i data-lucide="heart"></i>
                    <span>${news.likedByMe ? (isAr ? 'أعجبني' : 'Liked') : (isAr ? 'إعجاب' : 'Like')}</span>
                    <strong>(${news.likesCount || 0})</strong>
                </button>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    ${news.downloadUrl && news.storageType !== 'external' ? `<a href="${esc(news.downloadUrl)}" class="btn btn-secondary btn-sm"><i data-lucide="download"></i> ${isAr ? 'تحميل المرفق' : 'Download'}</a>` : ''}
                    <button type="button" id="reader-copy-link" class="btn btn-secondary btn-sm"><i data-lucide="share-2"></i> ${isAr ? 'مشاركة الخبر' : 'Share'}</button>
                </div>
            </div>
            <section class="comments-section" id="reader-comments-section">
                <h4><i data-lucide="message-circle"></i> <span>${isAr ? 'التعليقات' : 'Comments'} (${news.commentsCount || 0})</span></h4>
                ${commentsAllowed ? `
                    <form id="reader-comment-form" class="comment-form-card">
                        <input type="text" id="comment-author-inp" value="${esc(savedAuthor)}" placeholder="${isAr ? 'اسمك (مثال: أحمد علي)' : 'Your name'}" maxlength="50" required>
                        <textarea id="comment-text-inp" rows="2" placeholder="${isAr ? 'أضف تعليقاً أو استفساراً حول الخبر...' : 'Write a comment...'}" maxlength="600" required></textarea>
                        <div style="display:flex;justify-content:flex-end;">
                            <button type="submit" id="comment-submit-btn" class="btn btn-primary btn-sm"><i data-lucide="send"></i> ${isAr ? 'نشر التعليق' : 'Post Comment'}</button>
                        </div>
                    </form>
                ` : `<p class="text-muted" style="font-size:0.88rem;">${isAr ? 'تم إغلاق التعليقات على هذا الخبر من قِبل الإدارة.' : 'Comments are disabled for this post.'}</p>`}
                <div class="comments-list" id="reader-comments-list">
                    <p class="text-muted" style="font-size:0.88rem;">${isAr ? 'جاري تحميل التعليقات...' : 'Loading comments...'}</p>
                </div>
            </section>
        `;

        const zoomImg = document.getElementById('reader-zoom-cover');
        if (zoomImg) {
            zoomImg.addEventListener('click', () => PreviewManager.open(news.imageUrl, news.downloadUrl, title, 'photo', news.name));
        }
        const attachBtn = document.getElementById('reader-open-attach');
        if (attachBtn) {
            attachBtn.addEventListener('click', () => PreviewManager.open(news.previewUrl, news.downloadUrl, title, news.fileType, news.name));
        }
        const copyBtn = document.getElementById('reader-copy-link');
        if (copyBtn) {
            copyBtn.addEventListener('click', () => PreviewManager.copyOrShare(buildNewsShareUrl(news.id), title));
        }

        const readerLikeBtn = document.getElementById('reader-like-btn');
        if (readerLikeBtn) {
            readerLikeBtn.addEventListener('click', () => {
                handleToggleLike(news, readerLikeBtn, () => {
                    readerLikeBtn.classList.toggle('liked', !!news.likedByMe);
                    readerLikeBtn.querySelector('span').textContent = news.likedByMe ? (isAr ? 'أعجبني' : 'Liked') : (isAr ? 'إعجاب' : 'Like');
                    readerLikeBtn.querySelector('strong').textContent = `(${news.likesCount || 0})`;
                    renderNewsView();
                });
            });
        }

        const form = document.getElementById('reader-comment-form');
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const authorInp = document.getElementById('comment-author-inp');
                const textInp = document.getElementById('comment-text-inp');
                const submitBtn = document.getElementById('comment-submit-btn');
                const authorName = authorInp.value.trim();
                const text = textInp.value.trim();
                if (!authorName || !text) return;

                submitBtn.disabled = true;
                try {
                    const res = await Api.addNewsComment(news.id, authorName, text);
                    localStorage.setItem('itp_comment_author', authorName);
                    textInp.value = '';
                    news.commentsCount = res.commentsCount || ((news.commentsCount || 0) + 1);
                    if (window.Toast) Toast.show(isAr ? 'تم نشر تعليقك بنجاح' : 'Comment posted!', 'success');
                    await loadReaderComments(news);
                    renderNewsView();
                } catch (err) {
                    if (window.Toast) Toast.show(err.message || 'تعذر نشر التعليق', 'error');
                } finally {
                    submitBtn.disabled = false;
                }
            });
        }

        const u = new URL(window.location.href);
        u.searchParams.set('id', news.id);
        window.history.replaceState({}, '', u.pathname + u.search);

        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
        if (window.lucide) lucide.createIcons();

        await loadReaderComments(news);
    }

    async function loadReaderComments(news) {
        const listEl = document.getElementById('reader-comments-list');
        const headingEl = document.querySelector('#reader-comments-section h4 span');
        if (!listEl) return;
        const isAr = !window.I18n || I18n.currentLang === 'ar';

        try {
            const comments = await Api.getNewsComments(news.id);
            const items = Array.isArray(comments) ? comments : [];
            news.commentsCount = items.length;
            if (headingEl) headingEl.textContent = `${isAr ? 'التعليقات' : 'Comments'} (${items.length})`;

            if (items.length === 0) {
                listEl.innerHTML = `<p class="text-muted" style="font-size:0.88rem;">${isAr ? 'لا توجد تعليقات بعد. كن أول من يعلق!' : 'No comments yet. Be the first!'}</p>`;
                return;
            }

            listEl.innerHTML = items.map(c => {
                const initial = String(c.authorName || 'ط').trim().charAt(0).toUpperCase();
                const dt = c.createdAt ? new Date(c.createdAt).toLocaleDateString(isAr ? 'ar-YE' : 'en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
                return `
                    <div class="comment-item">
                        <div class="comment-avatar">${esc(initial)}</div>
                        <div class="comment-content">
                            <div class="comment-head">
                                <span class="comment-author">${esc(c.authorName)}</span>
                                <span class="comment-time">${esc(dt)}</span>
                            </div>
                            <div class="comment-text">${esc(c.text)}</div>
                        </div>
                    </div>
                `;
            }).join('');
        } catch {
            listEl.innerHTML = `<p class="text-muted" style="font-size:0.88rem;">${isAr ? 'تعذر تحميل التعليقات' : 'Failed to load comments'}</p>`;
        }
    }

    async function initNewsPage() {
        const grid = document.getElementById('news-grid');
        if (!grid) return;

        if (window.ErrorHandler) ErrorHandler.init();
        if (window.I18n && !I18n.isLoaded) await I18n.init();
        if (window.LangSwitcher) LangSwitcher.init();

        bindToolbar();
        bindReaderControls();

        grid.innerHTML = `<div class="skeleton" style="height:240px;"></div><div class="skeleton" style="height:240px;"></div><div class="skeleton" style="height:240px;"></div>`;
        const data = await Api.getNews(false);
        allNewsData = Array.isArray(data) ? data : [];
        applyFilterAndSearch();

        const params = new URLSearchParams(window.location.search);
        const deepId = params.get('id');
        if (deepId) {
            const foundIdx = filteredNewsData.findIndex(n => String(n.id) === String(deepId));
            if (foundIdx >= 0) openArticleReader(foundIdx);
        }
    }

    document.addEventListener('DOMContentLoaded', initNewsPage);
    window.addEventListener('spaNavigate', initNewsPage);
    window.addEventListener('languageChanged', () => {
        if (!document.getElementById('news-grid')) return;
        renderNewsView();
    });
})();
