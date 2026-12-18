/**
 * Preview.js - معاينة الصور وملفات PDF بتوافق كامل مع الهاتف وإيماءات اللمس
 */
const PreviewManager = {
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
                .preview-download-btn {
                    position: absolute; bottom: 24px; left: 24px; background: rgba(30, 64, 175, 0.85); backdrop-filter: blur(10px);
                    border: 1px solid rgba(255, 255, 255, 0.25); border-radius: 50%; width: 52px; height: 52px;
                    display: flex; align-items: center; justify-content: center; color: #fff; cursor: pointer;
                    transition: all 0.25s ease; z-index: 10; text-decoration: none; box-shadow: 0 6px 20px rgba(0,0,0,0.4);
                }
                .preview-download-btn:hover { background: var(--color-primary); transform: scale(1.08); }
                [dir="rtl"] .preview-download-btn { left: auto; right: 24px; }
                .no-preview-box { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; color: white; padding: 24px; text-align: center; }
                @media (max-width: 640px) {
                    #preview-modal .modal-content { max-width: 100vw !important; width: 100vw !important; height: 100dvh !important; border-radius: 0 !important; }
                    .pdf-mobile-bar { display: flex; }
                }
            `;
            document.head.appendChild(style);
        }

        if (!document.getElementById('preview-modal')) {
            const modal = document.createElement('div');
            modal.id = 'preview-modal';
            modal.className = 'modal-overlay';
            modal.innerHTML = `
                <div class="modal-content" style="max-width: 95vw; width: 1200px; height: 90vh;">
                    <div class="modal-header" id="preview-drag-header">
                        <h3 id="preview-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Preview</h3>
                        <button class="modal-close" id="preview-close" aria-label="إغلاق"><i data-lucide="x"></i></button>
                    </div>
                    <div class="modal-body" id="preview-body" style="display:flex; align-items:center; justify-content:center; background: rgba(2,6,23,0.94); overflow: hidden; padding: 0;"></div>
                </div>
            `;
            document.body.appendChild(modal);

            document.getElementById('preview-close').addEventListener('click', () => this.close());
            modal.addEventListener('click', (e) => { if (e.target === modal) this.close(); });
            document.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close(); });

            // إيماءة السحب لأسفل على شريط العنوان لإغلاق المعاينة في الهاتف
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

    open(previewUrl, downloadUrl, title, fileType = null, fileName = null) {
        this.init();
        const modal = document.getElementById('preview-modal');
        const previewBody = document.getElementById('preview-body');
        const titleEl = document.getElementById('preview-title');
        const isAr = !window.I18n || I18n.currentLang === 'ar';

        const safeTitle = title || (isAr ? 'معاينة الملف' : 'File Preview');
        titleEl.textContent = safeTitle;

        let ext = '';
        if (fileName && fileName.includes('.')) {
            ext = fileName.split('.').pop().toLowerCase();
        } else if (previewUrl) {
            try {
                const urlObj = new URL(previewUrl, location.origin);
                const nameParam = urlObj.searchParams.get('name');
                if (nameParam && nameParam.includes('.')) ext = nameParam.split('.').pop().toLowerCase();
            } catch {
                const match = previewUrl.match(/\.([a-zA-Z0-9]+)(?:[\?#]|$)/);
                if (match) ext = match[1].toLowerCase();
            }
        }
        if (!ext && title && title.includes('.')) ext = title.split('.').pop().toLowerCase();

        const isPdf = ext === 'pdf';
        const isImage = !isPdf && (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext) || fileType === 'photo');
        const directDownloadUrl = downloadUrl || (previewUrl ? previewUrl.replace('mode=preview', 'mode=download') : '');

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
            if (zoomImg) {
                zoomImg.addEventListener('click', () => zoomImg.classList.toggle('is-zoomed'));
            }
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
        } else {
            previewBody.innerHTML = `
                <div class="no-preview-box">
                    <i data-lucide="file-text" style="width: 72px; height: 72px; margin-bottom: 16px; color: var(--color-primary);"></i>
                    <h3 style="font-size: 1.3rem; margin-bottom: 10px;">${isAr ? 'لا يمكن معاينة هذا الملف مباشرة' : 'Direct preview is unavailable for this format'}</h3>
                    <p style="color: var(--color-text-muted); margin-bottom: 24px; max-width: 360px;">
                        ${isAr ? 'هذا النوع من الملفات يحتاج إلى تحميله لفتحه على جهازك.' : 'Please download this file to open it on your device.'}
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
