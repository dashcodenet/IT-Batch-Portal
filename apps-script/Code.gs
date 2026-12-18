function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) return createJsonResponse({ success: false, error: "لا توجد بيانات" });
    const payload = JSON.parse(e.postData.contents);
    const action = payload.action;

    // ===== 1. المصادقة وإدارة الحسابات (لا تحتاج توكن مسبق: setup / login) =====
    if (action === 'setup_super_admin') return AuthService.setupSuperAdmin(payload);
    if (action === 'login') return AuthService.login(payload);
    if (action === 'logout') return AuthService.logout(payload.token);
    if (action === 'verify_session') return AuthService.verifySessionResponse(payload);
    if (action === 'change_password') return AuthService.changeOwnPassword(payload);

    // ===== 2. إجراءات الحساب الرئيسي فقط (Super Admin) =====
    if (action === 'list_admins') return AuthService.listAdmins(payload.token);
    if (action === 'create_admin') return AuthService.createAdmin(payload.token, payload);
    if (action === 'update_admin') return AuthService.updateAdmin(payload.token, payload);
    if (action === 'delete_admin') return AuthService.deleteAdmin(payload.token, payload.id);
    if (action === 'get_audit_log') return AuthService.getAuditLog(payload.token, payload.limit);
    if (action === 'update_site_settings') return AuthService.updateSiteSettings(payload.token, payload.settings);

    // ===== 2b. تفاعل الطلاب العام مع الأخبار (بدون توكن أدمن) =====
    if (action === 'toggle_news_like') return NewsService.toggleLike(payload.newsId, payload.deviceId);
    if (action === 'add_news_comment') return NewsService.addComment(payload.newsId, payload.authorName, payload.text);

    // ===== 3. إجراءات لوحة الأدمن المحمية بالجلسة والصلاحيات =====
    if (action === 'get_admin_overview') {
      const auth = AuthService.authenticate(payload.token);
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return ArchiveService.getAdminOverview(auth.admin);
    }

    if (action === 'check_duplicate_file') {
      const auth = AuthService.authenticate(payload.token, 'upload', payload.year);
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return ArchiveService.checkDuplicateFile(payload);
    }

    if (action === 'save_academic_file') {
      const auth = AuthService.authenticate(payload.token, 'upload', payload.year);
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return ArchiveService.saveAcademicFile(payload, auth.admin);
    }
    if (action === 'delete_academic_file') {
      const auth = AuthService.authenticate(payload.token, 'delete');
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return ArchiveService.deleteAcademicFile(payload.rowNumber, payload.fileId, auth.admin);
    }
    if (action === 'rename_academic_file') {
      const auth = AuthService.authenticate(payload.token, 'edit');
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return ArchiveService.renameAcademicFile(payload.rowNumber, payload.newName, payload.fileId, auth.admin);
    }
    if (action === 'move_academic_file') {
      const auth = AuthService.authenticate(payload.token, 'edit', payload.year);
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return ArchiveService.moveAcademicFile(payload, auth.admin);
    }
    if (action === 'get_admin_data') {
      const auth = AuthService.authenticate(payload.token, null, payload.year);
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return ArchiveService.getAdminData(payload.level, payload.year, payload.term, payload.subject, payload.type, payload.category, auth.admin);
    }

    if (action === 'get_curriculum_data') {
      const auth = AuthService.authenticate(payload.token);
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return CurriculumService.getCurriculumData(payload.level, payload.year, payload.term, auth.admin);
    }
    if (action === 'add_subject') {
      const auth = AuthService.authenticate(payload.token, 'subjects', payload.year);
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return CurriculumService.addSubject(payload.year, payload.term, payload.subject, auth.admin);
    }
    if (action === 'delete_subject') {
      const auth = AuthService.authenticate(payload.token, 'subjects', payload.year);
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return CurriculumService.deleteSubject(payload.year, payload.term, payload.subject, payload.force, auth.admin);
    }
    if (action === 'rename_subject') {
      const auth = AuthService.authenticate(payload.token, 'subjects', payload.year);
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return CurriculumService.renameSubject(payload.year, payload.term, payload.oldSubject, payload.newSubject, auth.admin);
    }

    if (action === 'get_categories') {
      const auth = AuthService.authenticate(payload.token, null, payload.year);
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return CurriculumService.getCategories(payload.year, payload.term, payload.subject, payload.type);
    }
    if (action === 'add_category') {
      const auth = AuthService.authenticate(payload.token, 'subjects', payload.year);
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return CurriculumService.addCategory(payload.id, payload.nameAr, payload.nameEn, payload.year, payload.term, payload.subject, payload.type, auth.admin);
    }
    if (action === 'rename_category') {
      const auth = AuthService.authenticate(payload.token, 'subjects');
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return CurriculumService.renameCategory(payload.id, payload.nameAr, payload.nameEn, auth.admin);
    }
    if (action === 'delete_category') {
      const auth = AuthService.authenticate(payload.token, 'subjects');
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return CurriculumService.deleteCategory(payload.id, payload.force, auth.admin);
    }

    if (action === 'get_news_files') {
      const auth = AuthService.authenticate(payload.token, 'news');
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return NewsService.getNewsFiles();
    }
    if (action === 'save_web_news') {
      const auth = AuthService.authenticate(payload.token, 'news');
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return NewsService.saveWebNews(payload, auth.admin);
    }
    if (action === 'update_web_news') {
      const auth = AuthService.authenticate(payload.token, 'news');
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return NewsService.updateWebNews(payload, auth.admin);
    }
    if (action === 'delete_news_file' || action === 'delete_file') {
      const auth = AuthService.authenticate(payload.token, 'news');
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return NewsService.deleteNewsFile(payload.rowNumber, payload.fileId, auth.admin);
    }
    if (action === 'get_news_comments_admin') {
      const auth = AuthService.authenticate(payload.token, 'news');
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return NewsService.getComments(payload.newsId);
    }
    if (action === 'delete_news_comment') {
      const auth = AuthService.authenticate(payload.token, 'news');
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return NewsService.deleteComment(payload.commentId, auth.admin);
    }

    if (action === 'get_admin_schedule') {
      const auth = AuthService.authenticate(payload.token, 'schedule', payload.year);
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return ScheduleService.getAdminSchedule(payload.year, payload.term, auth.admin);
    }
    if (action === 'save_schedule_slot') {
      const auth = AuthService.authenticate(payload.token, 'schedule', payload.year);
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return ScheduleService.saveScheduleSlot(payload, auth.admin);
    }
    if (action === 'delete_schedule_slot') {
      const auth = AuthService.authenticate(payload.token, 'schedule');
      if (!auth.ok) return createJsonResponse({ success: false, code: auth.code, error: auth.error });
      return ScheduleService.deleteScheduleSlot(payload.id, auth.admin);
    }

    return createJsonResponse({ success: false, error: "إجراء غير معروف" });
  } catch (error) {
    return createJsonResponse({ success: false, error: error.message });
  }
}

