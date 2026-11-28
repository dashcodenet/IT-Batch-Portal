/**
 * Archive Service - خدمات حفظ وتصفح وحذف الملفات
 */

var ArchiveService = {
  formatSize: function(fileSize) {
    const size = Number(fileSize) || 0;
    if (size > 1048576) return (size / 1048576).toFixed(2) + " MB";
    if (size > 1024) return (size / 1024).toFixed(2) + " KB";
    return size + " B";
  },

  saveNewFile: function(data) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) throw new Error("ورقة " + CONFIG.SHEET_NAME + " غير موجودة");

      const fileIdStr = String(data.fileId || '').trim();
      const textFinder = sheet.getRange("A:A").createTextFinder(fileIdStr).matchEntireCell(true);
      if (textFinder.findNext()) return createJsonResponse({ success: false, error: "هذا الملف موجود مسبقاً." });
      
      const sizeStr = this.formatSize(data.fileSize);
      const date = new Date();
      
      sheet.appendRow([
        fileIdStr, data.fileName, data.fileType, sizeStr, date, 
        data.category || 'pending',
        data.year ? normalizeYear(data.year) : '',
        data.term ? normalizeTerm(data.term) : '',
        data.subject || '',
        '',
        data.type ? normalizeType(data.type) : ''
      ]);
      return createJsonResponse({ success: true, rowNumber: sheet.getLastRow() });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في الجدول: " + e.message });
    }
  },

  saveAcademicFile: function(data) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('AcademicFiles');
      if (!sheet) throw new Error("ورقة AcademicFiles غير موجودة");
      
      const fileIdStr = String(data.fileId || '').trim();
      const textFinder = sheet.getRange("A:A").createTextFinder(fileIdStr).matchEntireCell(true);
      if (textFinder.findNext()) return createJsonResponse({ success: false, error: "هذا الملف موجود في الأرشيف مسبقاً." });
      
      const sizeStr = this.formatSize(data.fileSize);
      let format = data.fileFormat || '';
      if (!format && data.fileName && data.fileName.includes('.')) {
        format = data.fileName.split('.').pop().toUpperCase();
      }
      const date = new Date();
      
      sheet.appendRow([
        fileIdStr,
        String(data.fileName || 'ملف').trim(),
        data.fileType || 'document',
        sizeStr,
        format,
        date, 
        normalizeYear(data.year),
        normalizeTerm(data.term),
        String(data.subject || '').trim(),
        normalizeType(data.type),
        String(data.category || '').trim(),
        data.storageType || 'telegram',
        data.github_asset_id ? String(data.github_asset_id) : ''
      ]);
      
      return createJsonResponse({ success: true, rowNumber: sheet.getLastRow() });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في حفظ الملف: " + e.message });
    }
  },

  deleteFile: function(rowNumber, fileId) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) throw new Error("ورقة " + CONFIG.SHEET_NAME + " غير موجودة");

      const row = parseInt(rowNumber, 10);
      if (!(row >= 2 && row <= sheet.getLastRow())) return createJsonResponse({ success: false, error: "رقم الصف غير صالح." });
      
      if (fileId && String(sheet.getRange(row, 1).getValue()) !== String(fileId)) {
        return createJsonResponse({ success: false, error: "الملف في هذا الصف لا يطابق المطلوب." });
      }
      
      sheet.deleteRow(row);
      return createJsonResponse({ success: true });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في الحذف: " + e.message });
    }
  },

  deleteAcademicFile: function(rowNumber, fileId) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('AcademicFiles');
      if (!sheet) throw new Error("ورقة AcademicFiles غير موجودة");

      const row = parseInt(rowNumber, 10);
      if (!(row >= 2 && row <= sheet.getLastRow())) return createJsonResponse({ success: false, error: "رقم الصف غير صالح." });
      
      if (fileId && String(sheet.getRange(row, 1).getValue()) !== String(fileId)) {
        return createJsonResponse({ success: false, error: "الملف في هذا الصف لا يطابق المطلوب." });
      }
      
      sheet.deleteRow(row);
      return createJsonResponse({ success: true });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في الحذف: " + e.message });
    }
  },

  renameAcademicFile: function(rowNumber, newName) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('AcademicFiles');
      if (!sheet) throw new Error("ورقة AcademicFiles غير موجودة");

      const row = parseInt(rowNumber, 10);
      if (!(row >= 2 && row <= sheet.getLastRow())) return createJsonResponse({ success: false, error: "رقم الصف غير صالح." });

      const cleanName = String(newName || '').trim();
      if (!cleanName) return createJsonResponse({ success: false, error: "الاسم الجديد مطلوب." });

      sheet.getRange(row, 2).setValue(cleanName);
      return createJsonResponse({ success: true });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في التعديل: " + e.message });
    }
  },

  getAdminData: function(level, year, term, subject, type, category) {
    try {
      if (level === 'files') {
        const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('AcademicFiles');
        if (!sheet) return createJsonResponse({ success: true, data: [] });
        
        const data = sheet.getDataRange().getValues();
        const result = [];

        const targetYear = normalizeYear(year);
        const targetTerm = normalizeTerm(term);
        const targetSubj = String(subject || '').trim().toLowerCase();
        const targetType = normalizeType(type);
        const targetCat = String(category || '').trim();
        
        for (let i = 1; i < data.length; i++) {
          const row = data[i];
          if (!row[0]) continue;
          if (normalizeYear(row[6]) === targetYear && 
              normalizeTerm(row[7]) === targetTerm && 
              String(row[8] || '').trim().toLowerCase() === targetSubj && 
              normalizeType(row[9]) === targetType && 
              String(row[10] || '').trim() === targetCat) {
            result.push({ 
              rowNumber: i + 1, 
              fileId: String(row[0]), 
              fileName: String(row[1] || ''), 
              fileType: String(row[2] || ''), 
              fileSize: String(row[3] || ''), 
              fileFormat: String(row[4] || ''), 
              date: formatDisplayDate(row[5])
            });
          }
        }
        return createJsonResponse({ success: true, data: result });
      }
      
      return createJsonResponse({ success: false, error: "استخدم CurriculumService لهذا المستوى" });

    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  }
};
