/**
 * Preview.js - معاينة شاملة (صور، PDF، فيديو، صوت، أكواد ونصوص، يوتيوب/درايف، ومشاركة)
 * بتوافق كامل مع الهاتف وإيماءات اللمس
 */
const PreviewManager = {
    VIDEO_EXTS: new Set(['mp4', 'webm', 'mov', 'm4v', 'ogv', 'mkv', 'avi', '3gp']),
    AUDIO_EXTS: new Set(['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac']),
    IMAGE_EXTS: new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'ico', 'bmp']),
    CODE_EXTS: new Set(['txt', 'md', 'json', 'js', 'ts', 'css', 'html', 'xml', 'csv', 'py', 'c', 'cpp', 'h', 'hpp', 'java', 'kt', 'cs', 'php', 'sql', 'sh', 'yaml', 'yml', 'log']),

    init() {
        if (!document.getElementById('preview-styles')) {
            const style = document.createElement('style');
            style.id = 'preview-styles';
            style.innerHTML = `
                .image-preview-wrapper { position: relative; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; padding: 16px; overflow: auto; touch-action: manipulation; }
                .image-preview-wrapper img { max-width: 100%; max-height: 100%; object-fit: contain; border-radius: var(--radius-md); box-shadow: 0 10px 40px rgba(0,0,0,0.5); transition: transform 0.25s ease; cursor: zoom-in; }
                .image-preview-wrapper img.is-zoomed { max-width: none; max-height: none; transform: scale(1.65); cursor: zoom-out; }
                .pdf-preview-wrapper { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; }
                .pdf-preview-wrapper iframe { flex: 1; width: 100%; height: 100%; border: none; background: #fff; }
                .pdf-mobile-bar { display: none; padding: 10px 14px; background: rgba(15, 23, 42, 0.96); border-top: 1px solid rgba(255,255,255,0.12); gap: 10px; justify-content: center; }
                .media-preview-wrapper { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 20px; gap: 16px; }
                .media-preview-wrapper video { width: 100%; max-width: 980px; max-height: calc(100% - 56px); border-radius: var(--radius-md); background: #000; box-shadow: 0 16px 40px rgba(0,0,0,0.55); }
                .embed-video-box { width: 100%; max-width: 980px; aspect-ratio: 16 / 9; border-radius: var(--radius-md); overflow: hidden; background: #000; box-shadow: 0 16px 40px rgba(0,0,0,0.55); }
                .embed-video-box iframe { width: 100%; height: 100%; border: none; }
                .audio-card-box { width: 100%; max-width: 520px; background: rgba(30, 41, 59, 0.9); border: 1px solid rgba(255,255,255,0.14); border-radius: var(--radius-lg); padding: 28px 24px; text-align: center; color: #fff; display: flex; flex-direction: column; align-items: center; gap: 16px; }
                .audio-card-box audio { width: 100%; }
                .code-preview-wrapper { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; background: #0b1220; color: #e2e8f0; }
                .code-preview-toolbar { display: flex; align-items: center; justify-content: space-between; padding: 10px 16px; background: rgba(15, 23, 42, 0.95); border-bottom: 1px solid rgba(255,255,255,0.1); font-size: 0.85rem; }
                .code-preview-pre { flex: 1; margin: 0; padding: 18px; overflow: auto; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 0.88rem; line-height: 1.65; direction: ltr; text-align: left; white-space: pre-wrap; word-break: break-word; }
                .preview-download-btn {
                    position: absolute; bottom: 24px; left: 24px; background: rgba(30, 64, 175, 0.88); backdrop-filter: blur(10px);
                    border: 1px solid rgba(255, 255, 255, 0.25); border-radius: 50%; width: 50px; height: 50px;
                    display: flex; align-items: center; justify-content: center; color: #fff; cursor: pointer;
                    transition: all 0.25s ease; z-index: 10; text-decoration: none; box-shadow: 0 6px 20px rgba(0,0,0,0.4);
                }
                .preview-download-btn:hover { background: var(--color-primary); transform: scale(1.08); }
                [dir="rtl"] .preview-download-btn { left: auto; right: 24px; }
                .no-preview-box { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; color: white; padding: 24px; text-align: center; }
                @media (max-width: 640px) {
                    #preview-modal .modal-content { max-width: 100vw !important; width: 100vw !important; height: 100dvh !important; border-radius: 0 !important; }
                    .pdf-mobile-bar { display: flex; }
                    .media-preview-wrapper { padding: 10px; }
                }
            `;
            document.head.appendChild(style);
        }

        if (!document.getElementById('preview-modal')) {
            const modal = document.createElement('div');
            modal.id = 'preview-modal';
            modal.className = 'modal-overlay';
            modal.style.zIndex = '1100';
            modal.innerHTML = `
                <div class="modal-content" style="max-width: 95vw; width: 1200px; height: 90vh;">
                    <div class="modal-header" id="preview-drag-header">
                        <h3 id="preview-title">Preview</h3>
                        <div class="modal-header-actions">
                            <button type="button" class="btn-icon" id="preview-share-btn" style="display:none;width:36px;height:36px;" title="مشاركة الرابط"><i data-lucide="share-2"></i></button>
                            <button type="button" class="modal-close" id="preview-close" aria-label="إغلاق"><i data-lucide="x"></i></button>
                        </div>
                    </div>
                    <div class="modal-body" id="preview-body" style="display:flex; align-items:center; justify-content:center; background: rgba(2,6,23,0.95); overflow: hidden; padding: 0;"></div>
                </div>
            `;
            document.body.appendChild(modal);

            document.getElementById('preview-close').addEventListener('click', () => this.close());
            modal.addEventListener('click', (e) => { if (e.target === modal) this.close(); });
            document.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close(); });

            const dragHeader = document.getElementById('preview-drag-header');
            let dragStartY = 0;
            dragHeader.addEventListener('touchstart', (e) => {
                if (e.touches.length === 1) dragStartY = e.touches[0].clientY;
            }, { passive: true });
            dragHeader.addEventListener('touchend', (e) => {
                if (e.changedTouches.length === 1 && (e.changedTouches[0].clientY - dragStartY) > 70) {
                    this.close();
                }
            }, { passive: true });
        }
        if (window.lucide) lucide.createIcons();
    },

    _parseExternalEmbed(url) {
        if (!url || !/^https?:\/\//i.test(url)) return null;
        try {
            const u = new URL(url);
            const host = u.hostname.replace(/^www\./, '').toLowerCase();

            // YouTube
            if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
                let videoId = '';
                if (host === 'youtu.be') videoId = u.pathname.replace('/', '').split('/')[0];
                else if (u.searchParams.get('v')) videoId = u.searchParams.get('v');
                else if (u.pathname.includes('/shorts/')) videoId = u.pathname.split('/shorts/')[1].split('/')[0];
                else if (u.pathname.includes('/embed/')) videoId = u.pathname.split('/embed/')[1].split('/')[0];
                if (videoId) {
                    return { kind: 'iframe', embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0` };
                }
            }

            // Google Drive
            if (host === 'drive.google.com') {
                const m = u.pathname.match(/\/file\/d\/([^/]+)/);
                const id = (m && m[1]) || u.searchParams.get('id');
                if (id) {
                    return { kind: 'iframe', embedUrl: `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview` };
                }
            }

            const ext = (u.pathname.split('.').pop() || '').toLowerCase();
            if (this.VIDEO_EXTS.has(ext)) return { kind: 'video', url };
            if (this.AUDIO_EXTS.has(ext)) return { kind: 'audio', url };
            if (this.IMAGE_EXTS.has(ext)) return { kind: 'image', url };
            return { kind: 'link', url };
        } catch {
            return null;
        }
    },

    _extractExt(previewUrl, fileName, title) {
        if (fileName && fileName.includes('.')) return fileName.split('.').pop().toLowerCase();
        if (previewUrl) {
            try {
                const urlObj = new URL(previewUrl, location.origin);
                const nameParam = urlObj.searchParams.get('name');
                if (nameParam && nameParam.includes('.')) return nameParam.split('.').pop().toLowerCase();
                const pathExt = urlObj.pathname.match(/\.([a-z0-9]{1,10})$/i);
                if (pathExt) return pathExt[1].toLowerCase();
            } catch {
                const match = previewUrl.match(/\.([a-zA-Z0-9]{1,10})(?:[\?#]|$)/);
                if (match) return match[1].toLowerCase();
            }
        }
        if (title && title.includes('.')) return title.split('.').pop().toLowerCase();
        return '';
    },

    async copyOrShare(shareUrl, title) {
        if (!shareUrl) return;
        const isAr = !window.I18n || I18n.currentLang === 'ar';
        if (navigator.share) {
            try {
                await navigator.share({ title: title || 'IT Batch Portal', url: shareUrl });
                return;
            } catch {}
        }
        try {
            await navigator.clipboard.writeText(shareUrl);
            if (window.Toast) Toast.show(isAr ? 'تم نسخ رابط المشاركة!' : 'Share link copied!', 'success');
        } catch {
            window.prompt(isAr ? 'انسخ الرابط:' : 'Copy link:', shareUrl);
        }
    },

    open(previewUrl, downloadUrl, title, fileType = null, fileName = null, shareUrl = null) {
        this.init();
        const modal = document.getElementById('preview-modal');
        const previewBody = document.getElementById('preview-body');
        const titleEl = document.getElementById('preview-title');
        const shareBtn = document.getElementById('preview-share-btn');
        const isAr = !window.I18n || I18n.currentLang === 'ar';

        const safeTitle = title || (isAr ? 'معاينة الملف' : 'File Preview');
        titleEl.textContent = safeTitle;

        if (shareBtn) {
            if (shareUrl) {
                shareBtn.style.display = 'inline-flex';
                shareBtn.onclick = () => this.copyOrShare(shareUrl, safeTitle);
            } else {
                shareBtn.style.display = 'none';
                shareBtn.onclick = null;
            }
        }

        const ext = this._extractExt(previewUrl, fileName, title);
        const directDownloadUrl = downloadUrl || (previewUrl ? previewUrl.replace('mode=preview', 'mode=download') : '');

        // التحقق من الروابط الخارجية (YouTube / Drive / URL)
        const isExternal = previewUrl && /^https?:\/\//i.test(previewUrl) && !previewUrl.includes('/api/download') && !previewUrl.includes('workers.dev');
        if (isExternal) {
            const embed = this._parseExternalEmbed(previewUrl);
            if (embed && embed.kind === 'iframe') {
                previewBody.innerHTML = `
                    <div class="media-preview-wrapper">
                        <div class="embed-video-box">
                            <iframe src="${embed.embedUrl}" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture"></iframe>
                        </div>
                        <a href="${previewUrl}" target="_blank" rel="noopener" class="btn btn-secondary">
                            <i data-lucide="external-link"></i> <span>${isAr ? 'فتح في المصدر الأصلي' : 'Open Original Link'}</span>
                        </a>
                    </div>
                `;
                if (window.lucide) lucide.createIcons();
                modal.classList.add('active');
                document.body.style.overflow = 'hidden';
                return;
            }
            if (embed && embed.kind === 'link') {
                previewBody.innerHTML = `
                    <div class="no-preview-box">
                        <i data-lucide="external-link" style="width: 68px; height: 68px; margin-bottom: 16px; color: var(--color-secondary);"></i>
                        <h3 style="font-size: 1.25rem; margin-bottom: 10px;">${safeTitle}</h3>
                        <p style="color: var(--color-text-muted); margin-bottom: 22px; max-width: 420px;">
                            ${isAr ? 'هذا المحتوى مرتبط برابط خارجي آمن.' : 'This resource is hosted at an external link.'}
                        </p>
                        <a href="${previewUrl}" target="_blank" rel="noopener" class="btn btn-primary">
                            <i data-lucide="external-link"></i> <span>${isAr ? 'فتح الرابط' : 'Open Link'}</span>
                        </a>
                    </div>
                `;
                if (window.lucide) lucide.createIcons();
                modal.classList.add('active');
                document.body.style.overflow = 'hidden';
                return;
            }
        }

        const isPdf = ext === 'pdf';
        const isVideo = this.VIDEO_EXTS.has(ext) || fileType === 'video';
        const isAudio = this.AUDIO_EXTS.has(ext) || fileType === 'audio';
        const isCode = this.CODE_EXTS.has(ext);
        const isImage = !isPdf && !isVideo && !isAudio && !isCode && (this.IMAGE_EXTS.has(ext) || fileType === 'photo');

        if (isImage) {
            previewBody.innerHTML = `
                <div class="image-preview-wrapper">
                    <img id="preview-zoom-img" src="${previewUrl}" alt="" onerror="window.handleImageError(this)">
                    <div class="preview-error-box" style="display:none; flex-direction:column; align-items:center; color:white; text-align:center; padding: 20px; position: absolute;">
                        <i data-lucide="alert-circle" style="width: 56px; height: 56px; margin-bottom: 12px; color: #ef4444;"></i>
                        <h3 style="font-size: 1.25rem; margin-bottom: 8px;">${isAr ? 'تعذر تحميل الصورة' : 'Image failed to load'}</h3>
                    </div>
                    ${directDownloadUrl ? `<a href="${directDownloadUrl}" class="preview-download-btn" title="${isAr ? 'تحميل' : 'Download'}"><i data-lucide="download"></i></a>` : ''}
                </div>
            `;
            const zoomImg = document.getElementById('preview-zoom-img');
            if (zoomImg) zoomImg.addEventListener('click', () => zoomImg.classList.toggle('is-zoomed'));
        } else if (isVideo) {
            previewBody.innerHTML = `
                <div class="media-preview-wrapper">
                    <video id="preview-video-player" controls playsinline preload="metadata" src="${previewUrl}"></video>
                    <div id="preview-video-fallback" style="display:none; color:#fca5a5; text-align:center; font-size:0.9rem;">
                        ${isAr ? 'قد لا يدعم متصفحك تشغيل هذه الصيغة مباشرة؛ يمكنك تحميل الفيديو للمشاهدة على جهازك.' : 'Your browser may not support direct playback of this format; try downloading the video.'}
                    </div>
                    <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center;">
                        ${directDownloadUrl ? `<a href="${directDownloadUrl}" class="btn btn-primary btn-sm"><i data-lucide="download"></i> ${isAr ? 'تحميل الفيديو' : 'Download Video'}</a>` : ''}
                    </div>
                </div>
            `;
            const vid = document.getElementById('preview-video-player');
            if (vid) {
                vid.addEventListener('error', () => {
                    const fb = document.getElementById('preview-video-fallback');
                    if (fb) fb.style.display = 'block';
                });
            }
        } else if (isAudio) {
            previewBody.innerHTML = `
                <div class="media-preview-wrapper">
                    <div class="audio-card-box">
                        <i data-lucide="music" style="width:48px;height:48px;color:var(--color-secondary);"></i>
                        <div style="font-weight:700;font-size:1.05rem;">${safeTitle}</div>
                        <audio controls preload="metadata" src="${previewUrl}"></audio>
                        ${directDownloadUrl ? `<a href="${directDownloadUrl}" class="btn btn-primary btn-sm"><i data-lucide="download"></i> ${isAr ? 'تحميل الملف الصوتي' : 'Download Audio'}</a>` : ''}
                    </div>
                </div>
            `;
        } else if (isPdf) {
            previewBody.innerHTML = `
                <div class="pdf-preview-wrapper">
                    <iframe src="${previewUrl}#toolbar=0" title="${safeTitle}"></iframe>
                    <div class="pdf-mobile-bar">
                        <a href="${previewUrl}" target="_blank" rel="noopener" class="btn btn-secondary" style="flex:1;">
                            <i data-lucide="external-link"></i> ${isAr ? 'فتح في تبويب' : 'Open PDF'}
                        </a>
                        ${directDownloadUrl ? `<a href="${directDownloadUrl}" class="btn btn-primary" style="flex:1;">
                            <i data-lucide="download"></i> ${isAr ? 'تحميل' : 'Download'}
                        </a>` : ''}
                    </div>
                    ${directDownloadUrl ? `<a href="${directDownloadUrl}" class="preview-download-btn" title="${isAr ? 'تحميل' : 'Download'}"><i data-lucide="download"></i></a>` : ''}
                </div>
            `;
        } else if (isCode && previewUrl) {
            previewBody.innerHTML = `
                <div class="code-preview-wrapper">
                    <div class="code-preview-toolbar">
                        <span>.${ext.toUpperCase()}</span>
                        <div style="display:flex;gap:8px;">
                            <button type="button" id="preview-copy-code" class="btn btn-secondary btn-sm"><i data-lucide="copy"></i> ${isAr ? 'نسخ النص' : 'Copy'}</button>
                            ${directDownloadUrl ? `<a href="${directDownloadUrl}" class="btn btn-primary btn-sm"><i data-lucide="download"></i> ${isAr ? 'تحميل' : 'Download'}</a>` : ''}
                        </div>
                    </div>
                    <pre class="code-preview-pre" id="preview-code-content">${isAr ? 'جاري تحميل المحتوى...' : 'Loading content...'}</pre>
                </div>
            `;
            fetch(previewUrl)
                .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
                .then(txt => {
                    const pre = document.getElementById('preview-code-content');
                    if (pre) pre.textContent = txt.slice(0, 350000);
                    const copyBtn = document.getElementById('preview-copy-code');
                    if (copyBtn) {
                        copyBtn.addEventListener('click', async () => {
                            try {
                                await navigator.clipboard.writeText(txt);
                                if (window.Toast) Toast.show('toast.copied', 'success');
                            } catch {}
                        });
                    }
                })
                .catch(() => {
                    const pre = document.getElementById('preview-code-content');
                    if (pre) pre.textContent = isAr ? 'تعذر عرض محتوى الملف مباشرةً. استخدم زر التحميل.' : 'Unable to render text preview. Please download.';
                });
        } else {
            previewBody.innerHTML = `
                <div class="no-preview-box">
                    <i data-lucide="file-text" style="width: 72px; height: 72px; margin-bottom: 16px; color: var(--color-primary);"></i>
                    <h3 style="font-size: 1.3rem; margin-bottom: 10px;">${isAr ? 'لا يمكن معاينة هذه الصيغة مباشرة داخل المتصفح' : 'Direct browser preview is unavailable for this format'}</h3>
                    <p style="color: var(--color-text-muted); margin-bottom: 24px; max-width: 380px;">
                        ${isAr ? 'يمكنك تحميل الملف وفتحه بالتطبيق المناسب على جهازك.' : 'Please download this file to open it with a compatible app.'}
                    </p>
                    ${directDownloadUrl ? `<a href="${directDownloadUrl}" class="btn btn-primary">
                        <i data-lucide="download"></i> <span>${isAr ? 'تحميل الملف' : 'Download File'}</span>
                    </a>` : ''}
                </div>
            `;
        }

        if (window.lucide) lucide.createIcons();
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    },

    close() {
        const modal = document.getElementById('preview-modal');
        const previewBody = document.getElementById('preview-body');
        if (!modal) return;
        modal.querySelectorAll('video, audio').forEach(m => { try { m.pause(); } catch {} });
        modal.classList.remove('active');
        document.body.style.overflow = '';
        setTimeout(() => { if (previewBody) previewBody.innerHTML = ''; }, 250);
    }
};

window.handleImageError = function(imgElement) {
    imgElement.style.display = 'none';
    const errorDiv = imgElement.nextElementSibling;
    if (errorDiv && errorDiv.classList.contains('preview-error-box')) {
        errorDiv.style.display = 'flex';
    }
    if (window.lucide) lucide.createIcons();
};

// ⬇️ الإصلاح: إتاحة PreviewManager على window كما هو الحال مع AdminApi و Toast
window.PreviewManager = PreviewManager;