function doGet(e) {
  try {
    const action = e.parameter.action;
    if (action === 'getImages') return NewsService.getImages();
    if (action === 'news') return getWebNews('announcement', e.parameter.deviceId);
    if (action === 'announcements') return getWebNews('circular', e.parameter.deviceId);
    if (action === 'newsComments') return NewsService.getComments(e.parameter.newsId);
    if (action === 'listYears') return getWebYears();
    if (action === 'listTerms') return getWebTerms(e.parameter.year);
    if (action === 'listSubjects') return getWebSubjects(e.parameter.year, e.parameter.term);
    if (action === 'listFiles') return getWebFiles(e.parameter.year, e.parameter.term, e.parameter.subject);
    if (action === 'recentUpdates') return getRecentUpdates(e);
    if (action === 'getSchedule') return ScheduleService.getWebSchedule(e.parameter.year, e.parameter.term);
    if (action === 'siteConfig') return AuthService.getSiteSettings();
    if (action === 'setupStatus') return AuthService.getSetupStatus();
    return createJsonResponse({ success: false, error: "إجراء غير معروف" });
  } catch (error) {
    return createJsonResponse({ success: false, error: error.message });
  }
}

function createJsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

const VERCEL_URL = 'https://it-batch-portal-frontend-flax.vercel.app/api/download';
const CF_WORKER_URL = 'https://it-batch-backend.itcore010.workers.dev/';
const WORKER_URL = VERCEL_URL;

