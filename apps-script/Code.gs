function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) return createJsonResponse({ success: false, error: "لا توجد بيانات" });
    const payload = JSON.parse(e.postData.contents);
    const action = payload.action;

    if (action === 'bot_state') return handleBotState(payload);

    if (action === 'update_category') return NewsService.updateCategory(payload.rowNumber, payload.category);
    if (action === 'get_news_files') return NewsService.getNewsFiles();
    
    if (payload.fileId && !action) return ArchiveService.saveNewFile(payload);
    if (action === 'save_academic_file') return ArchiveService.saveAcademicFile(payload);
    if (action === 'delete_file') return ArchiveService.deleteFile(payload.rowNumber, payload.fileId);
    if (action === 'delete_academic_file') return ArchiveService.deleteAcademicFile(payload.rowNumber, payload.fileId);
    if (action === 'rename_academic_file') return ArchiveService.renameAcademicFile(payload.rowNumber, payload.newName);
    if (action === 'get_admin_data') return ArchiveService.getAdminData(payload.level, payload.year, payload.term, payload.subject, payload.type, payload.category);
    
    if (action === 'get_curriculum_data') return CurriculumService.getCurriculumData(payload.level, payload.year, payload.term);
    if (action === 'add_subject') return CurriculumService.addSubject(payload.year, payload.term, payload.subject);
    if (action === 'delete_subject') return CurriculumService.deleteSubject(payload.year, payload.term, payload.subject);
    if (action === 'rename_subject') return CurriculumService.renameSubject(payload.year, payload.term, payload.oldSubject, payload.newSubject);
    
    if (action === 'get_categories') return CurriculumService.getCategories(payload.year, payload.term, payload.subject, payload.type);
    if (action === 'add_category') return CurriculumService.addCategory(payload.id, payload.nameAr, payload.nameEn, payload.year, payload.term, payload.subject, payload.type);
    if (action === 'rename_category') return CurriculumService.renameCategory(payload.id, payload.nameAr, payload.nameEn);
    if (action === 'delete_category') return CurriculumService.deleteCategory(payload.id);

    return createJsonResponse({ success: false, error: "إجراء غير معروف" });
  } catch (error) {
    return createJsonResponse({ success: false, error: error.message });
  }
}

function handleBotState(payload) {
  try {
    const cache = CacheService.getScriptCache();
    const key = String(payload.key || '').trim();
    if (!key) return createJsonResponse({ success: false, error: 'Missing state key' });

    if (payload.op === 'get') {
      const raw = cache.get(key);
      return createJsonResponse({ success: true, data: raw ? JSON.parse(raw) : null });
    }
    if (payload.op === 'set') {
      cache.put(key, JSON.stringify(payload.value || null), 1800);
      return createJsonResponse({ success: true });
    }
    if (payload.op === 'del') {
      cache.remove(key);
      return createJsonResponse({ success: true });
    }
    return createJsonResponse({ success: false, error: 'Invalid state op' });
  } catch (err) {
    return createJsonResponse({ success: false, error: err.message });
  }
}

