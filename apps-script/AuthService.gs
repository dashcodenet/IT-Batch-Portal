/**
 * Auth & Admin Service - إدارة الحسابات والصلاحيات والجلسات وسجل النشاط
 */

var AuthService = {
  _getSS: function() {
    return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  },

  _ensureSheet: function(name, headers) {
    const ss = this._getSS();
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      if (headers && headers.length) {
        sheet.appendRow(headers);
        sheet.setFrozenRows(1);
      }
    } else if (sheet.getLastRow() === 0 && headers && headers.length) {
      sheet.appendRow(headers);
      sheet.setFrozenRows(1);
    }
    return sheet;
  },

  ensureAuthSheets: function() {
    const admins = this._ensureSheet(CONFIG.ADMINS_SHEET, [
      'id', 'username', 'passwordHash', 'salt', 'displayName',
      'role', 'permissions', 'allowedYears', 'status', 'createdAt', 'lastLogin'
    ]);
    const sessions = this._ensureSheet(CONFIG.SESSIONS_SHEET, [
      'token', 'adminId', 'username', 'expiresAt', 'createdAt', 'userAgent'
    ]);
    const audit = this._ensureSheet(CONFIG.AUDIT_SHEET, [
      'timestamp', 'adminId', 'username', 'displayName', 'action', 'target', 'details'
    ]);
    const settings = this._ensureSheet(CONFIG.SETTINGS_SHEET, [
      'key', 'value'
    ]);
    return { admins, sessions, audit, settings };
  },

  _bytesToHex: function(bytes) {
    return bytes.map(function(b) {
      const v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    }).join('');
  },

  hashPassword: function(password, salt) {
    const raw = Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      String(salt) + ':' + String(password),
      Utilities.Charset.UTF_8
    );
    return this._bytesToHex(raw);
  },

  generateToken: function(prefix) {
    const seed = Utilities.getUuid() + '|' + Date.now() + '|' + Math.random();
    const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, seed, Utilities.Charset.UTF_8);
    return (prefix ? prefix + '_' : '') + this._bytesToHex(digest);
  },

  _parseList: function(raw, fallback) {
    if (Array.isArray(raw)) return raw.map(function(x) { return String(x).trim(); }).filter(Boolean);
    const str = String(raw || '').trim();
    if (!str) return fallback || [];
    if (str.startsWith('[')) {
      try {
        const parsed = JSON.parse(str);
        if (Array.isArray(parsed)) return parsed.map(function(x) { return String(x).trim(); }).filter(Boolean);
      } catch (e) {}
    }
    return str.split(',').map(function(x) { return x.trim(); }).filter(Boolean);
  },

  _rowToAdmin: function(row, rowNumber) {
    const role = String(row[5] || 'admin').trim();
    const perms = role === 'super_admin'
      ? CONFIG.ALL_PERMISSIONS.slice()
      : this._parseList(row[6], []);
    const years = role === 'super_admin'
      ? ['all']
      : this._parseList(row[7], ['all']);

    return {
      rowNumber: rowNumber,
      id: String(row[0] || '').trim(),
      username: String(row[1] || '').trim().toLowerCase(),
      passwordHash: String(row[2] || '').trim(),
      salt: String(row[3] || '').trim(),
      displayName: String(row[4] || row[1] || '').trim(),
      role: role,
      permissions: perms,
      allowedYears: years,
      status: String(row[8] || 'active').trim().toLowerCase(),
      createdAt: formatDisplayDate(row[9]),
      lastLogin: row[10] ? String(row[10]) : ''
    };
  },

  _publicAdmin: function(admin) {
    return {
      id: admin.id,
      username: admin.username,
      displayName: admin.displayName,
      role: admin.role,
      permissions: admin.permissions,
      allowedYears: admin.allowedYears,
      status: admin.status,
      createdAt: admin.createdAt,
      lastLogin: admin.lastLogin
    };
  },

  _getAllAdmins: function() {
    const sheet = this._ensureSheet(CONFIG.ADMINS_SHEET, [
      'id', 'username', 'passwordHash', 'salt', 'displayName',
      'role', 'permissions', 'allowedYears', 'status', 'createdAt', 'lastLogin'
    ]);
    const data = sheet.getDataRange().getValues();
    const list = [];
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] && data[i][1]) {
        list.push(this._rowToAdmin(data[i], i + 1));
      }
    }
    return { sheet: sheet, list: list };
  },

  getSetupStatus: function() {
    try {
      this.ensureAuthSheets();
      const { list } = this._getAllAdmins();
      return createJsonResponse({
        success: true,
        data: { needsSetup: list.length === 0 }
      });
    } catch (e) {
      return createJsonResponse({ success: false, error: e.message });
    }
  },

  setupSuperAdmin: function(payload) {
    try {
      this.ensureAuthSheets();
      const { sheet, list } = this._getAllAdmins();
      if (list.length > 0) {
        return createJsonResponse({ success: false, error: 'تم تأسيس الحساب الرئيسي مسبقاً. يرجى تسجيل الدخول.' });
      }

      const username = String(payload.username || '').trim().toLowerCase();
      const password = String(payload.password || '');
      const displayName = String(payload.displayName || 'المسؤول الرئيسي').trim();

      if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
        return createJsonResponse({ success: false, error: 'اسم المستخدم يجب أن يكون 3-32 حرفاً إنجليزياً أو أرقاماً بدون مسافات.' });
      }
      if (password.length < 6) {
        return createJsonResponse({ success: false, error: 'كلمة المرور يجب أن لا تقل عن 6 أحرف.' });
      }

      const salt = this.generateToken('slt').slice(0, 20);
      const hash = this.hashPassword(password, salt);
      const id = 'adm_root';
      const now = new Date();

      sheet.appendRow([
        id,
        username,
        hash,
        salt,
        displayName,
        'super_admin',
        JSON.stringify(CONFIG.ALL_PERMISSIONS),
        JSON.stringify(['all']),
        'active',
        now,
        now
      ]);

      const admin = {
        id: id,
        username: username,
        displayName: displayName,
        role: 'super_admin',
        permissions: CONFIG.ALL_PERMISSIONS.slice(),
        allowedYears: ['all'],
        status: 'active',
        createdAt: formatDisplayDate(now),
        lastLogin: formatDisplayDate(now)
      };

      const token = this._createSession(admin, payload.userAgent || '');
      this.logAudit(admin, 'setup_super_admin', username, 'تأسيس الحساب الرئيسي الأول');

      return createJsonResponse({
        success: true,
        data: { token: token, admin: admin }
      });
    } catch (e) {
      return createJsonResponse({ success: false, error: e.message });
    }
  },

  _createSession: function(admin, userAgent) {
    const { sessions } = this.ensureAuthSheets();
    const nowMs = Date.now();
    const expiresAt = nowMs + CONFIG.SESSION_TTL_MS;
    const token = this.generateToken('ses');

    // تنظيف الجلسات المنتهية بشكل دوري (حد أقصى سريع)
    const rows = sessions.getDataRange().getValues();
    for (let i = rows.length - 1; i >= 1; i--) {
      const exp = Number(rows[i][3] || 0);
      if (!rows[i][0] || (exp > 0 && exp < nowMs)) {
        sessions.deleteRow(i + 1);
      }
    }

    sessions.appendRow([
      token,
      admin.id,
      admin.username,
      expiresAt,
      new Date(nowMs),
      String(userAgent || '').slice(0, 120)
    ]);
    return token;
  },

  login: function(payload) {
    try {
      this.ensureAuthSheets();
      const username = String(payload.username || '').trim().toLowerCase();
      const password = String(payload.password || '');

      if (!username || !password) {
        return createJsonResponse({ success: false, error: 'أدخل اسم المستخدم وكلمة المرور.' });
      }

      const { sheet, list } = this._getAllAdmins();
      const found = list.find(function(a) { return a.username === username; });

      if (!found) {
        return createJsonResponse({ success: false, error: 'بيانات الدخول غير صحيحة.' });
      }
      if (found.status !== 'active') {
        return createJsonResponse({ success: false, error: 'تم تعطيل هذا الحساب من قِبل المسؤول الرئيسي.' });
      }

      const computed = this.hashPassword(password, found.salt);
      if (computed !== found.passwordHash) {
        return createJsonResponse({ success: false, error: 'بيانات الدخول غير صحيحة.' });
      }

      const now = new Date();
      sheet.getRange(found.rowNumber, 11).setValue(now);
      found.lastLogin = formatDisplayDate(now);

      const token = this._createSession(found, payload.userAgent || '');
      const pubAdmin = this._publicAdmin(found);
      this.logAudit(pubAdmin, 'login', found.username, 'تسجيل دخول للوحة التحكم');

      return createJsonResponse({
        success: true,
        data: { token: token, admin: pubAdmin }
      });
    } catch (e) {
      return createJsonResponse({ success: false, error: e.message });
    }
  },

  logout: function(token) {
    try {
      if (!token) return createJsonResponse({ success: true });
      const { sessions } = this.ensureAuthSheets();
      const data = sessions.getDataRange().getValues();
      for (let i = data.length - 1; i >= 1; i--) {
        if (String(data[i][0] || '').trim() === String(token).trim()) {
          sessions.deleteRow(i + 1);
        }
      }
      return createJsonResponse({ success: true });
    } catch (e) {
      return createJsonResponse({ success: false, error: e.message });
    }
  },

  authenticate: function(token, requiredPermission, targetYear) {
    const cleanToken = String(token || '').trim();
    if (!cleanToken) {
      return { ok: false, code: 'UNAUTHORIZED', error: 'الجلسة غير صالحة، يرجى تسجيل الدخول.' };
    }

    const { sessions } = this.ensureAuthSheets();
    const sData = sessions.getDataRange().getValues();
    let matchedSession = null;
    for (let i = 1; i < sData.length; i++) {
      if (String(sData[i][0] || '').trim() === cleanToken) {
        matchedSession = { row: i + 1, adminId: String(sData[i][1] || '').trim(), expiresAt: Number(sData[i][3] || 0) };
        break;
      }
    }

    if (!matchedSession) {
      return { ok: false, code: 'UNAUTHORIZED', error: 'انتهت الجلسة، يرجى تسجيل الدخول مجدداً.' };
    }

    if (matchedSession.expiresAt && matchedSession.expiresAt < Date.now()) {
      sessions.deleteRow(matchedSession.row);
      return { ok: false, code: 'UNAUTHORIZED', error: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.' };
    }

    const { list } = this._getAllAdmins();
    const admin = list.find(function(a) { return a.id === matchedSession.adminId; });
    if (!admin) {
      return { ok: false, code: 'UNAUTHORIZED', error: 'الحساب غير موجود.' };
    }
    if (admin.status !== 'active') {
      return { ok: false, code: 'FORBIDDEN', error: 'الحساب معطّل حالياً.' };
    }

    if (admin.role !== 'super_admin') {
      if (requiredPermission === 'super_admin') {
        return { ok: false, code: 'FORBIDDEN', error: 'هذا الإجراء مخصص للحساب الرئيسي فقط.' };
      }
      if (requiredPermission && admin.permissions.indexOf(requiredPermission) === -1) {
        return { ok: false, code: 'FORBIDDEN', error: 'ليست لديك صلاحية لتنفيذ هذا الإجراء.' };
      }
      if (targetYear) {
        const ny = normalizeYear(targetYear);
        if (admin.allowedYears.indexOf('all') === -1 && admin.allowedYears.indexOf(ny) === -1) {
          return { ok: false, code: 'FORBIDDEN', error: 'ليست لديك صلاحية على هذه السنة الدراسية.' };
        }
      }
    }

    return { ok: true, admin: this._publicAdmin(admin) };
  },

  verifySessionResponse: function(payload) {
    const auth = this.authenticate(payload.token, payload.permission || null, payload.year || null);
    if (!auth.ok) {
      return createJsonResponse({ success: false, code: auth.code, error: auth.error });
    }
    return createJsonResponse({ success: true, data: { admin: auth.admin } });
  },

  changeOwnPassword: function(payload) {
    const auth = this.authenticate(payload.token);
    if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });

    const oldPass = String(payload.oldPassword || '');
    const newPass = String(payload.newPassword || '');
    if (newPass.length < 6) {
      return createJsonResponse({ success: false, error: 'كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف.' });
    }

    const { sheet, list } = this._getAllAdmins();
    const record = list.find(function(a) { return a.id === auth.admin.id; });
    if (!record) return createJsonResponse({ success: false, error: 'الحساب غير موجود.' });

    if (this.hashPassword(oldPass, record.salt) !== record.passwordHash) {
      return createJsonResponse({ success: false, error: 'كلمة المرور الحالية غير صحيحة.' });
    }

    const newSalt = this.generateToken('slt').slice(0, 20);
    const newHash = this.hashPassword(newPass, newSalt);
    sheet.getRange(record.rowNumber, 3).setValue(newHash);
    sheet.getRange(record.rowNumber, 4).setValue(newSalt);

    this.logAudit(auth.admin, 'change_password', auth.admin.username, 'تغيير كلمة المرور الشخصية');
    return createJsonResponse({ success: true });
  },

  listAdmins: function(token) {
    const auth = this.authenticate(token, 'super_admin');
    if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });

    const { list } = this._getAllAdmins();
    const self = this;
    return createJsonResponse({
      success: true,
      data: list.map(function(a) { return self._publicAdmin(a); })
    });
  },

  createAdmin: function(token, payload) {
    const auth = this.authenticate(token, 'super_admin');
    if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });

    const username = String(payload.username || '').trim().toLowerCase();
    const password = String(payload.password || '');
    const displayName = String(payload.displayName || username).trim();
    const role = payload.role === 'super_admin' ? 'super_admin' : 'admin';

    if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
      return createJsonResponse({ success: false, error: 'اسم المستخدم يجب أن يكون 3-32 حرفاً إنجليزياً أو أرقاماً بدون مسافات.' });
    }
    if (password.length < 6) {
      return createJsonResponse({ success: false, error: 'كلمة المرور يجب أن لا تقل عن 6 أحرف.' });
    }

    const { sheet, list } = this._getAllAdmins();
    if (list.some(function(a) { return a.username === username; })) {
      return createJsonResponse({ success: false, error: 'اسم المستخدم موجود مسبقاً.' });
    }

    const perms = role === 'super_admin'
      ? CONFIG.ALL_PERMISSIONS.slice()
      : this._parseList(payload.permissions, []).filter(function(p) { return CONFIG.ALL_PERMISSIONS.indexOf(p) !== -1; });
    const years = role === 'super_admin'
      ? ['all']
      : this._parseList(payload.allowedYears, ['all']);

    if (years.length === 0) years.push('all');

    const id = 'adm_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    const salt = this.generateToken('slt').slice(0, 20);
    const hash = this.hashPassword(password, salt);
    const now = new Date();

    sheet.appendRow([
      id,
      username,
      hash,
      salt,
      displayName,
      role,
      JSON.stringify(perms),
      JSON.stringify(years),
      'active',
      now,
      ''
    ]);

    this.logAudit(auth.admin, 'create_admin', username, 'دور: ' + role + ' | سنوات: ' + years.join(','));
    return createJsonResponse({ success: true, data: { id: id } });
  },

  updateAdmin: function(token, payload) {
    const auth = this.authenticate(token, 'super_admin');
    if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });

    const targetId = String(payload.id || '').trim();
    if (!targetId) return createJsonResponse({ success: false, error: 'معرف المشرف مطلوب.' });

    const { sheet, list } = this._getAllAdmins();
    const record = list.find(function(a) { return a.id === targetId; });
    if (!record) return createJsonResponse({ success: false, error: 'المشرف غير موجود.' });

    const activeSupers = list.filter(function(a) { return a.role === 'super_admin' && a.status === 'active'; });
    const newRole = payload.role === 'super_admin' ? 'super_admin' : (payload.role === 'admin' ? 'admin' : record.role);
    const newStatus = payload.status === 'disabled' ? 'disabled' : (payload.status === 'active' ? 'active' : record.status);

    if (record.role === 'super_admin' && activeSupers.length <= 1 && (newRole !== 'super_admin' || newStatus !== 'active')) {
      return createJsonResponse({ success: false, error: 'لا يمكن تعطيل أو تخفيض صلاحية آخر مسؤول رئيسي نشط.' });
    }

    const displayName = payload.displayName !== undefined ? String(payload.displayName).trim() : record.displayName;
    const perms = newRole === 'super_admin'
      ? CONFIG.ALL_PERMISSIONS.slice()
      : (payload.permissions !== undefined
          ? this._parseList(payload.permissions, []).filter(function(p) { return CONFIG.ALL_PERMISSIONS.indexOf(p) !== -1; })
          : record.permissions);
    const years = newRole === 'super_admin'
      ? ['all']
      : (payload.allowedYears !== undefined ? this._parseList(payload.allowedYears, ['all']) : record.allowedYears);

    sheet.getRange(record.rowNumber, 5).setValue(displayName || record.username);
    sheet.getRange(record.rowNumber, 6).setValue(newRole);
    sheet.getRange(record.rowNumber, 7).setValue(JSON.stringify(perms));
    sheet.getRange(record.rowNumber, 8).setValue(JSON.stringify(years.length ? years : ['all']));
    sheet.getRange(record.rowNumber, 9).setValue(newStatus);

    if (payload.newPassword && String(payload.newPassword).length >= 6) {
      const salt = this.generateToken('slt').slice(0, 20);
      const hash = this.hashPassword(String(payload.newPassword), salt);
      sheet.getRange(record.rowNumber, 3).setValue(hash);
      sheet.getRange(record.rowNumber, 4).setValue(salt);
    }

    // إذا تم تعطيل الحساب نحذف جلساته الفعالة
    if (newStatus === 'disabled') {
      this._revokeSessionsForAdmin(targetId);
    }

    this.logAudit(auth.admin, 'update_admin', record.username, 'حالة: ' + newStatus + ' | صلاحيات: ' + perms.join(','));
    return createJsonResponse({ success: true });
  },

  deleteAdmin: function(token, targetId) {
    const auth = this.authenticate(token, 'super_admin');
    if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });

    const id = String(targetId || '').trim();
    if (!id) return createJsonResponse({ success: false, error: 'معرف المشرف مطلوب.' });
    if (id === auth.admin.id) {
      return createJsonResponse({ success: false, error: 'لا يمكنك حذف حسابك الشخصي أثناء تسجيل الدخول.' });
    }

    const { sheet, list } = this._getAllAdmins();
    const record = list.find(function(a) { return a.id === id; });
    if (!record) return createJsonResponse({ success: false, error: 'المشرف غير موجود.' });

    const activeSupers = list.filter(function(a) { return a.role === 'super_admin' && a.status === 'active'; });
    if (record.role === 'super_admin' && activeSupers.length <= 1) {
      return createJsonResponse({ success: false, error: 'لا يمكن حذف آخر مسؤول رئيسي.' });
    }

    sheet.deleteRow(record.rowNumber);
    this._revokeSessionsForAdmin(id);
    this.logAudit(auth.admin, 'delete_admin', record.username, 'حذف حساب مشرف');
    return createJsonResponse({ success: true });
  },

  _revokeSessionsForAdmin: function(adminId) {
    const { sessions } = this.ensureAuthSheets();
    const data = sessions.getDataRange().getValues();
    for (let i = data.length - 1; i >= 1; i--) {
      if (String(data[i][1] || '').trim() === String(adminId).trim()) {
        sessions.deleteRow(i + 1);
      }
    }
  },

  logAudit: function(admin, action, target, details) {
    try {
      const { audit } = this.ensureAuthSheets();
      audit.appendRow([
        new Date(),
        admin ? admin.id : '',
        admin ? admin.username : '',
        admin ? admin.displayName : '',
        String(action || ''),
        String(target || ''),
        String(details || '')
      ]);
    } catch (e) {
      Logger.log('Audit error: ' + e.message);
    }
  },

  getAuditLog: function(token, limit) {
    const auth = this.authenticate(token, 'super_admin');
    if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });

    const { audit } = this.ensureAuthSheets();
    const data = audit.getDataRange().getValues();
    const maxItems = Math.min(parseInt(limit || '100', 10) || 100, 300);
    const items = [];

    for (let i = data.length - 1; i >= 1 && items.length < maxItems; i--) {
      const r = data[i];
      if (!r[0]) continue;
      items.push({
        timestamp: r[0] instanceof Date ? Utilities.formatDate(r[0], Session.getScriptTimeZone() || 'Asia/Riyadh', 'yyyy-MM-dd HH:mm') : String(r[0]),
        adminId: String(r[1] || ''),
        username: String(r[2] || ''),
        displayName: String(r[3] || ''),
        action: String(r[4] || ''),
        target: String(r[5] || ''),
        details: String(r[6] || '')
      });
    }

    return createJsonResponse({ success: true, data: items });
  },

  getSiteSettingsData: function() {
    const { settings } = this.ensureAuthSheets();
    const data = settings.getDataRange().getValues();
    const defaults = {
      whatsapp: 'https://wa.me/774828273',
      telegram: '',
      instagram: '',
      github: '',
      bannerActive: 'false',
      bannerAr: '',
      bannerEn: ''
    };
    for (let i = 1; i < data.length; i++) {
      const k = String(data[i][0] || '').trim();
      if (k) defaults[k] = String(data[i][1] || '').trim();
    }
    return defaults;
  },

  getSiteSettings: function() {
    try {
      return createJsonResponse({ success: true, data: this.getSiteSettingsData() });
    } catch (e) {
      return createJsonResponse({ success: false, error: e.message });
    }
  },

  updateSiteSettings: function(token, newSettings) {
    const auth = this.authenticate(token, 'super_admin');
    if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });

    try {
      const { settings } = this.ensureAuthSheets();
      const allowedKeys = ['whatsapp', 'telegram', 'instagram', 'github', 'bannerActive', 'bannerAr', 'bannerEn'];
      const data = settings.getDataRange().getValues();
      const rowMap = {};
      for (let i = 1; i < data.length; i++) {
        const k = String(data[i][0] || '').trim();
        if (k) rowMap[k] = i + 1;
      }

      allowedKeys.forEach(function(k) {
        if (newSettings && newSettings[k] !== undefined) {
          const val = String(newSettings[k]).trim();
          if (rowMap[k]) {
            settings.getRange(rowMap[k], 2).setValue(val);
          } else {
            settings.appendRow([k, val]);
          }
        }
      });

      this.logAudit(auth.admin, 'update_site_settings', 'SiteSettings', 'تحديث روابط وإعدادات الموقع');
      return createJsonResponse({ success: true, data: this.getSiteSettingsData() });
    } catch (e) {
      return createJsonResponse({ success: false, error: e.message });
    }
  }
};