function ensureExtension(fileName, formatHint) {
  if (!fileName) return 'file.bin';
  if (/\.(?:[a-z][a-z0-9]{0,9}|7z|3gp|3g2)$/i.test(fileName)) return fileName;
  let format = (formatHint || '').toLowerCase().trim();
  if (!format || format === 'file' || format === 'link') return fileName;
  if (format.includes('/')) {
    format = format.split('/').pop();
    if (format === 'jpeg') format = 'jpg';
    if (format === 'octet-stream') format = 'bin';
  }
  return `${fileName}.${format}`;
}

function stripExtension(fileName) {
  return String(fileName || '').replace(/\.(?:[a-z][a-z0-9]{0,9}|7z|3gp|3g2)$/i, '').trim();
}

function formatDisplayDate(val) {
  if (!val) return '';
  if (val instanceof Date) {
    try {
      return Utilities.formatDate(val, Session.getScriptTimeZone() || 'Asia/Riyadh', 'yyyy-MM-dd');
    } catch (e) {
      return val.toISOString().split('T')[0];
    }
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    return str.split('T')[0];
  }
  return str;
}

function getWebYears() {
  return createJsonResponse({ success: true, data: [
    { id: 'year-1', nameAr: 'السنة الأولى', nameEn: 'Year 1' },
    { id: 'year-2', nameAr: 'السنة الثانية', nameEn: 'Year 2' },
    { id: 'year-3', nameAr: 'السنة الثالثة', nameEn: 'Year 3' },
    { id: 'year-4', nameAr: 'السنة الرابعة', nameEn: 'Year 4' }
  ]});
}

function getWebTerms(year) {
  return createJsonResponse({ success: true, data: [
    { id: 'term-1', nameAr: 'الترم الأول', nameEn: 'Term 1' },
    { id: 'term-2', nameAr: 'الترم الثاني', nameEn: 'Term 2' }
  ]});
}

function normalizeYear(val) {
  const y = String(val || '').trim().toLowerCase();
  if (['1', 'year-1', 'year1', 'السنة الأولى', 'first year', 'year 1'].includes(y)) return 'year-1';
  if (['2', 'year-2', 'year2', 'السنة الثانية', 'second year', 'year 2'].includes(y)) return 'year-2';
  if (['3', 'year-3', 'year3', 'السنة الثالثة', 'third year', 'year 3'].includes(y)) return 'year-3';
  if (['4', 'year-4', 'year4', 'السنة الرابعة', 'fourth year', 'year 4'].includes(y)) return 'year-4';
  return y;
}

function normalizeTerm(val) {
  const t = String(val || '').trim().toLowerCase();
  if (['1', 'term-1', 'term1', 'الترم الأول', 'first term', 'term 1'].includes(t)) return 'term-1';
  if (['2', 'term-2', 'term2', 'الترم الثاني', 'second term', 'term 2'].includes(t)) return 'term-2';
  return t;
}

function normalizeType(val) {
  const t = String(val || '').trim().toLowerCase();
  if (t === 'نظري' || t === 'theory') return 'theory';
  if (t === 'عملي' || t === 'practical') return 'practical';
  return t;
}

function getWebSubjects(year, term) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const curSheet = ss.getSheetByName(CONFIG.CURRICULUM_SHEET);
  const curData = curSheet ? curSheet.getDataRange().getValues() : [];
  const targetYear = normalizeYear(year);
  const targetTerm = normalizeTerm(term);

  const subjects = new Set();
  for (let i = 1; i < curData.length; i++) {
    if (normalizeYear(curData[i][0]) === targetYear && normalizeTerm(curData[i][1]) === targetTerm && curData[i][2]) {
      subjects.add(String(curData[i][2]).trim());
    }
  }

  const fileSheet = ss.getSheetByName(CONFIG.ACADEMIC_SHEET);
  const fileData = fileSheet ? fileSheet.getDataRange().getValues() : [];
  const counts = {};
  for (let i = 1; i < fileData.length; i++) {
    if (!fileData[i][0]) continue;
    const fYear = normalizeYear(fileData[i][6]);
    const fTerm = normalizeTerm(fileData[i][7]);
    const fSubj = String(fileData[i][8] || '').trim();
    const fType = normalizeType(fileData[i][9]);

    if (fYear === targetYear && fTerm === targetTerm && fSubj) {
      if (!counts[fSubj]) counts[fSubj] = { theory: 0, practical: 0 };
      if (fType === 'theory') counts[fSubj].theory++;
      if (fType === 'practical') counts[fSubj].practical++;
    }
  }

  const result = Array.from(subjects).map(function(s) {
    const c = counts[s] || { theory: 0, practical: 0 };
    return { id: s, nameAr: s, nameEn: s, color: '#1E40AF', icon: 'book', counts: { 'theory': c.theory, 'practical': c.practical } };
  });
  return createJsonResponse({ success: true, data: result });
}

