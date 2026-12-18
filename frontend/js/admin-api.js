/**
 * AdminApi - عميل الاتصال بـ Apps Script ووسيط التخزين على GitHub Releases (Vercel + Worker)
 */
const AdminApi = {
    TOKEN_KEY: 'itp_admin_token',
    USER_KEY: 'itp_admin_user',
    VERCEL_CHUNK_LIMIT: 4 * 1024 * 1024, // 4MB حد آمن لمنصة Vercel (الحد الأقصى 4.5MB)

    getToken() {
        return localStorage.getItem(this.TOKEN_KEY) || '';
    },

    setSession(token, admin) {
        if (token) localStorage.setItem(this.TOKEN_KEY, token);
        if (admin) localStorage.setItem(this.USER_KEY, JSON.stringify(admin));
    },

    clearSession() {
        localStorage.removeItem(this.TOKEN_KEY);
        localStorage.removeItem(this.USER_KEY);
    },

    async getSetupStatus() {
        const res = await fetch(`${APP_CONFIG.API_URL}?action=setupStatus&t=${Date.now()}`);
        return res.json();
    },

    async callGas(action, payload = {}, includeAuth = true) {
        const body = { action, ...payload };
        if (includeAuth && !body.token) {
            body.token = this.getToken();
        }
        const res = await fetch(APP_CONFIG.API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // يتجنب CORS preflight مع Apps Script
            body: JSON.stringify(body),
            redirect: 'follow'
        });
        const json = await res.json();
        if (json && json.code === 'UNAUTHORIZED') {
            this.clearSession();
        }
        return json;
    },

    async uploadToGitHub(file, { permission = 'upload', year = '' } = {}, onProgress = null) {
        const token = this.getToken();
        const useWorkerDirect = file.size > this.VERCEL_CHUNK_LIMIT;
        const primaryUrl = useWorkerDirect ? `${CF_WORKER_URL}?action=upload_github` : '/api/storage';

        const sendXhr = (targetUrl) => new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('POST', targetUrl, true);
            xhr.setRequestHeader('Content-Type', 'application/octet-stream');
            xhr.setRequestHeader('X-Admin-Token', token);
            xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name || 'file.bin'));
            xhr.setRequestHeader('X-Permission', permission);
            xhr.setRequestHeader('X-Year', year || '');

            xhr.upload.onprogress = (e) => {
                if (e.lengthComputable && typeof onProgress === 'function') {
                    onProgress(Math.round((e.loaded / e.total) * 100));
                }
            };
            xhr.onload = () => {
                try {
                    const parsed = JSON.parse(xhr.responseText || '{}');
                    if (xhr.status >= 200 && xhr.status < 300 && parsed.success) {
                        resolve(parsed.data);
                    } else {
                        reject(new Error(parsed.error || `HTTP ${xhr.status}`));
                    }
                } catch {
                    reject(new Error(`Upload failed (${xhr.status})`));
                }
            };
            xhr.onerror = () => reject(new Error('تعذر الاتصال بخادم الرفع'));
            xhr.send(file);
        });

        try {
            return await sendXhr(primaryUrl);
        } catch (err) {
            // إذا فشل المسار الأول وكان الملف ضمن حد Vercel أو Worker متاح، نحاول المسار البديل تلقائياً
            if (!useWorkerDirect && typeof CF_WORKER_URL === 'string' && CF_WORKER_URL) {
                return await sendXhr(`${CF_WORKER_URL}?action=upload_github`);
            }
            throw err;
        }
    },

    async deleteFromGitHub(assetId, { permission = 'delete', year = '' } = {}) {
        if (!assetId) return { success: true, skipped: true };
        const payload = JSON.stringify({
            action: 'delete_github',
            token: this.getToken(),
            assetId: String(assetId),
            permission,
            year
        });

        const tryEndpoint = async (url) => {
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: payload
            });
            return res.json();
        };

        try {
            const res = await tryEndpoint('/api/storage');
            if (res && res.success) return res;
            throw new Error(res?.error || 'Vercel delete failed');
        } catch (primaryErr) {
            if (typeof CF_WORKER_URL === 'string' && CF_WORKER_URL) {
                const fallback = await tryEndpoint(`${CF_WORKER_URL}?action=delete_github`);
                if (fallback && fallback.success) return fallback;
            }
            throw primaryErr;
        }
    },

    async listGitHubAssets({ permission = 'upload', year = '' } = {}) {
        const payload = JSON.stringify({
            action: 'list_github_assets',
            token: this.getToken(),
            permission,
            year
        });

        const tryEndpoint = async (url) => {
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: payload
            });
            return res.json();
        };

        try {
            const res = await tryEndpoint('/api/storage');
            if (res && res.success) return res.data || [];
            throw new Error(res?.error || 'Vercel list assets failed');
        } catch (primaryErr) {
            if (typeof CF_WORKER_URL === 'string' && CF_WORKER_URL) {
                const fallback = await tryEndpoint(`${CF_WORKER_URL}?action=list_github_assets`);
                if (fallback && fallback.success) return fallback.data || [];
            }
            throw primaryErr;
        }
    }
};

window.AdminApi = AdminApi;
