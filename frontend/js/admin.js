/**
 * Admin.js - منطق لوحة التحكم الكاملة (المشرفين + المسؤول الرئيسي)
 */
const AdminApp = {
    admin: null,
    activeTab: '',
    uploadQueue: [],
    currentFilesList: [],
    currentNewsList: [],
    currentScheduleSlots: [],
    currentAdminsList: [],

    YEARS_META: [
        { id: 'year-1', name: 'السنة الأولى' },
        { id: 'year-2', name: 'السنة الثانية' },
        { id: 'year-3', name: 'السنة الثالثة' },
        { id: 'year-4', name: 'السنة الرابعة' }
    ],
    TERMS_META: [
        { id: 'term-1', name: 'الترم الأول' },
        { id: 'term-2', name: 'الترم الثاني' }
    ],
    PERM_LABELS: {
        upload: 'رفع',
        edit: 'تعديل',
        delete: 'حذف',
        subjects: 'مواد/فئات',
        news: 'أخبار',
        schedule: 'جدول'
    },

    esc(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    toast(msg, type = 'info') {
        if (window.Toast && typeof Toast.show === 'function') {
            Toast.show(msg, type);
        } else {
            alert(msg);
        }
    },

    setBtnLoading(btn, isLoading, loadingText = 'جاري التنفيذ...') {
        if (!btn) return;
        if (isLoading) {
            if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
            btn.disabled = true;
            btn.classList.add('is-loading');
            btn.innerHTML = `<i data-lucide="loader-2" class="btn-spin"></i> <span>${this.esc(loadingText)}</span>`;
            if (window.lucide) lucide.createIcons();
        } else {
            btn.disabled = false;
            btn.classList.remove('is-loading');
            if (btn.dataset.origHtml) {
                btn.innerHTML = btn.dataset.origHtml;
                delete btn.dataset.origHtml;
                if (window.lucide) lucide.createIcons();
            }
        }
    },

    initPasswordToggle(btnId, inputId) {
        const btn = document.getElementById(btnId);
        const inp = document.getElementById(inputId);
        if (!btn || !inp) return;
        btn.addEventListener('click', () => {
            const isPwd = inp.type === 'password';
            inp.type = isPwd ? 'text' : 'password';
            btn.innerHTML = `<i data-lucide="${isPwd ? 'eye-off' : 'eye'}"></i>`;
            if (window.lucide) lucide.createIcons();
        });
    },

    openConfirmModal({ title = 'تأكيد الإجراء', message = '', confirmText = 'تأكيد', cancelText = 'إلغاء', danger = false } = {}) {
        return new Promise((resolve) => {
            let settled = false;
            const finish = (val) => {
                if (settled) return;
                settled = true;
                this.closeModal();
                resolve(val);
            };
            this.onModalCloseCallback = () => finish(false);
            this.openModal(title, `
                <p class="confirm-modal-msg">${this.esc(message)}</p>
                <div class="confirm-modal-actions">
                    <button type="button" id="cm-cancel-btn" class="btn btn-secondary btn-sm">${this.esc(cancelText)}</button>
                    <button type="button" id="cm-ok-btn" class="btn ${danger ? 'btn-danger-soft' : 'btn-primary'} btn-sm">${this.esc(confirmText)}</button>
                </div>
            `);
            document.getElementById('cm-cancel-btn').addEventListener('click', () => finish(false));
            document.getElementById('cm-ok-btn').addEventListener('click', () => finish(true));
        });
    },

    openPromptModal({ title = 'إدخال بيانات', fields = [], confirmText = 'حفظ', cancelText = 'إلغاء' } = {}) {
        return new Promise((resolve) => {
            let settled = false;
            const finish = (val) => {
                if (settled) return;
                settled = true;
                this.closeModal();
                resolve(val);
            };
            this.onModalCloseCallback = () => finish(null);
            const inputsHtml = fields.map((f, idx) => `
                <div class="form-group">
                    <label>${this.esc(f.label)}</label>
                    <input type="${this.esc(f.type || 'text')}" id="pm-field-${idx}" class="admin-input"
                        value="${this.esc(f.value || '')}" placeholder="${this.esc(f.placeholder || '')}"
                        ${f.dir ? `dir="${this.esc(f.dir)}"` : ''} ${f.required ? 'required' : ''}>
                </div>
            `).join('');

            this.openModal(title, `
                <form id="pm-modal-form">
                    ${inputsHtml}
                    <div class="confirm-modal-actions">
                        <button type="button" id="pm-cancel-btn" class="btn btn-secondary btn-sm">${this.esc(cancelText)}</button>
                        <button type="submit" class="btn btn-primary btn-sm">${this.esc(confirmText)}</button>
                    </div>
                </form>
            `);
            const firstInp = document.getElementById('pm-field-0');
            if (firstInp) firstInp.focus();

            document.getElementById('pm-cancel-btn').addEventListener('click', () => finish(null));
            document.getElementById('pm-modal-form').addEventListener('submit', (e) => {
                e.preventDefault();
                const values = {};
                fields.forEach((f, idx) => {
                    values[f.key] = document.getElementById(`pm-field-${idx}`).value.trim();
                });
                finish(values);
            });
        });
    },

    savePathMemory(prefix, state) {
        try {
            const current = JSON.parse(localStorage.getItem('itp_admin_paths') || '{}');
            current[prefix] = { ...(current[prefix] || {}), ...state };
            localStorage.setItem('itp_admin_paths', JSON.stringify(current));
        } catch {}
    },

    getPathMemory(prefix) {
        try {
            const current = JSON.parse(localStorage.getItem('itp_admin_paths') || '{}');
            return current[prefix] || null;
        } catch { return null; }
    },

    hasPerm(perm) {
        if (!this.admin) return false;
        if (this.admin.role === 'super_admin') return true;
        if (perm === 'super_admin') return false;
        return Array.isArray(this.admin.permissions) && this.admin.permissions.includes(perm);
    },

    getAllowedYears() {
        if (!this.admin || this.admin.role === 'super_admin') return this.YEARS_META;
        const allowed = this.admin.allowedYears || ['all'];
        if (allowed.includes('all')) return this.YEARS_META;
        return this.YEARS_META.filter(y => allowed.includes(y.id));
    },

    formatYear(y) {
        const found = this.YEARS_META.find(item => item.id === y);
        return found ? found.name : y;
    },

    formatTerm(t) {
        const found = this.TERMS_META.find(item => item.id === t);
        return found ? found.name : t;
    },

    formatSize(bytes) {
        const n = Number(bytes) || 0;
        if (n > 1048576) return (n / 1048576).toFixed(2) + ' MB';
        if (n > 1024) return (n / 1024).toFixed(2) + ' KB';
        return n + ' B';
    },

    async init() {
        this.bindAuthScreens();
        this.bindTopbar();
        this.bindTabs();
        this.bindModal();
        this.bindUploadTab();
        this.bindFilesTab();
        this.bindCurriculumTab();
        this.bindNewsTab();
        this.bindScheduleTab();
        this.bindSuperTab();

        const token = AdminApi.getToken();
        if (token) {
            try {
                const res = await AdminApi.callGas('verify_session', { token }, false);
                if (res.success && res.data?.admin) {
                    this.enterDashboard(res.data.admin);
                    return;
                }
            } catch (e) {
                console.warn('Session verify failed:', e);
            }
            AdminApi.clearSession();
        }

        try {
            const status = await AdminApi.getSetupStatus();
            if (status.success && status.data?.needsSetup) {
                this.showScreen('setup');
                return;
            }
        } catch (e) {
            console.warn('Setup check failed:', e);
        }

        this.showScreen('login');
    },

    showScreen(name) {
        document.getElementById('admin-boot-loader').style.display = name === 'boot' ? 'flex' : 'none';
        document.getElementById('admin-setup-screen').style.display = name === 'setup' ? 'flex' : 'none';
        document.getElementById('admin-login-screen').style.display = name === 'login' ? 'flex' : 'none';
        document.getElementById('admin-app').style.display = name === 'app' ? 'block' : 'none';
        if (window.lucide) lucide.createIcons();
    },

    bindAuthScreens() {
        this.initPasswordToggle('toggle-login-pass', 'login-password');
        this.initPasswordToggle('toggle-setup-pass', 'setup-password');
        this.initPasswordToggle('toggle-adm-pass', 'adm-password');

        document.getElementById('setup-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const errEl = document.getElementById('setup-error');
            const btn = document.getElementById('setup-submit-btn');
            errEl.style.display = 'none';
            this.setBtnLoading(btn, true, 'جاري التأسيس...');

            try {
                const res = await AdminApi.callGas('setup_super_admin', {
                    displayName: document.getElementById('setup-display-name').value.trim(),
                    username: document.getElementById('setup-username').value.trim(),
                    password: document.getElementById('setup-password').value,
                    userAgent: navigator.userAgent
                }, false);

                if (res.success && res.data?.token) {
                    AdminApi.setSession(res.data.token, res.data.admin);
                    this.toast('تم تأسيس الحساب الرئيسي بنجاح', 'success');
                    this.enterDashboard(res.data.admin);
                } else {
                    errEl.textContent = res.error || 'فشل إنشاء الحساب';
                    errEl.style.display = 'block';
                }
            } catch {
                errEl.textContent = 'تعذر الاتصال بالخادم';
                errEl.style.display = 'block';
            } finally {
                this.setBtnLoading(btn, false);
            }
        });

        document.getElementById('login-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const errEl = document.getElementById('login-error');
            const btn = document.getElementById('login-submit-btn');
            errEl.style.display = 'none';
            this.setBtnLoading(btn, true, 'جاري الدخول...');

            try {
                const res = await AdminApi.callGas('login', {
                    username: document.getElementById('login-username').value.trim(),
                    password: document.getElementById('login-password').value,
                    userAgent: navigator.userAgent
                }, false);

                if (res.success && res.data?.token) {
                    AdminApi.setSession(res.data.token, res.data.admin);
                    this.toast('أهلاً بك ' + res.data.admin.displayName, 'success');
                    this.enterDashboard(res.data.admin);
                } else {
                    errEl.textContent = res.error || 'فشل تسجيل الدخول';
                    errEl.style.display = 'block';
                }
            } catch {
                errEl.textContent = 'تعذر الاتصال بالخادم';
                errEl.style.display = 'block';
            } finally {
                this.setBtnLoading(btn, false);
            }
        });
    },

    enterDashboard(admin) {
        this.admin = admin;
        const roleLabel = admin.role === 'super_admin' ? '👑 مسؤول رئيسي' : '🛡️ مشرف';
        const years = this.getAllowedYears();
        const yearText = (admin.role === 'super_admin' || (admin.allowedYears || []).includes('all'))
            ? 'جميع السنوات'
            : years.map(y => y.name).join('، ');

        document.getElementById('admin-user-meta').textContent = `${admin.displayName} (${roleLabel}) • ${yearText}`;

        // إظهار/إخفاء التبويبات حسب الصلاحيات
        const tabBtns = Array.from(document.querySelectorAll('.admin-tab-btn'));
        let firstVisible = null;
        tabBtns.forEach(btn => {
            const req = btn.getAttribute('data-perm');
            const allowed = !req || this.hasPerm(req);
            btn.style.display = allowed ? 'inline-flex' : 'none';
            if (allowed && !firstVisible) firstVisible = btn.getAttribute('data-tab');
        });

        this.populateAllowedYearsSelects();
        this.showScreen('app');
        this.loadOverviewStats();
        this.restoreSavedPaths();

        if (firstVisible) {
            this.switchTab(firstVisible);
        }
    },

    async restoreSavedPaths() {
        for (const prefix of ['up', 'fm']) {
            const mem = this.getPathMemory(prefix);
            const yr = document.getElementById(`${prefix}-year`);
            const tm = document.getElementById(`${prefix}-term`);
            const sb = document.getElementById(`${prefix}-subject`);
            const ty = document.getElementById(`${prefix}-type`);
            const ct = document.getElementById(`${prefix}-category`);
            if (!mem || !yr || !mem.year) continue;
            if (!Array.from(yr.options).some(o => o.value === mem.year)) continue;
            yr.value = mem.year;
            yr.dispatchEvent(new Event('change'));
            if (!mem.term || !tm) continue;
            tm.value = mem.term;
            try {
                const res = await AdminApi.callGas('get_curriculum_data', { level: 'subjects', year: yr.value, term: tm.value });
                if (res.success && sb) {
                    this.fillSelect(sb, res.data || []);
                    sb.disabled = false;
                    if (prefix === 'up') {
                        const addSubj = document.getElementById('up-quick-add-subj');
                        if (addSubj) addSubj.disabled = !this.hasPerm('subjects');
                    }
                    if (mem.subject && Array.from(sb.options).some(o => o.value === mem.subject)) {
                        sb.value = mem.subject;
                        ty.disabled = false;
                        if (mem.type && ty) {
                            ty.value = mem.type;
                            const catRes = await AdminApi.callGas('get_categories', {
                                year: yr.value, term: tm.value, subject: sb.value, type: ty.value
                            });
                            if (catRes.success && ct) {
                                this.fillSelect(ct, catRes.data || [], 'nameAr', 'id');
                                ct.disabled = false;
                                if (prefix === 'up') {
                                    const addCat = document.getElementById('up-quick-add-cat');
                                    if (addCat) addCat.disabled = !this.hasPerm('subjects');
                                }
                                if (mem.category && Array.from(ct.options).some(o => o.value === mem.category)) {
                                    ct.value = mem.category;
                                    if (prefix === 'fm') this.loadFilesList();
                                }
                            }
                        }
                    }
                }
            } catch {}
        }
    },

    populateAllowedYearsSelects() {
        const years = this.getAllowedYears();
        const optionsHtml = '<option value="">— اختر —</option>' +
            years.map(y => `<option value="${y.id}">${y.name}</option>`).join('');
        const directOptionsHtml = years.map(y => `<option value="${y.id}">${y.name}</option>`).join('');

        ['up-year', 'fm-year'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.innerHTML = optionsHtml;
        });

        ['cur-year', 'sch-year'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.innerHTML = directOptionsHtml;
        });

        const termHtml = this.TERMS_META.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
        ['cur-term', 'sch-term'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.innerHTML = termHtml;
        });
    },

    async loadOverviewStats() {
        try {
            const res = await AdminApi.callGas('get_admin_overview');
            if (res.success && res.data) {
                document.getElementById('stat-files').textContent = res.data.totalFiles ?? 0;
                document.getElementById('stat-subjects').textContent = res.data.totalSubjects ?? 0;
                document.getElementById('stat-categories').textContent = res.data.totalCategories ?? 0;
                document.getElementById('stat-news').textContent = res.data.totalNews ?? 0;
            }
        } catch {}
    },

    bindTopbar() {
        document.getElementById('btn-admin-logout').addEventListener('click', async () => {
            const token = AdminApi.getToken();
            AdminApi.clearSession();
            if (token) {
                AdminApi.callGas('logout', { token }, false).catch(() => {});
            }
            this.admin = null;
            this.showScreen('login');
            this.toast('تم تسجيل الخروج', 'info');
        });

        document.getElementById('btn-change-my-pass').addEventListener('click', () => {
            this.openModal('تغيير كلمة المرور', `
                <form id="own-pass-form">
                    <div class="form-group">
                        <label>كلمة المرور الحالية</label>
                        <input type="password" id="own-old-pass" class="admin-input" dir="ltr" required>
                    </div>
                    <div class="form-group">
                        <label>كلمة المرور الجديدة (6 أحرف فأكثر)</label>
                        <input type="password" id="own-new-pass" class="admin-input" dir="ltr" minlength="6" required>
                    </div>
                    <button type="submit" class="btn btn-primary admin-full-btn">حفظ كلمة المرور</button>
                </form>
            `);
            document.getElementById('own-pass-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const btn = e.target.querySelector('button[type="submit"]');
                this.setBtnLoading(btn, true, 'جاري التحديث...');
                try {
                    const res = await AdminApi.callGas('change_password', {
                        oldPassword: document.getElementById('own-old-pass').value,
                        newPassword: document.getElementById('own-new-pass').value
                    });
                    if (res.success) {
                        this.closeModal();
                        this.toast('تم تحديث كلمة المرور بنجاح', 'success');
                    } else {
                        this.toast(res.error || 'فشل التحديث', 'error');
                    }
                } finally {
                    this.setBtnLoading(btn, false);
                }
            });
        });
    },

    bindTabs() {
        document.querySelectorAll('.admin-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const tab = btn.getAttribute('data-tab');
                this.switchTab(tab);
            });
        });
    },

    switchTab(tabName) {
        this.activeTab = tabName;
        document.querySelectorAll('.admin-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
        });
        document.querySelectorAll('.admin-tab-panel').forEach(panel => {
            panel.style.display = panel.id === `tab-${tabName}` ? 'block' : 'none';
        });

        if (tabName === 'curriculum') this.loadCurriculumTab();
        if (tabName === 'news') this.loadNewsList();
        if (tabName === 'schedule') this.loadScheduleList();
        if (tabName === 'super') {
            this.loadAdminsList();
            this.loadSiteSettingsForm();
        }
        if (window.lucide) lucide.createIcons();
    },

    bindModal() {
        const modal = document.getElementById('admin-modal');
        const dismiss = () => {
            if (typeof this.onModalCloseCallback === 'function') {
                const cb = this.onModalCloseCallback;
                this.onModalCloseCallback = null;
                cb();
            } else {
                this.closeModal();
            }
        };
        document.getElementById('admin-modal-close').addEventListener('click', dismiss);
        modal.addEventListener('click', (e) => { if (e.target === modal) dismiss(); });
    },

    openModal(title, html) {
        document.getElementById('admin-modal-title').textContent = title;
        document.getElementById('admin-modal-body').innerHTML = html;
        document.getElementById('admin-modal').classList.add('active');
        if (window.lucide) lucide.createIcons();
    },

    closeModal() {
        this.onModalCloseCallback = null;
        document.getElementById('admin-modal').classList.remove('active');
        document.getElementById('admin-modal-body').innerHTML = '';
    },

    fillSelect(selectEl, items, labelKey = 'name', valKey = 'id') {
        selectEl.innerHTML = '<option value="">— اختر —</option>' +
            items.map(i => {
                const val = typeof i === 'string' ? i : i[valKey];
                const lbl = typeof i === 'string' ? i : i[labelKey];
                return `<option value="${this.esc(val)}">${this.esc(lbl)}</option>`;
            }).join('');
    },

    // =========================================================================
    // TAB 1: UPLOAD FILES
    // =========================================================================
    bindUploadTab() {
        const yr = document.getElementById('up-year');
        const tm = document.getElementById('up-term');
        const sb = document.getElementById('up-subject');
        const ty = document.getElementById('up-type');
        const ct = document.getElementById('up-category');
        const btnAddSubj = document.getElementById('up-quick-add-subj');
        const btnAddCat = document.getElementById('up-quick-add-cat');

        const resetSelect = (el, disable = true) => {
            el.innerHTML = '<option value="">— اختر —</option>';
            el.disabled = disable;
        };

        yr.addEventListener('change', () => {
            resetSelect(tm, !yr.value);
            resetSelect(sb, true);
            ty.value = ''; ty.disabled = true;
            resetSelect(ct, true);
            btnAddSubj.disabled = true;
            btnAddCat.disabled = true;
            if (yr.value) {
                this.fillSelect(tm, this.TERMS_META);
                tm.disabled = false;
            }
        });

        const loadSubjs = async () => {
            resetSelect(sb, true);
            ty.value = ''; ty.disabled = true;
            resetSelect(ct, true);
            btnAddCat.disabled = true;
            btnAddSubj.disabled = !tm.value || !this.hasPerm('subjects');
            if (!tm.value) return;

            const res = await AdminApi.callGas('get_curriculum_data', { level: 'subjects', year: yr.value, term: tm.value });
            if (res.success) {
                this.fillSelect(sb, res.data || []);
                sb.disabled = false;
            }
        };

        const loadCats = async () => {
            resetSelect(ct, true);
            btnAddCat.disabled = !ty.value || !this.hasPerm('subjects');
            if (!ty.value) return;

            const res = await AdminApi.callGas('get_categories', {
                year: yr.value, term: tm.value, subject: sb.value, type: ty.value
            });
            if (res.success) {
                this.fillSelect(ct, res.data || [], 'nameAr', 'id');
                ct.disabled = false;
            }
        };

        tm.addEventListener('change', () => { this.savePathMemory('up', { year: yr.value, term: tm.value, subject: '', type: '', category: '' }); loadSubjs(); });
        sb.addEventListener('change', () => {
            this.savePathMemory('up', { year: yr.value, term: tm.value, subject: sb.value, type: '', category: '' });
            ty.value = ''; ty.disabled = !sb.value;
            resetSelect(ct, true);
            btnAddCat.disabled = true;
        });
        ty.addEventListener('change', () => { this.savePathMemory('up', { year: yr.value, term: tm.value, subject: sb.value, type: ty.value, category: '' }); loadCats(); });
        ct.addEventListener('change', () => { this.savePathMemory('up', { year: yr.value, term: tm.value, subject: sb.value, type: ty.value, category: ct.value }); });

        btnAddSubj.addEventListener('click', async () => {
            const vals = await this.openPromptModal({
                title: 'إضافة مادة جديدة',
                fields: [{ key: 'name', label: 'اسم المادة', placeholder: 'مثال: هياكل البيانات', required: true }],
                confirmText: 'إضافة المادة'
            });
            if (!vals || !vals.name) return;
            const res = await AdminApi.callGas('add_subject', { year: yr.value, term: tm.value, subject: vals.name });
            if (res.success) {
                this.toast('تمت إضافة المادة', 'success');
                await loadSubjs();
                sb.value = vals.name;
                sb.dispatchEvent(new Event('change'));
            } else {
                this.toast(res.error || 'فشلت الإضافة', 'error');
            }
        });

        btnAddCat.addEventListener('click', async () => {
            const vals = await this.openPromptModal({
                title: 'إضافة فئة جديدة',
                fields: [
                    { key: 'nameAr', label: 'اسم الفئة بالعربية', placeholder: 'مثال: شرائح المحاضرات', required: true },
                    { key: 'nameEn', label: 'اسم الفئة بالإنجليزية (اختياري)', placeholder: 'Slides', dir: 'ltr' }
                ],
                confirmText: 'إضافة الفئة'
            });
            if (!vals || !vals.nameAr) return;
            const catId = 'c_' + Date.now();
            const res = await AdminApi.callGas('add_category', {
                id: catId, nameAr: vals.nameAr, nameEn: vals.nameEn || vals.nameAr,
                year: yr.value, term: tm.value, subject: sb.value, type: ty.value
            });
            if (res.success) {
                this.toast('تمت إضافة الفئة', 'success');
                await loadCats();
                ct.value = catId;
                ct.dispatchEvent(new Event('change'));
            } else {
                this.toast(res.error || 'فشلت الإضافة', 'error');
            }
        });

        const dropZone = document.getElementById('up-drop-zone');
        const fileInput = document.getElementById('up-file-input');

        dropZone.addEventListener('click', () => fileInput.click());
        dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragging'); });
        dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragging'));
        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragging');
            this.enqueueFiles(Array.from(e.dataTransfer.files));
        });
        fileInput.addEventListener('change', () => {
            this.enqueueFiles(Array.from(fileInput.files));
            fileInput.value = '';
        });

        document.getElementById('up-clear-btn').addEventListener('click', () => {
            this.uploadQueue = [];
            this.renderUploadQueue();
        });
        document.getElementById('up-start-btn').addEventListener('click', () => this.startUploadQueue());

        // التبديل بين طرق الإضافة الثلاث (رفع مباشر / استيراد من Release / رابط خارجي)
        const sourceTabs = document.getElementById('up-source-tabs');
        const panelUpload = document.getElementById('up-panel-upload');
        const panelRelease = document.getElementById('up-panel-release');
        const panelExternal = document.getElementById('up-panel-external');
        if (sourceTabs) {
            sourceTabs.addEventListener('click', (e) => {
                const btn = e.target.closest('.source-mode-btn');
                if (!btn) return;
                const mode = btn.dataset.mode;
                sourceTabs.querySelectorAll('.source-mode-btn').forEach(b => b.classList.toggle('active', b === btn));
                panelUpload.style.display = mode === 'upload' ? 'block' : 'none';
                panelRelease.style.display = mode === 'release' ? 'block' : 'none';
                panelExternal.style.display = mode === 'external' ? 'block' : 'none';
            });
        }

        // استيراد من GitHub Release (>95MB حتى 2GB)
        let loadedAssets = [];
        const loadAssetsBtn = document.getElementById('up-load-assets-btn');
        const releaseSel = document.getElementById('up-release-select');
        const releaseNameInp = document.getElementById('up-release-name');
        const importReleaseBtn = document.getElementById('up-import-release-btn');

        if (loadAssetsBtn && releaseSel) {
            loadAssetsBtn.addEventListener('click', async () => {
                loadAssetsBtn.disabled = true;
                releaseSel.innerHTML = '<option value="">جاري جلب الملفات من GitHub...</option>';
                try {
                    loadedAssets = await AdminApi.listGitHubAssets({ permission: 'upload', year: yr.value });
                    if (loadedAssets.length === 0) {
                        releaseSel.innerHTML = '<option value="">لا توجد ملفات في Release v1 حالياً</option>';
                    } else {
                        releaseSel.innerHTML = '<option value="">— اختر ملفاً للاستيراد —</option>' +
                            loadedAssets.map(a => `<option value="${this.esc(a.id)}">${this.esc(a.name)} (${this.formatSize(a.size)})</option>`).join('');
                    }
                } catch (err) {
                    releaseSel.innerHTML = '<option value="">تعذر الجلب</option>';
                    this.toast(err.message || 'تعذر جلب ملفات Release', 'error');
                } finally {
                    loadAssetsBtn.disabled = false;
                }
            });

            releaseSel.addEventListener('change', () => {
                const found = loadedAssets.find(a => a.id === releaseSel.value);
                if (found && releaseNameInp) {
                    releaseNameInp.value = found.name.replace(/^\d{10,14}_/, '');
                }
            });

            importReleaseBtn.addEventListener('click', async () => {
                if (!yr.value || !tm.value || !sb.value || !ty.value || !ct.value) {
                    this.toast('حدد المسار كاملاً (السنة إلى الفئة) أولاً', 'error');
                    return;
                }
                const asset = loadedAssets.find(a => a.id === releaseSel.value);
                if (!asset) {
                    this.toast('اختر ملفاً من القائمة أولاً', 'error');
                    return;
                }
                const customName = (releaseNameInp.value || asset.name).trim();
                const ext = (customName.includes('.') ? customName.split('.').pop() : 'FILE').toUpperCase();
                this.setBtnLoading(importReleaseBtn, true, 'جاري الربط...');
                try {
                    const saveRes = await AdminApi.callGas('save_academic_file', {
                        fileId: asset.id,
                        fileName: customName,
                        fileType: this.detectFileType({ name: customName, type: '' }),
                        fileSize: asset.size,
                        fileFormat: ext,
                        storageType: 'github',
                        github_asset_id: asset.id,
                        year: yr.value,
                        term: tm.value,
                        subject: sb.value,
                        type: ty.value,
                        category: ct.value
                    });
                    if (!saveRes.success) throw new Error(saveRes.error || 'فشل الحفظ');
                    this.toast('تم ربط وحفظ الملف الكبير بنجاح!', 'success');
                    this.loadOverviewStats();
                } catch (err) {
                    this.toast(err.message, 'error');
                } finally {
                    this.setBtnLoading(importReleaseBtn, false);
                }
            });
        }

        // إضافة رابط خارجي (YouTube / Google Drive / URL)
        const extForm = document.getElementById('up-external-form');
        if (extForm) {
            extForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                if (!yr.value || !tm.value || !sb.value || !ty.value || !ct.value) {
                    this.toast('حدد المسار كاملاً (السنة إلى الفئة) أولاً', 'error');
                    return;
                }
                const extName = document.getElementById('up-ext-name').value.trim();
                const extUrl = document.getElementById('up-ext-url').value.trim();
                const extType = document.getElementById('up-ext-type').value;
                const submitBtn = extForm.querySelector('button[type="submit"]');
                this.setBtnLoading(submitBtn, true, 'جاري الحفظ...');
                try {
                    const saveRes = await AdminApi.callGas('save_academic_file', {
                        fileName: extName,
                        fileType: extType,
                        fileSize: 0,
                        fileFormat: 'LINK',
                        storageType: 'external',
                        externalUrl: extUrl,
                        year: yr.value,
                        term: tm.value,
                        subject: sb.value,
                        type: ty.value,
                        category: ct.value
                    });
                    if (!saveRes.success) throw new Error(saveRes.error || 'فشل الحفظ');
                    extForm.reset();
                    this.toast('تم حفظ الرابط في الأرشيف بنجاح', 'success');
                    this.loadOverviewStats();
                } catch (err) {
                    this.toast(err.message, 'error');
                } finally {
                    this.setBtnLoading(submitBtn, false);
                }
            });
        }
    },

    detectFileType(file) {
        const mime = String(file?.type || '').toLowerCase();
        const name = String(file?.name || '').toLowerCase();
        if (mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg|bmp|ico)$/i.test(name)) return 'photo';
        if (mime.startsWith('video/') || /\.(mp4|webm|mov|m4v|mkv|avi|ogv|3gp|flv)$/i.test(name)) return 'video';
        if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(name)) return 'audio';
        return 'document';
    },

    enqueueFiles(files) {
        const yr = document.getElementById('up-year').value;
        const tm = document.getElementById('up-term').value;
        const sb = document.getElementById('up-subject').value;
        const ty = document.getElementById('up-type').value;
        const ct = document.getElementById('up-category').value;

        if (!yr || !tm || !sb || !ty || !ct) {
            this.toast('يرجى تحديد المسار كاملاً (السنة إلى الفئة) قبل اختيار الملفات', 'error');
            return;
        }

        files.forEach(file => {
            if (file.size > 95 * 1024 * 1024) {
                this.toast(`${file.name}: الحد الأقصى عبر الوسيط 95MB`, 'error');
                return;
            }
            this.uploadQueue.push({
                file,
                customName: file.name,
                status: 'pending',
                progress: 0,
                error: ''
            });
        });
        this.renderUploadQueue();
    },

    renderUploadQueue() {
        const list = document.getElementById('up-queue-list');
        const controls = document.getElementById('up-controls');
        if (this.uploadQueue.length === 0) {
            list.innerHTML = '';
            controls.style.display = 'none';
            return;
        }
        controls.style.display = 'flex';

        list.innerHTML = this.uploadQueue.map((item, idx) => {
            const badge = item.status === 'done' ? '✅ تم الرفع'
                : item.status === 'uploading' ? `⏳ ${item.progress}%`
                : item.status === 'error' ? `❌ ${this.esc(item.error)}`
                : '🕒 بانتظار الرفع';

            return `
                <div class="queue-item">
                    <div class="queue-row">
                        <input type="text" class="queue-name-input" data-idx="${idx}" value="${this.esc(item.customName)}" ${item.status !== 'pending' && item.status !== 'error' ? 'disabled' : ''}>
                        <span class="badge badge-muted">${this.formatSize(item.file.size)}</span>
                        <span style="font-size:0.85rem;">${badge}</span>
                        ${item.status === 'pending' || item.status === 'error' ? `<button type="button" class="btn btn-danger-soft btn-sm queue-rm" data-idx="${idx}"><i data-lucide="x"></i></button>` : ''}
                    </div>
                    <div class="queue-bar"><div class="queue-bar-fill" style="width:${item.progress}%;${item.status === 'done' ? 'background:var(--color-accent);' : item.status === 'error' ? 'background:var(--color-danger);' : ''}"></div></div>
                </div>
            `;
        }).join('');

        list.querySelectorAll('.queue-name-input').forEach(inp => {
            inp.addEventListener('input', (e) => {
                const i = Number(e.target.getAttribute('data-idx'));
                if (this.uploadQueue[i]) this.uploadQueue[i].customName = e.target.value;
            });
        });
        list.querySelectorAll('.queue-rm').forEach(btn => {
            btn.addEventListener('click', () => {
                const i = Number(btn.getAttribute('data-idx'));
                this.uploadQueue.splice(i, 1);
                this.renderUploadQueue();
            });
        });
        if (window.lucide) lucide.createIcons();
    },

    async startUploadQueue() {
        const yr = document.getElementById('up-year').value;
        const tm = document.getElementById('up-term').value;
        const sb = document.getElementById('up-subject').value;
        const ty = document.getElementById('up-type').value;
        const ct = document.getElementById('up-category').value;

        if (!yr || !tm || !sb || !ty || !ct) {
            this.toast('حدد المسار كاملاً أولاً', 'error');
            return;
        }

        const pendingNames = this.uploadQueue
            .filter(item => item.status !== 'done')
            .map(item => (item.customName || item.file.name).trim());

        if (pendingNames.length > 0) {
            try {
                const dupRes = await AdminApi.callGas('check_duplicate_file', {
                    year: yr, term: tm, subject: sb, type: ty, category: ct, fileNames: pendingNames
                });
                const dups = dupRes?.data?.duplicates || [];
                if (dups.length > 0) {
                    const proceed = await this.openConfirmModal({
                        title: 'ملفات مكررة في نفس الفئة',
                        message: `توجد ملفات بنفس الاسم مسبقاً في هذه الفئة:\n• ${dups.join('\n• ')}\n\nهل تريد الاستمرار برفعها على أي حال؟`,
                        confirmText: 'متابعة الرفع'
                    });
                    if (!proceed) return;
                }
            } catch {}
        }

        const startBtn = document.getElementById('up-start-btn');
        this.setBtnLoading(startBtn, true, 'جاري الرفع...');
        let successCount = 0;

        for (let i = 0; i < this.uploadQueue.length; i++) {
            const item = this.uploadQueue[i];
            if (item.status === 'done') continue;

            try {
                item.status = 'uploading';
                item.progress = 0;
                item.error = '';
                this.renderUploadQueue();

                const uploadRes = await AdminApi.uploadToGitHub(
                    item.file,
                    { permission: 'upload', year: yr },
                    (pct) => {
                        item.progress = pct;
                        const fill = document.querySelectorAll('#up-queue-list .queue-bar-fill')[i];
                        if (fill) fill.style.width = `${pct}%`;
                    }
                );

                const finalName = (item.customName || item.file.name).trim();
                const ext = (finalName.includes('.') ? finalName.split('.').pop() : (item.file.name.includes('.') ? item.file.name.split('.').pop() : 'FILE')).toUpperCase();
                const detectedType = this.detectFileType({ name: finalName, type: item.file.type });

                const saveRes = await AdminApi.callGas('save_academic_file', {
                    fileId: uploadRes.assetId,
                    fileName: finalName,
                    fileType: detectedType,
                    fileSize: item.file.size,
                    fileFormat: ext,
                    storageType: 'github',
                    github_asset_id: uploadRes.assetId,
                    year: yr,
                    term: tm,
                    subject: sb,
                    type: ty,
                    category: ct
                });

                if (!saveRes.success) throw new Error(saveRes.error || 'فشل الحفظ في Google Sheets');

                item.status = 'done';
                item.progress = 100;
                successCount++;
                this.renderUploadQueue();
            } catch (err) {
                item.status = 'error';
                item.error = err.message || 'فشل الرفع';
                this.renderUploadQueue();
            }
        }

        this.setBtnLoading(startBtn, false);
        this.loadOverviewStats();
        if (successCount > 0) {
            this.toast(`تم رفع وحفظ ${successCount} ملف بنجاح`, 'success');
        }
    },

    // =========================================================================
    // TAB 2: MANAGE FILES
    // =========================================================================
    bindFilesTab() {
        const yr = document.getElementById('fm-year');
        const tm = document.getElementById('fm-term');
        const sb = document.getElementById('fm-subject');
        const ty = document.getElementById('fm-type');
        const ct = document.getElementById('fm-category');

        const resetSelect = (el, disable = true) => {
            el.innerHTML = '<option value="">— اختر —</option>';
            el.disabled = disable;
        };

        yr.addEventListener('change', () => {
            resetSelect(tm, !yr.value);
            resetSelect(sb, true);
            ty.value = ''; ty.disabled = true;
            resetSelect(ct, true);
            if (yr.value) {
                this.fillSelect(tm, this.TERMS_META);
                tm.disabled = false;
            }
        });

        tm.addEventListener('change', async () => {
            resetSelect(sb, true);
            ty.value = ''; ty.disabled = true;
            resetSelect(ct, true);
            if (!tm.value) return;
            const res = await AdminApi.callGas('get_curriculum_data', { level: 'subjects', year: yr.value, term: tm.value });
            if (res.success) { this.fillSelect(sb, res.data || []); sb.disabled = false; }
        });

        sb.addEventListener('change', () => {
            ty.value = ''; ty.disabled = !sb.value;
            resetSelect(ct, true);
        });

        ty.addEventListener('change', async () => {
            resetSelect(ct, true);
            if (!ty.value) return;
            const res = await AdminApi.callGas('get_categories', { year: yr.value, term: tm.value, subject: sb.value, type: ty.value });
            if (res.success) { this.fillSelect(ct, res.data || [], 'nameAr', 'id'); ct.disabled = false; }
        });

        ct.addEventListener('change', () => {
            this.savePathMemory('fm', { year: yr.value, term: tm.value, subject: sb.value, type: ty.value, category: ct.value });
            this.loadFilesList();
        });
        document.getElementById('fm-refresh-btn').addEventListener('click', () => this.loadFilesList());
        const fmSearch = document.getElementById('fm-search-input');
        if (fmSearch) {
            fmSearch.addEventListener('input', () => this.renderFilesList(fmSearch.value));
        }
    },

    async loadFilesList() {
        const yr = document.getElementById('fm-year').value;
        const tm = document.getElementById('fm-term').value;
        const sb = document.getElementById('fm-subject').value;
        const ty = document.getElementById('fm-type').value;
        const ct = document.getElementById('fm-category').value;
        const wrap = document.getElementById('fm-files-list');
        const searchWrap = document.getElementById('fm-search-wrap');
        const searchInp = document.getElementById('fm-search-input');

        if (!yr || !tm || !sb || !ty || !ct) {
            if (searchWrap) searchWrap.style.display = 'none';
            wrap.innerHTML = `<div class="empty-box"><i data-lucide="folder-search"></i><p>اختر المسار كاملاً لعرض الملفات</p></div>`;
            if (window.lucide) lucide.createIcons();
            return;
        }

        wrap.innerHTML = `<p class="text-muted">جاري تحميل الملفات...</p>`;
        const res = await AdminApi.callGas('get_admin_data', {
            level: 'files', year: yr, term: tm, subject: sb, type: ty, category: ct
        });

        if (!res.success) {
            if (searchWrap) searchWrap.style.display = 'none';
            wrap.innerHTML = `<div class="admin-error-box">${this.esc(res.error)}</div>`;
            return;
        }

        this.currentFilesList = res.data || [];
        if (searchWrap) searchWrap.style.display = this.currentFilesList.length > 0 ? 'block' : 'none';
        if (searchInp) searchInp.value = '';
        this.renderFilesList('');
    },

    renderFilesList(query = '') {
        const yr = document.getElementById('fm-year').value;
        const wrap = document.getElementById('fm-files-list');
        if (!wrap) return;

        if (this.currentFilesList.length === 0) {
            wrap.innerHTML = `<div class="empty-box"><i data-lucide="inbox"></i><p>لا توجد ملفات في هذه الفئة</p></div>`;
            if (window.lucide) lucide.createIcons();
            return;
        }

        const q = String(query || '').trim().toLowerCase();
        const itemsWithIdx = this.currentFilesList
            .map((f, idx) => ({ f, idx }))
            .filter(({ f }) => !q || (f.fileName || '').toLowerCase().includes(q));

        if (itemsWithIdx.length === 0) {
            wrap.innerHTML = `<div class="empty-box"><i data-lucide="search-x"></i><p>لا توجد ملفات مطابقة للبحث</p></div>`;
            if (window.lucide) lucide.createIcons();
            return;
        }

        const canEdit = this.hasPerm('edit');
        const canDelete = this.hasPerm('delete');

        wrap.innerHTML = itemsWithIdx.map(({ f, idx }) => `
            <div class="admin-row-card">
                <div class="admin-row-info">
                    <div class="admin-row-title">${this.esc(f.fileName)}</div>
                    <div class="admin-row-meta">
                        <span>📦 ${this.esc(f.fileSize)}</span>
                        <span>📅 ${this.esc(f.date)}</span>
                        <span class="badge ${f.storageType === 'github' ? 'badge-primary' : 'badge-gold'}">${this.esc(f.storageType)}</span>
                    </div>
                </div>
                <div class="admin-row-actions">
                    <button type="button" class="btn btn-preview-soft btn-sm fm-preview" data-idx="${idx}" title="معاينة"><i data-lucide="eye"></i> <span>معاينة</span></button>
                    ${canEdit ? `<button type="button" class="btn btn-warn-soft btn-sm fm-rename" data-idx="${idx}" title="تعديل الاسم"><i data-lucide="pencil"></i> <span>تعديل</span></button>` : ''}
                    ${canEdit ? `<button type="button" class="btn btn-info-soft btn-sm fm-move" data-idx="${idx}" title="نقل"><i data-lucide="folder-input"></i> <span>نقل</span></button>` : ''}
                    ${canDelete ? `<button type="button" class="btn btn-danger-soft btn-sm fm-del" data-idx="${idx}" title="حذف"><i data-lucide="trash-2"></i> <span>حذف</span></button>` : ''}
                </div>
            </div>
        `).join('');

        wrap.querySelectorAll('.fm-preview').forEach(btn => {
            btn.addEventListener('click', () => {
                const f = this.currentFilesList[Number(btn.dataset.idx)];
                if (f && window.PreviewManager) {
                    PreviewManager.open(f.previewUrl, f.downloadUrl, f.fileName, f.fileType, f.fileName);
                }
            });
        });

        wrap.querySelectorAll('.fm-rename').forEach(btn => {
            btn.addEventListener('click', () => this.openRenameFileModal(this.currentFilesList[Number(btn.dataset.idx)]));
        });

        wrap.querySelectorAll('.fm-move').forEach(btn => {
            btn.addEventListener('click', () => this.openMoveFileModal(this.currentFilesList[Number(btn.dataset.idx)]));
        });

        wrap.querySelectorAll('.fm-del').forEach(btn => {
            btn.addEventListener('click', () => this.deleteFileCompletely(this.currentFilesList[Number(btn.dataset.idx)], yr));
        });

        if (window.lucide) lucide.createIcons();
    },

    openRenameFileModal(file) {
        this.openModal('تعديل اسم الملف', `
            <form id="rename-file-form">
                <div class="form-group">
                    <label>الاسم الجديد</label>
                    <input type="text" id="new-file-name-inp" class="admin-input" value="${this.esc(file.fileName)}" required>
                </div>
                <button type="submit" class="btn btn-primary admin-full-btn">حفظ التعديل</button>
            </form>
        `);
        document.getElementById('rename-file-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const newName = document.getElementById('new-file-name-inp').value.trim();
            const res = await AdminApi.callGas('rename_academic_file', {
                rowNumber: file.rowNumber, fileId: file.fileId, newName
            });
            if (res.success) {
                this.closeModal();
                this.toast('تم تعديل اسم الملف', 'success');
                this.loadFilesList();
            } else {
                this.toast(res.error || 'فشل التعديل', 'error');
            }
        });
    },

    openMoveFileModal(file) {
        const years = this.getAllowedYears();
        this.openModal('نقل الملف إلى مسار آخر', `
            <form id="move-file-form">
                <p class="text-muted" style="font-size:0.85rem;margin-bottom:12px;">الملف: <strong>${this.esc(file.fileName)}</strong></p>
                <div class="form-group"><label>السنة الهدف</label><select id="mv-year" class="admin-select">${years.map(y => `<option value="${y.id}">${y.name}</option>`).join('')}</select></div>
                <div class="form-group"><label>الترم الهدف</label><select id="mv-term" class="admin-select">${this.TERMS_META.map(t => `<option value="${t.id}">${t.name}</option>`).join('')}</select></div>
                <div class="form-group"><label>المادة الهدف</label><select id="mv-subject" class="admin-select" required></select></div>
                <div class="form-group"><label>القسم</label><select id="mv-type" class="admin-select"><option value="theory">النظري</option><option value="practical">العملي</option></select></div>
                <div class="form-group"><label>الفئة الهدف</label><select id="mv-category" class="admin-select" required></select></div>
                <button type="submit" class="btn btn-primary admin-full-btn">نقل الملف الآن</button>
            </form>
        `);

        const mvY = document.getElementById('mv-year');
        const mvT = document.getElementById('mv-term');
        const mvS = document.getElementById('mv-subject');
        const mvTy = document.getElementById('mv-type');
        const mvC = document.getElementById('mv-category');

        const loadMvCats = async () => {
            if (!mvS.value) { mvC.innerHTML = ''; return; }
            const res = await AdminApi.callGas('get_categories', {
                year: mvY.value, term: mvT.value, subject: mvS.value, type: mvTy.value
            });
            this.fillSelect(mvC, res.success ? (res.data || []) : [], 'nameAr', 'id');
        };
        const loadMvSubjs = async () => {
            const res = await AdminApi.callGas('get_curriculum_data', { level: 'subjects', year: mvY.value, term: mvT.value });
            this.fillSelect(mvS, res.success ? (res.data || []) : []);
            mvC.innerHTML = '';
        };

        mvY.addEventListener('change', loadMvSubjs);
        mvT.addEventListener('change', loadMvSubjs);
        mvS.addEventListener('change', loadMvCats);
        mvTy.addEventListener('change', loadMvCats);
        loadMvSubjs();

        document.getElementById('move-file-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!mvS.value || !mvC.value) {
                this.toast('اختر المادة والفئة الهدف', 'error');
                return;
            }
            const res = await AdminApi.callGas('move_academic_file', {
                rowNumber: file.rowNumber,
                fileId: file.fileId,
                year: mvY.value,
                term: mvT.value,
                subject: mvS.value,
                type: mvTy.value,
                category: mvC.value
            });
            if (res.success) {
                this.closeModal();
                this.toast('تم نقل الملف بنجاح', 'success');
                this.loadFilesList();
            } else {
                this.toast(res.error || 'فشل النقل', 'error');
            }
        });
    },

    async deleteFileCompletely(file, year) {
        const ok = await this.openConfirmModal({
            title: 'حذف الملف نهائياً',
            message: `هل أنت متأكد من حذف الملف "${file.fileName}"؟\nسيُحذف من قاعدة البيانات ومن GitHub Releases أيضاً.`,
            confirmText: 'نعم، حذف نهائي',
            danger: true
        });
        if (!ok) return;
        try {
            if (file.storageType === 'github' && file.githubAssetId) {
                await AdminApi.deleteFromGitHub(file.githubAssetId, { permission: 'delete', year });
            }
            const res = await AdminApi.callGas('delete_academic_file', {
                rowNumber: file.rowNumber, fileId: file.fileId
            });
            if (res.success) {
                this.toast('تم حذف الملف من الجدول ومن GitHub بنجاح', 'success');
                this.loadFilesList();
                this.loadOverviewStats();
            } else {
                this.toast(res.error || 'فشل الحذف', 'error');
            }
        } catch (err) {
            this.toast('تعذر الحذف: ' + err.message, 'error');
        }
    },

    // =========================================================================
    // TAB 3: CURRICULUM (SUBJECTS & CATEGORIES)
    // =========================================================================
    bindCurriculumTab() {
        const curY = document.getElementById('cur-year');
        const curT = document.getElementById('cur-term');
        const catSubj = document.getElementById('cur-cat-subject');
        const catType = document.getElementById('cur-cat-type');

        curY.addEventListener('change', () => this.loadCurriculumTab());
        curT.addEventListener('change', () => this.loadCurriculumTab());
        catSubj.addEventListener('change', () => this.loadCurriculumCategories());
        catType.addEventListener('change', () => this.loadCurriculumCategories());

        document.getElementById('cur-add-subj-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const inp = document.getElementById('cur-new-subj-name');
            const name = inp.value.trim();
            if (!name) return;
            const btn = e.target.querySelector('button[type="submit"]');
            this.setBtnLoading(btn, true, 'جاري الإضافة...');
            try {
                const res = await AdminApi.callGas('add_subject', { year: curY.value, term: curT.value, subject: name });
                if (res.success) {
                    inp.value = '';
                    this.toast('تمت إضافة المادة', 'success');
                    this.loadCurriculumTab();
                    this.loadOverviewStats();
                } else {
                    this.toast(res.error || 'فشلت الإضافة', 'error');
                }
            } finally {
                this.setBtnLoading(btn, false);
            }
        });

        document.getElementById('cur-add-cat-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!catSubj.value) { this.toast('اختر المادة أولاً', 'error'); return; }
            const ar = document.getElementById('cur-new-cat-ar');
            const en = document.getElementById('cur-new-cat-en');
            const btn = e.target.querySelector('button[type="submit"]');
            this.setBtnLoading(btn, true, 'جاري الإضافة...');
            try {
                const res = await AdminApi.callGas('add_category', {
                    id: 'c_' + Date.now(),
                    nameAr: ar.value.trim(),
                    nameEn: (en.value.trim() || ar.value.trim()),
                    year: curY.value,
                    term: curT.value,
                    subject: catSubj.value,
                    type: catType.value
                });
                if (res.success) {
                    ar.value = ''; en.value = '';
                    this.toast('تمت إضافة الفئة', 'success');
                    this.loadCurriculumCategories();
                    this.loadOverviewStats();
                } else {
                    this.toast(res.error || 'فشلت الإضافة', 'error');
                }
            } finally {
                this.setBtnLoading(btn, false);
            }
        });
    },

    async loadCurriculumTab() {
        const yr = document.getElementById('cur-year').value;
        const tm = document.getElementById('cur-term').value;
        const list = document.getElementById('cur-subjects-list');
        const catSubj = document.getElementById('cur-cat-subject');
        if (!yr || !tm) return;

        list.innerHTML = `<p class="text-muted">جاري التحميل...</p>`;
        const res = await AdminApi.callGas('get_curriculum_data', { level: 'subjects', year: yr, term: tm });
        const subjects = res.success ? (res.data || []) : [];

        this.fillSelect(catSubj, subjects);
        if (subjects.length > 0) catSubj.value = subjects[0];
        this.loadCurriculumCategories();

        if (subjects.length === 0) {
            list.innerHTML = `<div class="empty-box"><p>لا توجد مواد في هذا الترم</p></div>`;
            return;
        }

        list.innerHTML = subjects.map(s => `
            <div class="admin-row-card">
                <div class="admin-row-info"><div class="admin-row-title">📚 ${this.esc(s)}</div></div>
                <div class="admin-row-actions">
                    <button type="button" class="btn btn-warn-soft btn-sm subj-ren" data-subj="${this.esc(s)}" title="تعديل"><i data-lucide="pencil"></i> <span>تعديل</span></button>
                    <button type="button" class="btn btn-danger-soft btn-sm subj-del" data-subj="${this.esc(s)}" title="حذف"><i data-lucide="trash-2"></i> <span>حذف</span></button>
                </div>
            </div>
        `).join('');

        list.querySelectorAll('.subj-ren').forEach(btn => {
            btn.addEventListener('click', async () => {
                const oldS = btn.dataset.subj;
                const vals = await this.openPromptModal({
                    title: 'تعديل اسم المادة',
                    fields: [{ key: 'name', label: 'الاسم الجديد للمادة', value: oldS, required: true }],
                    confirmText: 'حفظ الاسم'
                });
                if (!vals || !vals.name || vals.name === oldS) return;
                const r = await AdminApi.callGas('rename_subject', { year: yr, term: tm, oldSubject: oldS, newSubject: vals.name });
                if (r.success) { this.toast('تم تعديل المادة وتحديث ملفاتها', 'success'); this.loadCurriculumTab(); }
                else this.toast(r.error || 'فشل التعديل', 'error');
            });
        });

        list.querySelectorAll('.subj-del').forEach(btn => {
            btn.addEventListener('click', async () => {
                const s = btn.dataset.subj;
                const ok = await this.openConfirmModal({
                    title: 'حذف المادة',
                    message: `هل تريد حذف المادة "${s}"؟`,
                    confirmText: 'حذف المادة',
                    danger: true
                });
                if (!ok) return;
                const r = await AdminApi.callGas('delete_subject', { year: yr, term: tm, subject: s });
                if (r.success) { this.toast('تم حذف المادة', 'success'); this.loadCurriculumTab(); this.loadOverviewStats(); }
                else this.toast(r.error || 'تعذر الحذف', 'error');
            });
        });

        if (window.lucide) lucide.createIcons();
    },

    async loadCurriculumCategories() {
        const yr = document.getElementById('cur-year').value;
        const tm = document.getElementById('cur-term').value;
        const sb = document.getElementById('cur-cat-subject').value;
        const ty = document.getElementById('cur-cat-type').value;
        const list = document.getElementById('cur-categories-list');

        if (!sb) {
            list.innerHTML = `<div class="empty-box"><p>اختر مادة لعرض فئاتها</p></div>`;
            return;
        }

        const res = await AdminApi.callGas('get_categories', { year: yr, term: tm, subject: sb, type: ty });
        const cats = res.success ? (res.data || []) : [];

        if (cats.length === 0) {
            list.innerHTML = `<div class="empty-box"><p>لا توجد فئات في هذا القسم</p></div>`;
            return;
        }

        list.innerHTML = cats.map(c => `
            <div class="admin-row-card">
                <div class="admin-row-info">
                    <div class="admin-row-title">📁 ${this.esc(c.nameAr)}</div>
                    <div class="admin-row-meta"><span>${this.esc(c.nameEn)}</span></div>
                </div>
                <div class="admin-row-actions">
                    <button type="button" class="btn btn-warn-soft btn-sm cat-ren" data-id="${this.esc(c.id)}" data-ar="${this.esc(c.nameAr)}" data-en="${this.esc(c.nameEn)}" title="تعديل"><i data-lucide="pencil"></i> <span>تعديل</span></button>
                    <button type="button" class="btn btn-danger-soft btn-sm cat-del" data-id="${this.esc(c.id)}" data-ar="${this.esc(c.nameAr)}" title="حذف"><i data-lucide="trash-2"></i> <span>حذف</span></button>
                </div>
            </div>
        `).join('');

        list.querySelectorAll('.cat-ren').forEach(btn => {
            btn.addEventListener('click', async () => {
                const vals = await this.openPromptModal({
                    title: 'تعديل الفئة',
                    fields: [
                        { key: 'nameAr', label: 'الاسم بالعربية', value: btn.dataset.ar, required: true },
                        { key: 'nameEn', label: 'الاسم بالإنجليزية', value: btn.dataset.en, dir: 'ltr' }
                    ],
                    confirmText: 'حفظ الفئة'
                });
                if (!vals || !vals.nameAr) return;
                const r = await AdminApi.callGas('rename_category', { id: btn.dataset.id, nameAr: vals.nameAr, nameEn: vals.nameEn || vals.nameAr });
                if (r.success) { this.toast('تم تحديث الفئة', 'success'); this.loadCurriculumCategories(); }
                else this.toast(r.error || 'فشل التحديث', 'error');
            });
        });

        list.querySelectorAll('.cat-del').forEach(btn => {
            btn.addEventListener('click', async () => {
                const ok = await this.openConfirmModal({
                    title: 'حذف الفئة',
                    message: `هل تريد حذف الفئة "${btn.dataset.ar}"؟`,
                    confirmText: 'حذف الفئة',
                    danger: true
                });
                if (!ok) return;
                const r = await AdminApi.callGas('delete_category', { id: btn.dataset.id });
                if (r.success) { this.toast('تم حذف الفئة', 'success'); this.loadCurriculumCategories(); this.loadOverviewStats(); }
                else this.toast(r.error || 'تعذر الحذف', 'error');
            });
        });

        if (window.lucide) lucide.createIcons();
    },

    // =========================================================================
    // TAB 4: NEWS & CIRCULARS
    // =========================================================================
    bindNewsTab() {
        document.getElementById('news-refresh-btn').addEventListener('click', () => this.loadNewsList());
        document.getElementById('news-cancel-edit').addEventListener('click', () => this.resetNewsForm());

        const newsSearch = document.getElementById('news-admin-search-input');
        if (newsSearch) {
            newsSearch.addEventListener('input', () => this.renderNewsList(newsSearch.value));
        }

        // منتقي مرفق الأخبار المخصص
        const fileInp = document.getElementById('news-file-input');
        const picker = document.getElementById('news-file-picker');
        const pickerText = document.getElementById('news-file-picker-text');
        const pickerClear = document.getElementById('news-file-clear');
        const syncNewsPicker = () => {
            const f = fileInp?.files?.[0];
            if (!pickerText) return;
            if (f) {
                pickerText.textContent = `${f.name} (${this.formatSize(f.size)})`;
                pickerText.classList.add('has-file');
                if (pickerClear) pickerClear.style.display = 'inline-flex';
            } else {
                pickerText.textContent = 'اضغط لاختيار صورة أو فيديو أو ملف مرفق...';
                pickerText.classList.remove('has-file');
                if (pickerClear) pickerClear.style.display = 'none';
            }
        };
        if (picker && fileInp) {
            picker.addEventListener('click', (e) => {
                if (e.target.closest('#news-file-clear')) return;
                fileInp.click();
            });
            picker.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInp.click(); }
            });
            fileInp.addEventListener('change', syncNewsPicker);
        }
        if (pickerClear && fileInp) {
            pickerClear.addEventListener('click', (e) => {
                e.stopPropagation();
                fileInp.value = '';
                syncNewsPicker();
            });
        }

        const catSel = document.getElementById('news-category');
        const allowRow = document.getElementById('news-allow-comments-row');
        const syncCommentsRow = () => {
            if (!catSel || !allowRow) return;
            allowRow.style.display = catSel.value === 'announcement' ? 'flex' : 'none';
        };
        if (catSel) catSel.addEventListener('change', syncCommentsRow);
        syncCommentsRow();

        document.getElementById('news-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('news-submit-btn');
            this.setBtnLoading(btn, true, 'جاري النشر...');

            try {
                const editRow = document.getElementById('news-edit-row').value;
                const editFileId = document.getElementById('news-edit-fileid').value;
                const catVal = document.getElementById('news-category').value;
                const extUrl = (document.getElementById('news-external-url')?.value || '').trim();

                const payload = {
                    category: catVal,
                    titleAr: document.getElementById('news-title-ar').value.trim(),
                    titleEn: document.getElementById('news-title-en').value.trim(),
                    bodyAr: document.getElementById('news-body-ar').value.trim(),
                    bodyEn: document.getElementById('news-body-en').value.trim(),
                    pinned: document.getElementById('news-pinned').checked,
                    allowComments: catVal === 'announcement' ? document.getElementById('news-allow-comments').checked : false
                };

                if (extUrl) {
                    payload.externalUrl = extUrl;
                    payload.fileType = 'video';
                }

                if (editRow || editFileId) {
                    const res = await AdminApi.callGas('update_web_news', {
                        rowNumber: editRow,
                        fileId: editFileId,
                        ...payload
                    });
                    if (!res.success) throw new Error(res.error || 'فشل التحديث');
                    this.toast('تم تحديث المنشور بنجاح', 'success');
                } else {
                    const file = fileInp.files && fileInp.files[0];

                    if (file) {
                        const upRes = await AdminApi.uploadToGitHub(file, { permission: 'news' });
                        payload.storageType = 'github';
                        payload.github_asset_id = upRes.assetId;
                        payload.fileId = upRes.assetId;
                        payload.fileName = file.name;
                        payload.fileType = this.detectFileType(file);
                        payload.fileSize = file.size;
                    } else if (extUrl) {
                        payload.storageType = 'external';
                        payload.externalUrl = extUrl;
                        payload.fileType = 'video';
                    } else {
                        payload.storageType = 'none';
                        payload.fileType = 'text';
                    }

                    const res = await AdminApi.callGas('save_web_news', payload);
                    if (!res.success) throw new Error(res.error || 'فشل النشر');
                    this.toast('تم النشر بنجاح', 'success');
                }

                this.resetNewsForm();
                this.loadNewsList();
                this.loadOverviewStats();
            } catch (err) {
                this.toast(err.message || 'حدث خطأ', 'error');
            } finally {
                this.setBtnLoading(btn, false);
            }
        });
    },

    resetNewsForm() {
        document.getElementById('news-form').reset();
        const pickerText = document.getElementById('news-file-picker-text');
        const pickerClear = document.getElementById('news-file-clear');
        if (pickerText) {
            pickerText.textContent = 'اضغط لاختيار صورة أو فيديو أو ملف مرفق...';
            pickerText.classList.remove('has-file');
        }
        if (pickerClear) pickerClear.style.display = 'none';
        document.getElementById('news-edit-row').value = '';
        document.getElementById('news-edit-fileid').value = '';
        document.getElementById('news-file-group').style.display = 'block';
        const extGroup = document.getElementById('news-ext-group');
        if (extGroup) extGroup.style.display = 'block';
        const allowRow = document.getElementById('news-allow-comments-row');
        if (allowRow) allowRow.style.display = 'flex';
        const allowChk = document.getElementById('news-allow-comments');
        if (allowChk) allowChk.checked = true;
        document.getElementById('news-cancel-edit').style.display = 'none';
        document.getElementById('news-form-title').innerHTML = '<i data-lucide="pen-square"></i> نشر خبر / تعميم';
        document.getElementById('news-submit-btn').innerHTML = '<i data-lucide="send"></i> نشر الآن';
        if (window.lucide) lucide.createIcons();
    },

    async loadNewsList() {
        const wrap = document.getElementById('admin-news-list');
        wrap.innerHTML = `<p class="text-muted">جاري التحميل...</p>`;

        const res = await AdminApi.callGas('get_news_files');
        if (!res.success) {
            wrap.innerHTML = `<div class="admin-error-box">${this.esc(res.error)}</div>`;
            return;
        }
        this.currentNewsList = res.data || [];
        const searchInp = document.getElementById('news-admin-search-input');
        this.renderNewsList(searchInp ? searchInp.value : '');
    },

    renderNewsList(query = '') {
        const wrap = document.getElementById('admin-news-list');
        if (!wrap) return;

        if (this.currentNewsList.length === 0) {
            wrap.innerHTML = `<div class="empty-box"><p>لا توجد أخبار أو تعاميم منشورة</p></div>`;
            return;
        }

        const q = String(query || '').trim().toLowerCase();
        const filtered = this.currentNewsList
            .map((n, idx) => ({ n, idx }))
            .filter(({ n }) => !q || `${n.titleAr || ''} ${n.titleEn || ''} ${n.bodyAr || ''} ${n.fileName || ''}`.toLowerCase().includes(q));

        if (filtered.length === 0) {
            wrap.innerHTML = `<div class="empty-box"><i data-lucide="search-x"></i><p>لا توجد منشورات مطابقة للبحث</p></div>`;
            if (window.lucide) lucide.createIcons();
            return;
        }

        wrap.innerHTML = filtered.map(({ n, idx }) => `
            <div class="admin-row-card">
                <div class="admin-row-info">
                    <div class="admin-row-title">${n.pinned ? '📌 ' : ''}${this.esc(n.titleAr || n.fileName)}</div>
                    <div class="admin-row-meta">
                        <span class="badge ${n.category === 'announcement' ? 'badge-primary' : 'badge-gold'}">${n.category === 'announcement' ? 'خبر' : 'تعميم'}</span>
                        <span>📅 ${this.esc(n.date)}</span>
                        <span class="badge badge-muted">${this.esc(n.storageType)}</span>
                        ${n.category === 'announcement' ? `<span>❤️ ${n.likesCount || 0} • 💬 ${n.commentsCount || 0}</span>` : ''}
                    </div>
                </div>
                <div class="admin-row-actions">
                    ${n.previewUrl ? `<button type="button" class="btn btn-preview-soft btn-sm nw-view" data-idx="${idx}" title="معاينة"><i data-lucide="eye"></i> <span>معاينة</span></button>` : ''}
                    ${n.category === 'announcement' ? `<button type="button" class="btn btn-info-soft btn-sm nw-comments" data-idx="${idx}" title="التعليقات"><i data-lucide="message-square"></i> <span>التعليقات</span></button>` : ''}
                    <button type="button" class="btn btn-warn-soft btn-sm nw-edit" data-idx="${idx}" title="تعديل"><i data-lucide="pencil"></i> <span>تعديل</span></button>
                    <button type="button" class="btn btn-danger-soft btn-sm nw-del" data-idx="${idx}" title="حذف"><i data-lucide="trash-2"></i> <span>حذف</span></button>
                </div>
            </div>
        `).join('');

        wrap.querySelectorAll('.nw-view').forEach(btn => {
            btn.addEventListener('click', () => {
                const n = this.currentNewsList[Number(btn.dataset.idx)];
                if (n && window.PreviewManager) {
                    PreviewManager.open(n.previewUrl, n.downloadUrl, n.titleAr, n.fileType, n.fileName);
                }
            });
        });

        wrap.querySelectorAll('.nw-comments').forEach(btn => {
            btn.addEventListener('click', () => {
                const n = this.currentNewsList[Number(btn.dataset.idx)];
                if (n) this.openCommentsModerationModal(n);
            });
        });

        wrap.querySelectorAll('.nw-edit').forEach(btn => {
            btn.addEventListener('click', () => {
                const n = this.currentNewsList[Number(btn.dataset.idx)];
                if (!n) return;
                document.getElementById('news-edit-row').value = n.rowNumber;
                document.getElementById('news-edit-fileid').value = n.fileId;
                document.getElementById('news-category').value = n.category;
                document.getElementById('news-title-ar').value = n.titleAr || '';
                document.getElementById('news-title-en').value = n.titleEn || '';
                document.getElementById('news-body-ar').value = n.bodyAr || '';
                document.getElementById('news-body-en').value = n.bodyEn || '';
                document.getElementById('news-pinned').checked = !!n.pinned;
                const allowChk = document.getElementById('news-allow-comments');
                if (allowChk) allowChk.checked = n.allowComments !== false;
                const allowRow = document.getElementById('news-allow-comments-row');
                if (allowRow) allowRow.style.display = n.category === 'announcement' ? 'flex' : 'none';
                const extInp = document.getElementById('news-external-url');
                if (extInp) extInp.value = n.externalUrl || '';
                document.getElementById('news-file-group').style.display = 'none';
                document.getElementById('news-cancel-edit').style.display = 'inline-flex';
                document.getElementById('news-form-title').innerHTML = '<i data-lucide="pencil"></i> تعديل المنشور';
                document.getElementById('news-submit-btn').innerHTML = '<i data-lucide="save"></i> حفظ التعديلات';
                document.getElementById('tab-news').scrollIntoView({ behavior: 'smooth', block: 'start' });
                if (window.lucide) lucide.createIcons();
            });
        });

        wrap.querySelectorAll('.nw-del').forEach(btn => {
            btn.addEventListener('click', async () => {
                const n = this.currentNewsList[Number(btn.dataset.idx)];
                if (!n) return;
                const ok = await this.openConfirmModal({
                    title: 'حذف المنشور نهائياً',
                    message: `هل تريد حذف "${n.titleAr || n.fileName}" ومرفقه نهائياً؟`,
                    confirmText: 'حذف المنشور',
                    danger: true
                });
                if (!ok) return;
                try {
                    if (n.storageType === 'github' && n.githubAssetId) {
                        await AdminApi.deleteFromGitHub(n.githubAssetId, { permission: 'news' });
                    }
                    const r = await AdminApi.callGas('delete_news_file', { rowNumber: n.rowNumber, fileId: n.fileId });
                    if (r.success) {
                        this.toast('تم حذف المنشور ومرفقه', 'success');
                        this.loadNewsList();
                        this.loadOverviewStats();
                    } else {
                        this.toast(r.error || 'فشل الحذف', 'error');
                    }
                } catch (err) {
                    this.toast('تعذر الحذف: ' + err.message, 'error');
                }
            });
        });

        if (window.lucide) lucide.createIcons();
    },

    async openCommentsModerationModal(newsItem) {
        this.openModal(`التعليقات: ${newsItem.titleAr || ''}`, `<p class="text-muted">جاري تحميل التعليقات...</p>`);
        try {
            const res = await AdminApi.callGas('get_news_comments_admin', { newsId: newsItem.fileId });
            const comments = res?.success ? (res.data || []) : [];
            const bodyEl = document.getElementById('admin-modal-body');
            if (!bodyEl) return;

            if (comments.length === 0) {
                bodyEl.innerHTML = `<div class="empty-box"><p>لا توجد تعليقات على هذا الخبر</p></div>`;
                return;
            }

            bodyEl.innerHTML = `<div class="admin-list-wrap">` + comments.map(c => `
                <div class="admin-row-card" data-cid="${this.esc(c.id)}">
                    <div class="admin-row-info">
                        <div class="admin-row-title">${this.esc(c.authorName)}</div>
                        <p style="font-size:0.88rem;color:var(--color-text-muted);margin:4px 0;">${this.esc(c.text)}</p>
                    </div>
                    <div class="admin-row-actions">
                        <button type="button" class="btn btn-danger-soft btn-sm mod-del-cmt" data-cid="${this.esc(c.id)}" title="حذف التعليق"><i data-lucide="trash-2"></i> <span>حذف</span></button>
                    </div>
                </div>
            `).join('') + `</div>`;

            bodyEl.querySelectorAll('.mod-del-cmt').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const cid = btn.dataset.cid;
                    this.setBtnLoading(btn, true, '');
                    const delRes = await AdminApi.callGas('delete_news_comment', { commentId: cid });
                    if (delRes.success) {
                        btn.closest('.admin-row-card').remove();
                        this.toast('تم حذف التعليق', 'success');
                        this.loadNewsList();
                    } else {
                        this.setBtnLoading(btn, false);
                        this.toast(delRes.error || 'فشل الحذف', 'error');
                    }
                });
            });
            if (window.lucide) lucide.createIcons();
        } catch (err) {
            this.toast('تعذر تحميل التعليقات', 'error');
        }
    },

    // =========================================================================
    // TAB 5: SCHEDULE
    // =========================================================================
    bindScheduleTab() {
        document.getElementById('sch-year').addEventListener('change', () => this.loadScheduleList());
        document.getElementById('sch-term').addEventListener('change', () => this.loadScheduleList());
        document.getElementById('sch-refresh-btn').addEventListener('click', () => this.loadScheduleList());
        document.getElementById('sch-cancel-edit').addEventListener('click', () => this.resetScheduleForm());

        document.getElementById('sch-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('sch-submit-btn');
            this.setBtnLoading(btn, true, 'جاري الحفظ...');
            try {
                const res = await AdminApi.callGas('save_schedule_slot', {
                    id: document.getElementById('sch-edit-id').value,
                    year: document.getElementById('sch-year').value,
                    term: document.getElementById('sch-term').value,
                    dayId: document.getElementById('sch-day').value,
                    type: document.getElementById('sch-type').value,
                    time: document.getElementById('sch-time').value.trim(),
                    subjectAr: document.getElementById('sch-subject-ar').value.trim(),
                    subjectEn: document.getElementById('sch-subject-en').value.trim(),
                    room: document.getElementById('sch-room').value.trim()
                });
                if (res.success) {
                    this.toast('تم حفظ الحصة في الجدول', 'success');
                    this.resetScheduleForm();
                    this.loadScheduleList();
                } else {
                    this.toast(res.error || 'فشل الحفظ', 'error');
                }
            } finally {
                this.setBtnLoading(btn, false);
            }
        });
    },

    resetScheduleForm() {
        document.getElementById('sch-form').reset();
        document.getElementById('sch-edit-id').value = '';
        document.getElementById('sch-cancel-edit').style.display = 'none';
        document.getElementById('sch-form-title').innerHTML = '<i data-lucide="calendar-plus"></i> إضافة / تعديل حصة';
        if (window.lucide) lucide.createIcons();
    },

    async loadScheduleList() {
        const yr = document.getElementById('sch-year').value;
        const tm = document.getElementById('sch-term').value;
        const wrap = document.getElementById('admin-schedule-list');
        if (!yr || !tm) return;

        wrap.innerHTML = `<p class="text-muted">جاري التحميل...</p>`;
        const res = await AdminApi.callGas('get_admin_schedule', { year: yr, term: tm });
        if (!res.success) {
            wrap.innerHTML = `<div class="admin-error-box">${this.esc(res.error)}</div>`;
            return;
        }

        const days = res.data?.days || [];
        this.currentScheduleSlots = res.data?.slots || [];

        if (days.length === 0) {
            wrap.innerHTML = `<div class="empty-box"><p>لا توجد حصص مضافة لهذا الترم بعد</p></div>`;
            return;
        }

        wrap.innerHTML = days.map(day => `
            <div style="margin-bottom: 12px;">
                <h4 style="color:var(--color-secondary);margin-bottom:8px;">📅 ${this.esc(day.nameAr)}</h4>
                ${day.slots.map(s => `
                    <div class="admin-row-card" style="margin-bottom:6px;">
                        <div class="admin-row-info">
                            <div class="admin-row-title">${this.esc(s.subjectAr)}</div>
                            <div class="admin-row-meta">
                                <span>🕒 ${this.esc(s.time)}</span>
                                ${s.room ? `<span>📍 ${this.esc(s.room)}</span>` : ''}
                                <span class="badge badge-muted">${s.type === 'lab' ? 'عملي' : s.type === 'exam' ? 'اختبار' : 'محاضرة'}</span>
                            </div>
                        </div>
                        <div class="admin-row-actions">
                            <button type="button" class="btn btn-warn-soft btn-sm sch-edit" data-id="${this.esc(s.id)}" title="تعديل"><i data-lucide="pencil"></i> <span>تعديل</span></button>
                            <button type="button" class="btn btn-danger-soft btn-sm sch-del" data-id="${this.esc(s.id)}" title="حذف"><i data-lucide="trash-2"></i> <span>حذف</span></button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `).join('');

        wrap.querySelectorAll('.sch-edit').forEach(btn => {
            btn.addEventListener('click', () => {
                const s = this.currentScheduleSlots.find(x => x.id === btn.dataset.id);
                if (!s) return;
                document.getElementById('sch-edit-id').value = s.id;
                document.getElementById('sch-day').value = s.dayId;
                document.getElementById('sch-type').value = s.type;
                document.getElementById('sch-time').value = s.time;
                document.getElementById('sch-subject-ar').value = s.subjectAr;
                document.getElementById('sch-subject-en').value = s.subjectEn;
                document.getElementById('sch-room').value = s.room;
                document.getElementById('sch-cancel-edit').style.display = 'inline-flex';
                document.getElementById('sch-form-title').innerHTML = '<i data-lucide="pencil"></i> تعديل الحصة';
                if (window.lucide) lucide.createIcons();
            });
        });

        wrap.querySelectorAll('.sch-del').forEach(btn => {
            btn.addEventListener('click', async () => {
                const ok = await this.openConfirmModal({
                    title: 'حذف حصة',
                    message: 'هل تريد حذف هذه الحصة من الجدول الدراسي؟',
                    confirmText: 'حذف الحصة',
                    danger: true
                });
                if (!ok) return;
                const r = await AdminApi.callGas('delete_schedule_slot', { id: btn.dataset.id });
                if (r.success) { this.toast('تم الحذف', 'success'); this.loadScheduleList(); }
                else this.toast(r.error || 'فشل الحذف', 'error');
            });
        });

        if (window.lucide) lucide.createIcons();
    },

    // =========================================================================
    // TAB 6: SUPER ADMIN (ADMINS, AUDIT LOG, SITE SETTINGS)
    // =========================================================================
    bindSuperTab() {
        document.querySelectorAll('.super-subtab').forEach(btn => {
            btn.addEventListener('click', () => {
                const target = btn.dataset.subtab;
                document.querySelectorAll('.super-subtab').forEach(b => b.classList.toggle('active', b === btn));
                document.querySelectorAll('.super-subpanel').forEach(p => {
                    p.style.display = p.id === `subtab-${target}` ? 'block' : 'none';
                });
                if (target === 'audit') this.loadAuditLog();
                if (target === 'admins') this.loadAdminsList();
                if (target === 'settings') this.loadSiteSettingsForm();
            });
        });

        const roleSel = document.getElementById('adm-role');
        const scopesWrap = document.getElementById('adm-scopes-wrap');
        roleSel.addEventListener('change', () => {
            scopesWrap.style.display = roleSel.value === 'super_admin' ? 'none' : 'block';
        });

        const yearAll = document.getElementById('adm-year-all');
        const yearOthers = Array.from(document.querySelectorAll('input[name="adm-year"]:not(#adm-year-all)'));
        yearAll.addEventListener('change', () => {
            if (yearAll.checked) yearOthers.forEach(c => { c.checked = false; });
        });
        yearOthers.forEach(c => {
            c.addEventListener('change', () => {
                if (c.checked) yearAll.checked = false;
                if (!yearAll.checked && !yearOthers.some(x => x.checked)) yearAll.checked = true;
            });
        });

        document.getElementById('adm-cancel-edit').addEventListener('click', () => this.resetAdminForm());
        document.getElementById('adm-refresh-btn').addEventListener('click', () => this.loadAdminsList());
        document.getElementById('audit-refresh-btn').addEventListener('click', () => this.loadAuditLog());

        document.getElementById('adm-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const editId = document.getElementById('adm-edit-id').value;
            const role = document.getElementById('adm-role').value;
            const perms = Array.from(document.querySelectorAll('input[name="adm-perm"]:checked')).map(c => c.value);
            const years = Array.from(document.querySelectorAll('input[name="adm-year"]:checked')).map(c => c.value);
            const password = document.getElementById('adm-password').value;

            if (!editId && password.length < 6) {
                this.toast('كلمة المرور يجب أن تكون 6 أحرف فأكثر', 'error');
                return;
            }

            const payload = {
                displayName: document.getElementById('adm-display-name').value.trim(),
                username: document.getElementById('adm-username').value.trim(),
                role,
                status: document.getElementById('adm-status').value,
                permissions: perms,
                allowedYears: years.length ? years : ['all']
            };

            const btn = document.getElementById('adm-submit-btn');
            this.setBtnLoading(btn, true, 'جاري الحفظ...');
            try {
                let res;
                if (editId) {
                    payload.id = editId;
                    if (password) payload.newPassword = password;
                    res = await AdminApi.callGas('update_admin', payload);
                } else {
                    payload.password = password;
                    res = await AdminApi.callGas('create_admin', payload);
                }

                if (res.success) {
                    this.toast(editId ? 'تم تحديث بيانات المشرف' : 'تم إنشاء حساب المشرف', 'success');
                    this.resetAdminForm();
                    this.loadAdminsList();
                } else {
                    this.toast(res.error || 'فشل الحفظ', 'error');
                }
            } finally {
                this.setBtnLoading(btn, false);
            }
        });

        document.getElementById('settings-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = e.target.querySelector('button[type="submit"]');
            this.setBtnLoading(btn, true, 'جاري الحفظ...');
            try {
                const res = await AdminApi.callGas('update_site_settings', {
                    settings: {
                        whatsapp: document.getElementById('set-whatsapp').value.trim(),
                        telegram: document.getElementById('set-telegram').value.trim(),
                        instagram: document.getElementById('set-instagram').value.trim(),
                        github: document.getElementById('set-github').value.trim(),
                        bannerActive: document.getElementById('set-banner-active').checked ? 'true' : 'false',
                        bannerAr: document.getElementById('set-banner-ar').value.trim(),
                        bannerEn: document.getElementById('set-banner-en').value.trim()
                    }
                });
                if (res.success) {
                    this.toast('تم حفظ إعدادات الموقع', 'success');
                } else {
                    this.toast(res.error || 'فشل الحفظ', 'error');
                }
            } finally {
                this.setBtnLoading(btn, false);
            }
        });
    },

    resetAdminForm() {
        document.getElementById('adm-form').reset();
        document.getElementById('adm-edit-id').value = '';
        document.getElementById('adm-username').disabled = false;
        document.getElementById('adm-scopes-wrap').style.display = 'block';
        document.getElementById('adm-pass-label').textContent = 'كلمة المرور (6 أحرف فأكثر)';
        document.getElementById('adm-cancel-edit').style.display = 'none';
        document.getElementById('adm-form-title').innerHTML = '<i data-lucide="user-plus"></i> إضافة / تعديل مشرف';
        if (window.lucide) lucide.createIcons();
    },

    async loadAdminsList() {
        if (!this.hasPerm('super_admin')) return;
        const wrap = document.getElementById('admins-list-wrap');
        wrap.innerHTML = `<p class="text-muted">جاري التحميل...</p>`;

        const res = await AdminApi.callGas('list_admins');
        if (!res.success) {
            wrap.innerHTML = `<div class="admin-error-box">${this.esc(res.error)}</div>`;
            return;
        }
        this.currentAdminsList = res.data || [];

        wrap.innerHTML = this.currentAdminsList.map(a => {
            const yearsLabel = a.role === 'super_admin' || (a.allowedYears || []).includes('all')
                ? 'جميع السنوات'
                : (a.allowedYears || []).map(y => this.formatYear(y)).join('، ');
            const permsLabel = a.role === 'super_admin'
                ? 'صلاحية كاملة'
                : (a.permissions || []).map(p => this.PERM_LABELS[p] || p).join(' • ') || 'بدون صلاحيات';

            return `
                <div class="admin-row-card">
                    <div class="admin-row-info">
                        <div class="admin-row-title">
                            ${a.role === 'super_admin' ? '👑' : '🛡️'} ${this.esc(a.displayName)}
                            <span style="font-size:0.8rem;color:var(--color-text-muted);font-weight:400;">(@${this.esc(a.username)})</span>
                        </div>
                        <div class="admin-row-meta">
                            <span class="badge ${a.status === 'active' ? 'badge-accent' : 'badge-danger'}">${a.status === 'active' ? 'نشط' : 'معطّل'}</span>
                            <span>📅 ${this.esc(yearsLabel)}</span>
                            <span>🔑 ${this.esc(permsLabel)}</span>
                        </div>
                    </div>
                    <div class="admin-row-actions">
                        <button type="button" class="btn btn-warn-soft btn-sm adm-edit" data-id="${this.esc(a.id)}" title="تعديل"><i data-lucide="pencil"></i> <span>تعديل</span></button>
                        ${a.id !== this.admin.id ? `<button type="button" class="btn btn-danger-soft btn-sm adm-del" data-id="${this.esc(a.id)}" data-name="${this.esc(a.displayName)}" title="حذف"><i data-lucide="trash-2"></i> <span>حذف</span></button>` : ''}
                    </div>
                </div>
            `;
        }).join('');

        wrap.querySelectorAll('.adm-edit').forEach(btn => {
            btn.addEventListener('click', () => {
                const a = this.currentAdminsList.find(x => x.id === btn.dataset.id);
                if (!a) return;
                document.getElementById('adm-edit-id').value = a.id;
                document.getElementById('adm-display-name').value = a.displayName;
                document.getElementById('adm-username').value = a.username;
                document.getElementById('adm-username').disabled = true;
                document.getElementById('adm-password').value = '';
                document.getElementById('adm-pass-label').textContent = 'كلمة مرور جديدة (اتركه فارغاً للإبقاء على الحالية)';
                document.getElementById('adm-role').value = a.role;
                document.getElementById('adm-status').value = a.status;
                document.getElementById('adm-scopes-wrap').style.display = a.role === 'super_admin' ? 'none' : 'block';

                document.querySelectorAll('input[name="adm-perm"]').forEach(c => {
                    c.checked = (a.permissions || []).includes(c.value);
                });
                const years = a.allowedYears || ['all'];
                document.querySelectorAll('input[name="adm-year"]').forEach(c => {
                    c.checked = years.includes(c.value);
                });

                document.getElementById('adm-cancel-edit').style.display = 'inline-flex';
                document.getElementById('adm-form-title').innerHTML = '<i data-lucide="pencil"></i> تعديل المشرف';
                if (window.lucide) lucide.createIcons();
            });
        });

        wrap.querySelectorAll('.adm-del').forEach(btn => {
            btn.addEventListener('click', async () => {
                const ok = await this.openConfirmModal({
                    title: 'حذف حساب مشرف',
                    message: `هل تريد حذف حساب المشرف "${btn.dataset.name}" نهائياً؟`,
                    confirmText: 'حذف المشرف',
                    danger: true
                });
                if (!ok) return;
                const r = await AdminApi.callGas('delete_admin', { id: btn.dataset.id });
                if (r.success) { this.toast('تم حذف المشرف', 'success'); this.loadAdminsList(); }
                else this.toast(r.error || 'تعذر الحذف', 'error');
            });
        });

        if (window.lucide) lucide.createIcons();
    },

    async loadAuditLog() {
        const wrap = document.getElementById('audit-log-wrap');
        wrap.innerHTML = `<p class="text-muted">جاري تحميل السجل...</p>`;
        const res = await AdminApi.callGas('get_audit_log', { limit: 100 });
        if (!res.success) {
            wrap.innerHTML = `<div class="admin-error-box">${this.esc(res.error)}</div>`;
            return;
        }
        const logs = res.data || [];
        if (logs.length === 0) {
            wrap.innerHTML = `<div class="empty-box"><p>لا توجد عمليات مسجلة بعد</p></div>`;
            return;
        }
        wrap.innerHTML = logs.map(l => `
            <div class="admin-row-card">
                <div class="admin-row-info">
                    <div class="admin-row-title">${this.esc(l.action)} — ${this.esc(l.target)}</div>
                    <div class="admin-row-meta">
                        <span>👤 ${this.esc(l.displayName || l.username)}</span>
                        <span>🕒 ${this.esc(l.timestamp)}</span>
                        ${l.details ? `<span>ℹ️ ${this.esc(l.details)}</span>` : ''}
                    </div>
                </div>
            </div>
        `).join('');
    },

    async loadSiteSettingsForm() {
        try {
            const res = await fetch(`${APP_CONFIG.API_URL}?action=siteConfig&t=${Date.now()}`);
            const json = await res.json();
            if (json.success && json.data) {
                const s = json.data;
                document.getElementById('set-whatsapp').value = s.whatsapp || '';
                document.getElementById('set-telegram').value = s.telegram || '';
                document.getElementById('set-instagram').value = s.instagram || '';
                document.getElementById('set-github').value = s.github || '';
                document.getElementById('set-banner-active').checked = s.bannerActive === 'true';
                document.getElementById('set-banner-ar').value = s.bannerAr || '';
                document.getElementById('set-banner-en').value = s.bannerEn || '';
            }
        } catch {}
    }
};

document.addEventListener('DOMContentLoaded', () => {
    AdminApp.init();
});