function getWebFiles(year, term, subject) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const fileSheet = ss.getSheetByName(CONFIG.ACADEMIC_SHEET);
  const catSheet = ss.getSheetByName(CONFIG.CATEGORIES_SHEET);
  const fileData = fileSheet ? fileSheet.getDataRange().getValues() : [];
  const catData = catSheet ? catSheet.getDataRange().getValues() : [];

  const targetYear = normalizeYear(year);
  const targetTerm = normalizeTerm(term);
  const targetSubject = String(subject || '').trim();
  const targetSubjectLower = targetSubject.toLowerCase();

  const catMap = {};
  for (let i = 1; i < catData.length; i++) {
    if (catData[i][0]) {
      catMap[String(catData[i][0]).trim()] = {
        id: String(catData[i][0]).trim(),
        nameAr: catData[i][1] || String(catData[i][0]).trim(),
        nameEn: catData[i][2] || catData[i][1] || String(catData[i][0]).trim()
      };
    }
  }

  const typesMap = {
    'theory': { id: 'theory', nameAr: 'النظري', nameEn: 'Theory', categories: {} },
    'practical': { id: 'practical', nameAr: 'العملي', nameEn: 'Practical', categories: {} }
  };

  for (let i = 1; i < fileData.length; i++) {
    const row = fileData[i];
    if (!row[0]) continue;
    if (normalizeYear(row[6]) === targetYear &&
        normalizeTerm(row[7]) === targetTerm &&
        String(row[8] || '').trim().toLowerCase() === targetSubjectLower) {
      const typeId = normalizeType(row[9]);
      const catId = String(row[10] || '').trim() || 'general';

      if (typesMap[typeId]) {
        if (!typesMap[typeId].categories[catId]) {
          const catInfo = catMap[catId] || { id: catId, nameAr: catId, nameEn: catId };
          typesMap[typeId].categories[catId] = { id: catInfo.id, nameAr: catInfo.nameAr, nameEn: catInfo.nameEn, files: [] };
        }

        const originalName = String(row[1] || 'ملف');
        const formatHint = row[4];
        const fileNameWithExt = ensureExtension(originalName, formatHint);
        const storageType = String(row[11] || 'telegram').trim().toLowerCase();
        const githubAssetId = row[12] || '';

        let previewUrl = '';
        let downloadUrl = '';

        if (storageType === 'external' && githubAssetId) {
          previewUrl = String(githubAssetId);
          downloadUrl = String(githubAssetId);
        } else if (storageType === 'github' && githubAssetId) {
          previewUrl = `${VERCEL_URL}?type=github&asset_id=${encodeURIComponent(githubAssetId)}&name=${encodeURIComponent(fileNameWithExt)}&mode=preview`;
          downloadUrl = `${VERCEL_URL}?type=github&asset_id=${encodeURIComponent(githubAssetId)}&name=${encodeURIComponent(fileNameWithExt)}&mode=download`;
        } else {
          previewUrl = `${VERCEL_URL}?file_id=${encodeURIComponent(row[0])}&name=${encodeURIComponent(fileNameWithExt)}&mode=preview&bot=upload`;
          downloadUrl = `${VERCEL_URL}?file_id=${encodeURIComponent(row[0])}&name=${encodeURIComponent(fileNameWithExt)}&mode=download&bot=upload`;
        }

        typesMap[typeId].categories[catId].files.push({
          id: String(row[0]),
          name: fileNameWithExt,
          displayAr: stripExtension(originalName) || originalName,
          displayEn: stripExtension(originalName) || originalName,
          sizeFormatted: row[3] || '',
          updatedAt: formatDisplayDate(row[5]),
          fileType: row[2] || 'document',
          storageType: storageType,
          previewUrl: previewUrl,
          downloadUrl: downloadUrl
        });
      }
    }
  }

  const finalTypes = [];
  for (const key in typesMap) {
    if (Object.keys(typesMap[key].categories).length > 0) {
      typesMap[key].categories = Object.values(typesMap[key].categories);
      finalTypes.push(typesMap[key]);
    }
  }

  return createJsonResponse({ success: true, data: { subject: { nameAr: targetSubject, nameEn: targetSubject }, types: finalTypes } });
}

