/**
 * Favorites-page.js - صفحة المفضلة (متوافقة مع SPA وتبديل اللغة)
 */
(function() {
    async function initFavoritesPage() {
        if (!document.getElementById('favorites-list')) return;
        if (typeof I18n !== 'undefined' && !I18n.isLoaded) await I18n.init();
        if (typeof LangSwitcher !== 'undefined') LangSwitcher.init();
        renderFavorites();
    }

    function renderFavorites() {
        const container = document.getElementById('favorites-list');
        const emptyState = document.getElementById('favorites-empty');
        const listContainer = document.getElementById('favorites-list-container');
        if (!container) return;

        const favs = (typeof Favorites !== 'undefined') ? Favorites.getAll() : [];

        if (favs.length === 0) {
            if (emptyState) emptyState.style.display = 'flex';
            if (listContainer) listContainer.style.display = 'none';
            if (window.lucide) lucide.createIcons();
            if (typeof I18n !== 'undefined') I18n.updateDOM();
            return;
        }

        if (emptyState) emptyState.style.display = 'none';
        if (listContainer) listContainer.style.display = 'block';

        container.innerHTML = '';
        const fragment = document.createDocumentFragment();

        favs.forEach(file => {
            const fileItem = document.createElement('div');
            fileItem.className = 'file-item fade-up';

            let fileIcon = 'file-text';
            if (file.storageType === 'external') fileIcon = 'external-link';
            else if (file.fileType === 'photo' || (file.name && file.name.match(/\.(jpg|jpeg|png|webp|gif|svg)$/i))) fileIcon = 'image';
            else if (file.fileType === 'video' || (file.name && file.name.match(/\.(mp4|webm|mov|m4v|mkv|avi)$/i))) fileIcon = 'film';
            else if (file.fileType === 'audio' || (file.name && file.name.match(/\.(mp3|wav|ogg|m4a|aac)$/i))) fileIcon = 'music';
            else if (file.name && file.name.match(/\.(zip|rar|7z|tar|gz)$/i)) fileIcon = 'archive';
            else if (file.name && file.name.match(/\.(ppt|pptx)$/i)) fileIcon = 'presentation';
            else if (file.name && file.name.match(/\.(py|c|cpp|h|js|ts|html|css|java|sql|json|txt|md)$/i)) fileIcon = 'file-code';

            const displayName = (!window.I18n || I18n.currentLang === 'ar') ? (file.displayAr || file.name) : (file.displayEn || file.name);

            fileItem.innerHTML = `
                <div class="file-info">
                    <div class="file-icon-box"><i data-lucide="${fileIcon}"></i></div>
                    <div class="file-details">
                        <h4>${displayName}</h4>
                        <div class="file-meta">
                            <span><i data-lucide="hard-drive" style="width:14px;height:14px;vertical-align:middle;"></i> ${file.sizeFormatted || ''}</span>
                        </div>
                    </div>
                </div>
                <div class="file-actions"></div>
            `;

            const actionsContainer = fileItem.querySelector('.file-actions');
            const safeFileName = file.name || 'file';

            const btnPreview = document.createElement('button');
            btnPreview.className = 'btn-action btn-preview';
            btnPreview.innerHTML = `<i data-lucide="eye"></i> <span>${I18n.t('common.preview')}</span>`;
            btnPreview.addEventListener('click', () => {
                PreviewManager.open(file.previewUrl, file.downloadUrl, safeFileName, file.fileType, safeFileName);
            });

            const btnDownload = document.createElement('button');
            btnDownload.className = 'btn-action btn-download';
            btnDownload.innerHTML = `<i data-lucide="download"></i> <span>${I18n.t('common.download')}</span>`;
            btnDownload.addEventListener('click', () => {
                const downloadUrl = file.downloadUrl || (file.previewUrl ? file.previewUrl.replace('mode=preview', 'mode=download') : '');
                if (downloadUrl) {
                    const a = document.createElement('a');
                    a.href = downloadUrl;
                    a.download = safeFileName;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    if (typeof Toast !== 'undefined') Toast.show('toast.downloading', 'success');
                }
            });

            const btnShare = document.createElement('button');
            btnShare.className = 'btn-action btn-share';
            btnShare.title = (!window.I18n || I18n.currentLang === 'ar') ? 'مشاركة الرابط' : 'Share link';
            btnShare.innerHTML = `<i data-lucide="share-2"></i>`;
            btnShare.addEventListener('click', () => {
                const shareLink = file.downloadUrl || file.previewUrl || window.location.href;
                if (window.PreviewManager) PreviewManager.copyOrShare(shareLink, safeFileName);
            });

            const btnFav = document.createElement('button');
            btnFav.className = 'btn-action btn-fav active';
            btnFav.innerHTML = `<i data-lucide="heart"></i>`;
            btnFav.addEventListener('click', () => {
                Favorites.remove(file.id);
                fileItem.remove();
                if (typeof Toast !== 'undefined') Toast.show('toast.removed_fav', 'info');
                if (Favorites.getAll().length === 0) renderFavorites();
            });

            actionsContainer.appendChild(btnPreview);
            actionsContainer.appendChild(btnDownload);
            actionsContainer.appendChild(btnShare);
            actionsContainer.appendChild(btnFav);
            fragment.appendChild(fileItem);
        });

        container.appendChild(fragment);
        if (window.lucide) lucide.createIcons();
    }

    document.addEventListener('DOMContentLoaded', initFavoritesPage);
    window.addEventListener('spaNavigate', initFavoritesPage);
    window.addEventListener('languageChanged', () => {
        if (document.getElementById('favorites-list')) renderFavorites();
    });
})();