function doGet(e) {
  try {
    const action = e.parameter.action;
    if (action === 'getImages') return NewsService.getImages();
    if (action === 'news') return getWebNews('announcement');
    if (action === 'announcements') return getWebNews('circular');
    if (action === 'listYears') return getWebYears();
    if (action === 'listTerms') return getWebTerms(e.parameter.year);
    if (action === 'listSubjects') return getWebSubjects(e.parameter.year, e.parameter.term);
    if (action === 'listFiles') return getWebFiles(e.parameter.year, e.parameter.term, e.parameter.subject);
    if (action === 'recentUpdates') return getRecentUpdates(e);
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
  if (/\.[a-z0-9]{2,5}$/i.test(fileName)) return fileName;
  let format = (formatHint || '').toLowerCase().trim();
  if (!format || format === 'file') format = 'jpg';
  if (format.includes('/')) {
    format = format.split('/').pop();
    if (format === 'jpeg') format = 'jpg';
    if (format === 'octet-stream') format = 'bin';
  }
  return `${fileName}.${format}`;
}

function stripExtension(fileName) {
  return String(fileName || '').replace(/\.[a-z0-9]{2,5}$/i, '').trim();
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
  const curSheet = ss.getSheetByName('Curriculum');
  const curData = curSheet ? curSheet.getDataRange().getValues() : [];
  const targetYear = normalizeYear(year);
  const targetTerm = normalizeTerm(term);
  
  const subjects = new Set();
  for (let i = 1; i < curData.length; i++) {
    if (normalizeYear(curData[i][0]) === targetYear && normalizeTerm(curData[i][1]) === targetTerm && curData[i][2]) {
      subjects.add(String(curData[i][2]).trim());
    }
  }
  
  const fileSheet = ss.getSheetByName('AcademicFiles');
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
  
  const result = Array.from(subjects).map(s => {
    const c = counts[s] || { theory: 0, practical: 0 };
    return { id: s, nameAr: s, nameEn: s, color: '#1E40AF', icon: 'book', counts: { 'theory': c.theory, 'practical': c.practical } };
  });
  return createJsonResponse({ success: true, data: result });
}

function getWebFiles(year, term, subject) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const fileSheet = ss.getSheetByName('AcademicFiles');
  const catSheet = ss.getSheetByName('Categories');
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
          typesMap[typeId].categories[catId] = { ...catInfo, files: [] };
        }
           
        const originalName = String(row[1] || 'ملف');
        const formatHint = row[4]; 
        const fileNameWithExt = ensureExtension(originalName, formatHint);
        const storageType = String(row[11] || 'telegram').trim().toLowerCase();
        const githubAssetId = row[12] || '';

        let previewUrl = '';
        let downloadUrl = '';

        if (storageType === 'github' && githubAssetId) {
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

function getWebNews(categoryFilter) {
  const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) return createJsonResponse({ success: true, data: [] });

  const data = sheet.getDataRange().getValues();
  const result = [];

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (row[0] && String(row[5] || '').trim() === categoryFilter) {
      const originalName = String(row[1] || '');
      const fileType = String(row[2] || 'document').trim().toLowerCase();
      const formatHint = fileType === 'photo' ? 'jpg' : 'bin';
      const fileNameWithExt = ensureExtension(originalName, formatHint);
      const previewUrl = `${WORKER_URL}?file_id=${encodeURIComponent(row[0])}&name=${encodeURIComponent(fileNameWithExt)}&mode=preview&bot=news`;
      const downloadUrl = `${WORKER_URL}?file_id=${encodeURIComponent(row[0])}&name=${encodeURIComponent(fileNameWithExt)}&mode=download&bot=news`;
      const displayTitle = stripExtension(originalName) || (categoryFilter === 'announcement' ? 'خبر جديد' : 'إعلان جديد');
      const displayTitleEn = stripExtension(originalName) || (categoryFilter === 'announcement' ? 'Latest News' : 'Announcement');

      result.push({
        id: String(row[0]),
        name: fileNameWithExt,
        originalName: originalName,
        titleAr: displayTitle,
        titleEn: displayTitleEn,
        bodyAr: '',
        bodyEn: '',
        pinned: false,
        fileType: fileType,
        imageUrl: fileType === 'photo' ? previewUrl : '',
        previewUrl: previewUrl,
        downloadUrl: downloadUrl,
        date: formatDisplayDate(row[4]),
        category: String(row[5]).trim()
      });
    }
  }
  result.reverse();
  return createJsonResponse({ success: true, data: result });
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
      items.push({
        id: String(row[0]),
        type: category === 'circular' ? 'announcement' : 'news',
        title: stripExtension(row[1]) || (category === 'circular' ? 'إعلان جديد' : 'خبر جديد'),
        date: formatDisplayDate(row[4]),
        time: time,
        path: category === 'circular' ? 'announcements.html' : 'news.html',
        pathNameAr: category === 'circular' ? 'الإعلانات' : 'الأخبار',
        pathNameEn: category === 'circular' ? 'Announcements' : 'News'
      });
    }
  } catch (err) { console.warn('News error:', err); }
  
  try {
    const fileSheet = ss.getSheetByName('AcademicFiles');
    const fileData = fileSheet ? fileSheet.getDataRange().getValues() : [];
    const catSheet = ss.getSheetByName('Categories');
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
  
  if (since === 0) items.reverse(); else items.sort((a, b) => (b.time || 0) - (a.time || 0));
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