function getWebNews(categoryFilter, deviceId) {
  const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) return createJsonResponse({ success: true, data: [] });

  const data = sheet.getDataRange().getValues();
  const pinnedItems = [];
  const normalItems = [];
  const isNews = categoryFilter === 'announcement';
  const eng = isNews ? NewsService.getEngagementMaps(deviceId) : { likesCount: {}, likedByMe: {}, commentsCount: {} };

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (row[0] && String(row[5] || '').trim() === categoryFilter) {
      const id = String(row[0]);
      const originalName = String(row[1] || '');
      const fileType = String(row[2] || 'document').trim().toLowerCase();
      const urls = NewsService._buildUrls(row);
      const isPinned = String(row[10] || '').toLowerCase() === 'true';

      const fallbackAr = isNews ? 'خبر جديد' : 'تعميم رسمي';
      const fallbackEn = isNews ? 'Latest News' : 'Official Circular';
      const titleAr = String(row[6] || '').trim() || stripExtension(originalName) || fallbackAr;
      const titleEn = String(row[7] || '').trim() || stripExtension(originalName) || fallbackEn;
      const bodyAr = String(row[8] || '').trim();
      const bodyEn = String(row[9] || '').trim() || bodyAr;
      const allowRaw = String(row[13] || '').trim().toLowerCase();

      const item = {
        id: id,
        name: fileType === 'text' ? titleAr : ensureExtension(originalName, fileType === 'photo' ? 'jpg' : (fileType === 'video' ? 'mp4' : 'bin')),
        originalName: originalName,
        titleAr: titleAr,
        titleEn: titleEn,
        bodyAr: bodyAr,
        bodyEn: bodyEn,
        pinned: isPinned,
        fileType: fileType,
        storageType: urls.storageType,
        externalUrl: urls.externalUrl,
        imageUrl: urls.imageUrl,
        previewUrl: urls.previewUrl,
        downloadUrl: urls.downloadUrl,
        date: formatDisplayDate(row[4]),
        category: String(row[5]).trim(),
        allowComments: isNews ? (allowRaw !== 'false') : false,
        likesCount: isNews ? (eng.likesCount[id] || 0) : 0,
        likedByMe: isNews ? Boolean(eng.likedByMe[id]) : false,
        commentsCount: isNews ? (eng.commentsCount[id] || 0) : 0
      };

      if (isPinned) pinnedItems.push(item);
      else normalItems.push(item);
    }
  }

  pinnedItems.reverse();
  normalItems.reverse();
  return createJsonResponse({ success: true, data: pinnedItems.concat(normalItems) });
}

