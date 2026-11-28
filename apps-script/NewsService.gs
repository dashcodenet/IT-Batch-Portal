/**
 * News Bot Service - خدمات الإعلانات والتعاميم والصور
 */

var NewsService = {
  updateCategory: function(rowNumber, category) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) throw new Error("ورقة " + CONFIG.SHEET_NAME + " غير موجودة");

      const row = parseInt(rowNumber, 10);
      if (!(row >= 2 && row <= sheet.getLastRow())) {
        return createJsonResponse({ success: false, error: "رقم الصف غير صالح." });
      }

      const current = String(sheet.getRange(row, 6).getValue()).trim();
      if (current !== 'pending') return createJsonResponse({ success: false, error: "تم تصنيفه مسبقاً." });
      
      sheet.getRange(row, 6).setValue(String(category || '').trim());
      return createJsonResponse({ success: true });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في التحديث: " + e.message });
    }
  },

  getNewsFiles: function() {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) return createJsonResponse({ success: true, data: [] });

      const data = sheet.getDataRange().getValues();
      if (data.length <= 1) return createJsonResponse({ success: true, data: [] });
      
      const result = [];
      data.slice(1).forEach((row, index) => {
        const cat = String(row[5] || '').trim();
        if (row[0] && (cat === 'announcement' || cat === 'circular')) {
          result.push({
            rowNumber: index + 2,
            fileId: String(row[0]),
            fileName: String(row[1] || ''),
            fileSize: String(row[3] || ''),
            category: cat
          });
        }
      });
      return createJsonResponse({ success: true, data: result.reverse() });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  // ⭐️ استخدام Proxy الخاص بالـ Worker بدلاً من رابط تيليجرام المباشر لتجنب CORS
  getImages: function() {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) return createJsonResponse({ success: true, data: [] });

      const data = sheet.getDataRange().getValues();
      if (data.length <= 1) return createJsonResponse({ success: true, data: [] });
      
      const rows = data.slice(1);
      const result = [];
      
      rows.forEach(row => {
        const fileId = row[0];
        const originalName = row[1];
        const fileType = String(row[2] || '').trim().toLowerCase();
        const fileSize = row[3];
        const date = row[4];
        const category = String(row[5] || '').trim();
        
        if (fileId && fileType === 'photo' && category !== 'pending') {
          const fileNameWithExt = ensureExtension(String(originalName || 'image'), 'jpg');
          const proxyUrl = `${WORKER_URL}?file_id=${encodeURIComponent(fileId)}&name=${encodeURIComponent(fileNameWithExt)}&mode=preview&bot=news`;

          result.push({
            id: String(fileId),
            name: fileNameWithExt,
            size: fileSize,
            date: formatDisplayDate(date),
            category: category,
            imageUrl: proxyUrl
          });
        }
      });
      return createJsonResponse({ success: true, data: result.reverse() });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  }
};
