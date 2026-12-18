/**
 * News Service - خدمات الأخبار والتعاميم والإعلانات والصور
 * يدعم كلاً من السجلات القديمة (Telegram) والجديدة من لوحة الويب (GitHub Releases / نص)
 */

var NewsService = {
  _findRowIndex: function(sheet, rowNumber, fileId) {
    const lastRow = sheet.getLastRow();
    const fid = fileId ? String(fileId).trim() : '';
    const r = parseInt(rowNumber, 10);

    if (r >= 2 && r <= lastRow) {
      if (!fid || String(sheet.getRange(r, 1).getValue()).trim() === fid) {
        return r;
      }
    }
    if (fid) {
      const data = sheet.getRange(1, 1, lastRow, 1).getValues();
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][0] || '').trim() === fid) {
          return i + 1;
        }
      }
    }
    return -1;
  },

  _buildUrls: function(row) {
    const fileId = String(row[0] || '');
    const originalName = String(row[1] || '');
    const fileType = String(row[2] || 'document').trim().toLowerCase();
    const storageType = String(row[11] || (fileType === 'text' ? 'none' : 'telegram')).trim().toLowerCase();
    const githubAssetId = String(row[12] || '').trim();

    if (fileType === 'text' || storageType === 'none' || !fileId || fileId.indexOf('news_txt_') === 0) {
      return { previewUrl: '', downloadUrl: '', imageUrl: '', storageType: 'none', githubAssetId: '' };
    }

    const formatHint = fileType === 'photo' ? 'jpg' : 'bin';
    const fileNameWithExt = ensureExtension(originalName, formatHint);

    let previewUrl = '';
    let downloadUrl = '';
    if (storageType === 'github' && githubAssetId) {
      previewUrl = `${VERCEL_URL}?type=github&asset_id=${encodeURIComponent(githubAssetId)}&name=${encodeURIComponent(fileNameWithExt)}&mode=preview`;
      downloadUrl = `${VERCEL_URL}?type=github&asset_id=${encodeURIComponent(githubAssetId)}&name=${encodeURIComponent(fileNameWithExt)}&mode=download`;
    } else {
      previewUrl = `${WORKER_URL}?file_id=${encodeURIComponent(fileId)}&name=${encodeURIComponent(fileNameWithExt)}&mode=preview&bot=news`;
      downloadUrl = `${WORKER_URL}?file_id=${encodeURIComponent(fileId)}&name=${encodeURIComponent(fileNameWithExt)}&mode=download&bot=news`;
    }

    return {
      previewUrl: previewUrl,
      downloadUrl: downloadUrl,
      imageUrl: fileType === 'photo' ? previewUrl : '',
      storageType: storageType,
      githubAssetId: githubAssetId
    };
  },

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

  saveWebNews: function(data, actor) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) throw new Error("ورقة " + CONFIG.SHEET_NAME + " غير موجودة");

      const category = String(data.category || 'announcement').trim() === 'circular' ? 'circular' : 'announcement';
      const titleAr = String(data.titleAr || '').trim();
      const titleEn = String(data.titleEn || titleAr).trim();
      const bodyAr = String(data.bodyAr || '').trim();
      const bodyEn = String(data.bodyEn || bodyAr).trim();
      const pinned = data.pinned === true || String(data.pinned) === 'true';

      const storageType = String(data.storageType || (data.github_asset_id ? 'github' : 'none')).trim().toLowerCase();
      const githubAssetId = String(data.github_asset_id || '').trim();
      const fileType = storageType === 'none' ? 'text' : (String(data.fileType || 'photo').trim().toLowerCase());
      const fileId = storageType === 'github' && githubAssetId
        ? githubAssetId
        : String(data.fileId || ('news_txt_' + Date.now())).trim();
      const fileName = String(data.fileName || titleAr || 'خبر').trim();
      const sizeStr = data.fileSize ? ArchiveService.formatSize(data.fileSize) : '0 B';

      if (!titleAr && storageType === 'none') {
        return createJsonResponse({ success: false, error: "يرجى إدخال عنوان للخبر أو إرفاق صورة." });
      }

      sheet.appendRow([
        fileId,
        fileName,
        fileType,
        sizeStr,
        new Date(),
        category,
        titleAr || stripExtension(fileName),
        titleEn || stripExtension(fileName),
        bodyAr,
        bodyEn,
        pinned ? 'true' : 'false',
        storageType,
        githubAssetId
      ]);

      if (actor) {
        AuthService.logAudit(actor, 'save_news', titleAr || fileName, category);
      }

      return createJsonResponse({ success: true, rowNumber: sheet.getLastRow(), fileId: fileId });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في نشر الخبر: " + e.message });
    }
  },

  updateWebNews: function(data, actor) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) throw new Error("ورقة " + CONFIG.SHEET_NAME + " غير موجودة");

      const row = this._findRowIndex(sheet, data.rowNumber, data.fileId);
      if (row === -1) return createJsonResponse({ success: false, error: "العنصر غير موجود." });

      const category = String(data.category || 'announcement').trim() === 'circular' ? 'circular' : 'announcement';
      const titleAr = String(data.titleAr || '').trim();
      const titleEn = String(data.titleEn || titleAr).trim();
      const bodyAr = String(data.bodyAr || '').trim();
      const bodyEn = String(data.bodyEn || bodyAr).trim();
      const pinned = data.pinned === true || String(data.pinned) === 'true';

      if (titleAr) {
        const currentFileName = String(sheet.getRange(row, 2).getValue() || '');
        const extMatch = currentFileName.match(/\.[a-z0-9]{2,5}$/i);
        const newFileName = extMatch ? `${titleAr}${extMatch[0]}` : titleAr;
        sheet.getRange(row, 2).setValue(newFileName);
      }

      sheet.getRange(row, 6).setValue(category);
      sheet.getRange(row, 7, 1, 5).setValues([[
        titleAr,
        titleEn,
        bodyAr,
        bodyEn,
        pinned ? 'true' : 'false'
      ]]);

      if (actor) {
        AuthService.logAudit(actor, 'update_news', titleAr || String(sheet.getRange(row, 2).getValue()), category);
      }
      return createJsonResponse({ success: true });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في تحديث الخبر: " + e.message });
    }
  },

  deleteNewsFile: function(rowNumber, fileId, actor) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) throw new Error("ورقة " + CONFIG.SHEET_NAME + " غير موجودة");

      const row = this._findRowIndex(sheet, rowNumber, fileId);
      if (row === -1) return createJsonResponse({ success: false, error: "العنصر غير موجود." });

      const vals = sheet.getRange(row, 1, 1, 13).getValues()[0];
      const deletedMeta = {
        fileId: String(vals[0] || ''),
        fileName: String(vals[6] || vals[1] || ''),
        category: String(vals[5] || ''),
        storageType: String(vals[11] || 'telegram').trim().toLowerCase(),
        githubAssetId: String(vals[12] || '').trim()
      };

      sheet.deleteRow(row);

      if (actor) {
        AuthService.logAudit(actor, 'delete_news', deletedMeta.fileName, deletedMeta.category + ' | ' + deletedMeta.storageType);
      }

      return createJsonResponse({ success: true, data: { deletedAsset: deletedMeta } });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في الحذف: " + e.message });
    }
  },

  getNewsFiles: function() {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) return createJsonResponse({ success: true, data: [] });

      const data = sheet.getDataRange().getValues();
      if (data.length <= 1) return createJsonResponse({ success: true, data: [] });

      const self = this;
      const result = [];
      data.slice(1).forEach(function(row, index) {
        const cat = String(row[5] || '').trim();
        if (row[0] && (cat === 'announcement' || cat === 'circular')) {
          const urls = self._buildUrls(row);
          const originalName = String(row[1] || '');
          const titleAr = String(row[6] || '').trim() || stripExtension(originalName);
          const titleEn = String(row[7] || '').trim() || titleAr;

          result.push({
            rowNumber: index + 2,
            fileId: String(row[0]),
            fileName: originalName,
            fileType: String(row[2] || 'document').trim().toLowerCase(),
            fileSize: String(row[3] || ''),
            date: formatDisplayDate(row[4]),
            category: cat,
            titleAr: titleAr,
            titleEn: titleEn,
            bodyAr: String(row[8] || ''),
            bodyEn: String(row[9] || ''),
            pinned: String(row[10] || '').toLowerCase() === 'true',
            storageType: urls.storageType,
            githubAssetId: urls.githubAssetId,
            imageUrl: urls.imageUrl,
            previewUrl: urls.previewUrl,
            downloadUrl: urls.downloadUrl
          });
        }
      });
      return createJsonResponse({ success: true, data: result.reverse() });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  getImages: function() {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) return createJsonResponse({ success: true, data: [] });

      const data = sheet.getDataRange().getValues();
      if (data.length <= 1) return createJsonResponse({ success: true, data: [] });

      const self = this;
      const rows = data.slice(1);
      const result = [];

      rows.forEach(function(row) {
        const fileId = row[0];
        const originalName = String(row[1] || 'image');
        const fileType = String(row[2] || '').trim().toLowerCase();
        const fileSize = row[3];
        const date = row[4];
        const category = String(row[5] || '').trim();

        if (fileId && fileType === 'photo' && category !== 'pending') {
          const urls = self._buildUrls(row);
          const titleAr = String(row[6] || '').trim() || stripExtension(originalName);
          const titleEn = String(row[7] || '').trim() || titleAr;

          result.push({
            id: String(fileId),
            name: ensureExtension(originalName, 'jpg'),
            titleAr: titleAr,
            titleEn: titleEn,
            size: fileSize,
            date: formatDisplayDate(date),
            category: category,
            imageUrl: urls.imageUrl,
            previewUrl: urls.previewUrl,
            downloadUrl: urls.downloadUrl
          });
        }
      });
      return createJsonResponse({ success: true, data: result.reverse() });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  }
};