function getRecentUpdates(e) {
  const since = parseInt(e.parameter.since || '0', 10);
  const items = [];
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);

  try {
    const newsSheet = ss.getSheetByName(CONFIG.SHEET_NAME);
    const newsData = newsSheet ? newsSheet.getDataRange().getValues() : [];
    for (let i = 1; i < newsData.length; i++) {
      const row = newsData[i];
      if (!row[0]) continue;
      const category = String(row[5] || '').trim();
      if (category !== 'circular' && category !== 'announcement') continue;
      const time = parseItemDate(row[4]);
      if (since > 0 && (time === 0 || time < since)) continue;
      const title = String(row[6] || '').trim() || stripExtension(row[1]) || (category === 'circular' ? 'إعلان جديد' : 'خبر جديد');
      items.push({
        id: String(row[0]),
        type: category === 'circular' ? 'announcement' : 'news',
        title: title,
        date: formatDisplayDate(row[4]),
        time: time,
        path: category === 'circular' ? 'announcements.html' : 'news.html',
        pathNameAr: category === 'circular' ? 'الإعلانات' : 'الأخبار',
        pathNameEn: category === 'circular' ? 'Announcements' : 'News'
      });
    }
  } catch (err) { console.warn('News error:', err); }

  try {
    const fileSheet = ss.getSheetByName(CONFIG.ACADEMIC_SHEET);
    const fileData = fileSheet ? fileSheet.getDataRange().getValues() : [];
    const catSheet = ss.getSheetByName(CONFIG.CATEGORIES_SHEET);
    const catData = catSheet ? catSheet.getDataRange().getValues() : [];
    const catMap = {};
    for (let i = 1; i < catData.length; i++) {
      if (catData[i][0]) catMap[String(catData[i][0]).trim()] = { nameAr: String(catData[i][1] || catData[i][0]).trim(), nameEn: String(catData[i][2] || catData[i][1] || catData[i][0]).trim() };
    }

    for (let i = 1; i < fileData.length; i++) {
      const row = fileData[i];
      if (!row[0]) continue;
      const year = normalizeYear(row[6]);
      const term = normalizeTerm(row[7]);
      const subject = String(row[8] || '').trim();
      if (!year || !term || !subject) continue;
      const time = parseItemDate(row[5]);
      if (since > 0 && (time === 0 || time < since)) continue;

      const cat = catMap[String(row[10] || '').trim()] || { nameAr: 'فئة عامة', nameEn: 'General' };
      const type = normalizeType(row[9]);

      items.push({
        id: String(row[0]),
        type: 'file',
        title: stripExtension(row[1]) || 'ملف جديد',
        date: formatDisplayDate(row[5]),
        time: time,
        path: `files.html?year=${encodeURIComponent(year)}&term=${encodeURIComponent(term)}&subject=${encodeURIComponent(subject)}&type=${encodeURIComponent(type)}&category=${encodeURIComponent(row[10] || '')}&file=${encodeURIComponent(row[0])}`,
        pathNameAr: `${getYearNameAr(year)} ← ${getTermNameAr(term)} ← ${subject} ← ${cat.nameAr} ← ${type === 'theory' ? 'النظري' : 'العملي'}`,
        pathNameEn: `${getYearNameEn(year)} ← ${getTermNameEn(term)} ← ${subject} ← ${cat.nameEn} ← ${type === 'theory' ? 'Theory' : 'Practical'}`
      });
    }
  } catch (err) { console.warn('Files error:', err); }

  if (since === 0) items.reverse(); else items.sort(function(a, b) { return (b.time || 0) - (a.time || 0); });
  return createJsonResponse({ success: true, data: items.slice(0, 10) });
}

function parseItemDate(val) {
  if (!val) return 0;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'number') return val;
  let str = String(val).trim();
  const arabicDigits = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
  for (let i = 0; i < 10; i++) str = str.replace(new RegExp(arabicDigits[i], 'g'), i);
  str = str.replace(/ص/g, 'AM').replace(/م/g, 'PM');
  let t = new Date(str).getTime();
  if (!isNaN(t)) return t;
  const match = str.match(/(\d+)[\/\-\.](\d+)[\/\-\.](\d+)/);
  if (match) {
    const p1 = parseInt(match[1], 10), p2 = parseInt(match[2], 10), p3 = parseInt(match[3], 10);
    let date = p1 > 31 ? new Date(p1, p2 - 1, p3) : new Date(p3, p2 - 1, p1);
    if (!isNaN(date.getTime())) return date.getTime();
  }
  return 0;
}

function getYearNameAr(id) { const m = { 'year-1': 'السنة الأولى', 'year-2': 'السنة الثانية', 'year-3': 'السنة الثالثة', 'year-4': 'السنة الرابعة' }; return m[id] || 'سنة'; }
function getYearNameEn(id) { const m = { 'year-1': 'Year 1', 'year-2': 'Year 2', 'year-3': 'Year 3', 'year-4': 'Year 4' }; return m[id] || 'Year'; }
function getTermNameAr(id) { const m = { 'term-1': 'الترم الأول', 'term-2': 'الترم الثاني' }; return m[id] || 'ترم'; }
function getTermNameEn(id) { const m = { 'term-1': 'Term 1', 'term-2': 'Term 2' }; return m[id] || 'Term'; }
