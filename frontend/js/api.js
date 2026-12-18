const Api = {
    sessionCache: new Map(),

    clearSessionCache() {
        this.sessionCache.clear();
    },

    getDeviceId() {
        try {
            let id = localStorage.getItem('itp_device_id');
            if (!id || id.length < 8) {
                id = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
                localStorage.setItem('itp_device_id', id);
            }
            return id;
        } catch {
            return 'dev_guest_' + Math.random().toString(36).slice(2, 10);
        }
    },

    invalidateNewsCache() {
        for (const key of Array.from(this.sessionCache.keys())) {
            if (key.startsWith('news_')) this.sessionCache.delete(key);
        }
        try {
            Object.keys(localStorage).forEach(k => {
                if (k.includes('news_')) localStorage.removeItem(k);
            });
        } catch {}
    },

    async fetchData(action, params = {}, forceRefresh = false) {
        const cacheKey = `${action}_${JSON.stringify(params)}`;

        if (!forceRefresh) {
            if (this.sessionCache.has(cacheKey)) {
                return this.sessionCache.get(cacheKey);
            }
            if (APP_CONFIG.CLIENT_CACHE_TTL_MINUTES > 0) {
                const cachedData = CacheManager.get(cacheKey);
                if (cachedData) {
                    this.sessionCache.set(cacheKey, cachedData);
                    return cachedData;
                }
            }
        }

        const url = new URL(APP_CONFIG.API_URL);
        url.searchParams.append('action', action);
        if (forceRefresh) url.searchParams.append('t', Date.now());

        Object.keys(params).forEach(key => url.searchParams.append(key, params[key]));

        try {
            const response = await fetch(url.toString());
            if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
            const json = await response.json();
            const isSuccess = json.success === true || json.status === 'ok';

            if (!isSuccess) {
                let errMsg = 'Unknown API error';
                if (typeof json.error === 'string') errMsg = json.error;
                else if (json.error && json.error.messageAr) errMsg = json.error.messageAr;
                throw new Error(errMsg);
            }

            const data = json.data;
            this.sessionCache.set(cacheKey, data);
            if (APP_CONFIG.CLIENT_CACHE_TTL_MINUTES > 0) CacheManager.set(cacheKey, data);
            return data;
        } catch (error) {
            return ErrorHandler.handleApiError(error);
        }
    },

    async postAction(action, payload = {}) {
        const res = await fetch(APP_CONFIG.API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action, ...payload }),
            redirect: 'follow'
        });
        const json = await res.json();
        if (!json || json.success !== true) {
            throw new Error(json?.error || 'Request failed');
        }
        return json.data;
    },

    async getYears(forceRefresh = false) { return this.fetchData('listYears', {}, forceRefresh); },
    async getTerms(year, forceRefresh = false) { return this.fetchData('listTerms', { year }, forceRefresh); },
    async getSubjects(year, term, forceRefresh = false) { return this.fetchData('listSubjects', { year, term }, forceRefresh); },
    async getFiles(year, term, subject, forceRefresh = false) { return this.fetchData('listFiles', { year, term, subject }, forceRefresh); },
    async getNews(forceRefresh = false) { return this.fetchData('news', { deviceId: this.getDeviceId() }, forceRefresh); },
    async getAnnouncements(forceRefresh = false) { return this.fetchData('announcements', {}, forceRefresh); },
    async getNewsImages(forceRefresh = false) { return this.fetchData('getImages', {}, forceRefresh); },
    async getRecentUpdates(since = 0, forceRefresh = true) { return this.fetchData('recentUpdates', { since }, forceRefresh); },
    async getSchedule(year, term, forceRefresh = false) { return this.fetchData('getSchedule', { year, term }, forceRefresh); },
    async getSiteConfig(forceRefresh = false) { return this.fetchData('siteConfig', {}, forceRefresh); },

    async toggleNewsLike(newsId) {
        const res = await this.postAction('toggle_news_like', { newsId, deviceId: this.getDeviceId() });
        this.invalidateNewsCache();
        return res;
    },

    async getNewsComments(newsId) {
        return this.fetchData('newsComments', { newsId }, true);
    },

    async addNewsComment(newsId, authorName, text) {
        const res = await this.postAction('add_news_comment', { newsId, authorName, text });
        this.invalidateNewsCache();
        return res;
    }
};
