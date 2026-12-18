/**
 * Archive Service - خدمات حفظ وتصفح وتعديل وحذف الملفات الأكاديمية
 */

var ArchiveService = {
  formatSize: function(fileSize) {
    const size = Number(fileSize) || 0;
    if (size > 1048576) return (size / 1048576).toFixed(2) + " MB";
    if (size > 1024) return (size / 1024).toFixed(2) + " KB";
    return size + " B";
  },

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

  _checkActorYear: function(actor, yearVal) {
    if (!actor || actor.role === 'super_admin') return true;
    const ny = normalizeYear(yearVal);
    return actor.allowedYears.indexOf('all') !== -1 || actor.allowedYears.indexOf(ny) !== -1;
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

  saveAcademicFile: function(data, actor) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.ACADEMIC_SHEET);
      if (!sheet) throw new Error("ورقة AcademicFiles غير موجودة");

      const nYear = normalizeYear(data.year);
      if (!this._checkActorYear(actor, nYear)) {
        return createJsonResponse({ success: false, code: 'FORBIDDEN', error: "ليست لديك صلاحية الرفع لهذه السنة." });
      }

      const fileIdStr = String(data.fileId || (data.storageType === 'external' ? ('ext_file_' + Date.now() + '_' + Math.floor(Math.random() * 1000)) : '')).trim();
      if (!fileIdStr) return createJsonResponse({ success: false, error: "معرف الملف مطلوب." });

      const textFinder = sheet.getRange("A:A").createTextFinder(fileIdStr).matchEntireCell(true);
      if (textFinder.findNext()) return createJsonResponse({ success: false, error: "هذا الملف موجود في الأرشيف مسبقاً." });

      let storageType = String(data.storageType || 'github').trim().toLowerCase();
      let githubAssetId = data.github_asset_id ? String(data.github_asset_id).trim() : '';
      if (storageType === 'external') {
        const extUrl = String(data.externalUrl || githubAssetId || '').trim();
        if (!/^https?:\/\//i.test(extUrl)) {
          return createJsonResponse({ success: false, error: "الرابط الخارجي يجب أن يبدأ بـ https:// أو http://" });
        }
        githubAssetId = extUrl;
      }

      const sizeStr = storageType === 'external' ? (data.fileSize ? this.formatSize(data.fileSize) : 'Link') : this.formatSize(data.fileSize);
      let format = data.fileFormat || '';
      if (!format && data.fileName && data.fileName.includes('.')) {
        format = data.fileName.split('.').pop().toUpperCase();
      }
      if (!format && storageType === 'external') format = 'LINK';
      const date = new Date();
      const fileName = String(data.fileName || 'ملف').trim();

      sheet.appendRow([
        fileIdStr,
        fileName,
        data.fileType || 'document',
        sizeStr,
        format,
        date,
        nYear,
        normalizeTerm(data.term),
        String(data.subject || '').trim(),
        normalizeType(data.type),
        String(data.category || '').trim(),
        storageType,
        githubAssetId
      ]);

      if (actor) {
        AuthService.logAudit(actor, 'upload_file', fileName, nYear + ' / ' + data.subject + ' (' + storageType + ')');
      }

      return createJsonResponse({ success: true, rowNumber: sheet.getLastRow(), fileId: fileIdStr });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في حفظ الملف: " + e.message });
    }
  },

  checkDuplicateFile: function(payload) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.ACADEMIC_SHEET);
      if (!sheet || sheet.getLastRow() <= 1) return createJsonResponse({ success: true, data: { duplicates: [] } });

      const targetYear = normalizeYear(payload.year);
      const targetTerm = normalizeTerm(payload.term);
      const targetSubj = String(payload.subject || '').trim().toLowerCase();
      const targetType = normalizeType(payload.type);
      const targetCat = String(payload.category || '').trim();
      const names = Array.isArray(payload.fileNames) ? payload.fileNames : (payload.fileName ? [payload.fileName] : []);
      const wantedBases = names.map(function(n) { return stripExtension(String(n || '')).toLowerCase(); }).filter(Boolean);
      const wantedExact = names.map(function(n) { return String(n || '').trim().toLowerCase(); }).filter(Boolean);

      if (!wantedBases.length) return createJsonResponse({ success: true, data: { duplicates: [] } });

      const data = sheet.getDataRange().getValues();
      const duplicates = [];

      for (let i = 1; i < data.length; i++) {
        const row = data[i];
        if (!row[0]) continue;
        if (normalizeYear(row[6]) === targetYear &&
            normalizeTerm(row[7]) === targetTerm &&
            String(row[8] || '').trim().toLowerCase() === targetSubj &&
            normalizeType(row[9]) === targetType &&
            String(row[10] || '').trim() === targetCat) {
          const existingName = String(row[1] || '').trim();
          const existingLower = existingName.toLowerCase();
          const existingBase = stripExtension(existingName).toLowerCase();
          if (wantedExact.indexOf(existingLower) !== -1 || wantedBases.indexOf(existingBase) !== -1) {
            duplicates.push(existingName);
          }
        }
      }

      return createJsonResponse({ success: true, data: { duplicates: duplicates } });
    } catch (e) {
      return createJsonResponse({ success: false, error: e.message });
    }
  },

  deleteFile: function(rowNumber, fileId) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) throw new Error("ورقة " + CONFIG.SHEET_NAME + " غير موجودة");

      const row = this._findRowIndex(sheet, rowNumber, fileId);
      if (row === -1) return createJsonResponse({ success: false, error: "العنصر غير موجود." });

      sheet.deleteRow(row);
      return createJsonResponse({ success: true });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في الحذف: " + e.message });
    }
  },

  deleteAcademicFile: function(rowNumber, fileId, actor) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.ACADEMIC_SHEET);
      if (!sheet) throw new Error("ورقة AcademicFiles غير موجودة");

      const row = this._findRowIndex(sheet, rowNumber, fileId);
      if (row === -1) return createJsonResponse({ success: false, error: "الملف غير موجود." });

      const rowValues = sheet.getRange(row, 1, 1, 13).getValues()[0];
      const rowYear = normalizeYear(rowValues[6]);
      if (!this._checkActorYear(actor, rowYear)) {
        return createJsonResponse({ success: false, code: 'FORBIDDEN', error: "ليست لديك صلاحية لحذف ملفات هذه السنة." });
      }

      const deletedMeta = {
        fileId: String(rowValues[0] || ''),
        fileName: String(rowValues[1] || ''),
        year: rowYear,
        storageType: String(rowValues[11] || 'telegram').trim().toLowerCase(),
        githubAssetId: String(rowValues[12] || '').trim()
      };

      sheet.deleteRow(row);

      if (actor) {
        AuthService.logAudit(actor, 'delete_file', deletedMeta.fileName, rowYear + ' | ' + deletedMeta.storageType);
      }

      return createJsonResponse({ success: true, data: { deletedAsset: deletedMeta } });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في الحذف: " + e.message });
    }
  },

  renameAcademicFile: function(rowNumber, newName, fileId, actor) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.ACADEMIC_SHEET);
      if (!sheet) throw new Error("ورقة AcademicFiles غير موجودة");

      const row = this._findRowIndex(sheet, rowNumber, fileId);
      if (row === -1) return createJsonResponse({ success: false, error: "الملف غير موجود." });

      const rowYear = normalizeYear(sheet.getRange(row, 7).getValue());
      if (!this._checkActorYear(actor, rowYear)) {
        return createJsonResponse({ success: false, code: 'FORBIDDEN', error: "ليست لديك صلاحية لتعديل ملفات هذه السنة." });
      }

      const cleanName = String(newName || '').trim();
      if (!cleanName) return createJsonResponse({ success: false, error: "الاسم الجديد مطلوب." });

      const oldName = String(sheet.getRange(row, 2).getValue() || '');
      sheet.getRange(row, 2).setValue(cleanName);

      if (actor) {
        AuthService.logAudit(actor, 'rename_file', oldName + ' → ' + cleanName, rowYear);
      }
      return createJsonResponse({ success: true });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في التعديل: " + e.message });
    }
  },

  moveAcademicFile: function(payload, actor) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.ACADEMIC_SHEET);
      if (!sheet) throw new Error("ورقة AcademicFiles غير موجودة");

      const row = this._findRowIndex(sheet, payload.rowNumber, payload.fileId);
      if (row === -1) return createJsonResponse({ success: false, error: "الملف غير موجود." });

      const currentYear = normalizeYear(sheet.getRange(row, 7).getValue());
      const targetYear = normalizeYear(payload.year);
      if (!this._checkActorYear(actor, currentYear) || !this._checkActorYear(actor, targetYear)) {
        return createJsonResponse({ success: false, code: 'FORBIDDEN', error: "ليست لديك صلاحية نقل ملفات خارج سنواتك المسموحة." });
      }

      const targetTerm = normalizeTerm(payload.term);
      const targetSubject = String(payload.subject || '').trim();
      const targetType = normalizeType(payload.type);
      const targetCategory = String(payload.category || '').trim();

      if (!targetYear || !targetTerm || !targetSubject || !targetType || !targetCategory) {
        return createJsonResponse({ success: false, error: "يرجى تحديد المسار الهدف بالكامل." });
      }

      const fileName = String(sheet.getRange(row, 2).getValue() || '');
      sheet.getRange(row, 7, 1, 5).setValues([[targetYear, targetTerm, targetSubject, targetType, targetCategory]]);

      if (actor) {
        AuthService.logAudit(actor, 'move_file', fileName, 'إلى: ' + targetYear + ' / ' + targetSubject);
      }
      return createJsonResponse({ success: true });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في نقل الملف: " + e.message });
    }
  },

  getAdminData: function(level, year, term, subject, type, category, actor) {
    try {
      if (level === 'files') {
        const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.ACADEMIC_SHEET);
        if (!sheet) return createJsonResponse({ success: true, data: [] });

        const targetYear = normalizeYear(year);
        if (actor && !this._checkActorYear(actor, targetYear)) {
          return createJsonResponse({ success: false, code: 'FORBIDDEN', error: "ليست لديك صلاحية على هذه السنة." });
        }

        const data = sheet.getDataRange().getValues();
        const result = [];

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
            const originalName = String(row[1] || 'ملف');
            const fileNameWithExt = ensureExtension(originalName, row[4]);
            const storageType = String(row[11] || 'telegram').trim().toLowerCase();
            const githubAssetId = String(row[12] || '').trim();

            let previewUrl = '';
            let downloadUrl = '';
            if (storageType === 'external' && githubAssetId) {
              previewUrl = githubAssetId;
              downloadUrl = githubAssetId;
            } else if (storageType === 'github' && githubAssetId) {
              previewUrl = `${VERCEL_URL}?type=github&asset_id=${encodeURIComponent(githubAssetId)}&name=${encodeURIComponent(fileNameWithExt)}&mode=preview`;
              downloadUrl = `${VERCEL_URL}?type=github&asset_id=${encodeURIComponent(githubAssetId)}&name=${encodeURIComponent(fileNameWithExt)}&mode=download`;
            } else {
              previewUrl = `${VERCEL_URL}?file_id=${encodeURIComponent(row[0])}&name=${encodeURIComponent(fileNameWithExt)}&mode=preview&bot=upload`;
              downloadUrl = `${VERCEL_URL}?file_id=${encodeURIComponent(row[0])}&name=${encodeURIComponent(fileNameWithExt)}&mode=download&bot=upload`;
            }

            result.push({
              rowNumber: i + 1,
              fileId: String(row[0]),
              fileName: originalName,
              fileType: String(row[2] || ''),
              fileSize: String(row[3] || ''),
              fileFormat: String(row[4] || ''),
              date: formatDisplayDate(row[5]),
              storageType: storageType,
              githubAssetId: githubAssetId,
              previewUrl: previewUrl,
              downloadUrl: downloadUrl
            });
          }
        }
        return createJsonResponse({ success: true, data: result });
      }

      return createJsonResponse({ success: false, error: "استخدم CurriculumService لهذا المستوى" });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  getAdminOverview: function(actor) {
    try {
      const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
      const fileSheet = ss.getSheetByName(CONFIG.ACADEMIC_SHEET);
      const curSheet = ss.getSheetByName(CONFIG.CURRICULUM_SHEET);
      const catSheet = ss.getSheetByName(CONFIG.CATEGORIES_SHEET);
      const archSheet = ss.getSheetByName(CONFIG.SHEET_NAME);

      const allowed = actor && actor.role !== 'super_admin' ? actor.allowedYears : ['all'];
      const isAllowedYear = function(y) {
        return allowed.indexOf('all') !== -1 || allowed.indexOf(normalizeYear(y)) !== -1;
      };

      let totalFiles = 0;
      if (fileSheet) {
        const fData = fileSheet.getDataRange().getValues();
        for (let i = 1; i < fData.length; i++) {
          if (fData[i][0] && isAllowedYear(fData[i][6])) totalFiles++;
        }
      }

      let totalSubjects = 0;
      if (curSheet) {
        const cData = curSheet.getDataRange().getValues();
        for (let i = 1; i < cData.length; i++) {
          if (cData[i][2] && isAllowedYear(cData[i][0])) totalSubjects++;
        }
      }

      let totalCategories = 0;
      if (catSheet) {
        const catData = catSheet.getDataRange().getValues();
        for (let i = 1; i < catData.length; i++) {
          if (catData[i][0] && isAllowedYear(catData[i][3])) totalCategories++;
        }
      }

      let totalNews = 0;
      if (archSheet) {
        const nData = archSheet.getDataRange().getValues();
        for (let i = 1; i < nData.length; i++) {
          const cat = String(nData[i][5] || '').trim();
          if (nData[i][0] && (cat === 'announcement' || cat === 'circular')) totalNews++;
        }
      }

      return createJsonResponse({
        success: true,
        data: {
          totalFiles: totalFiles,
          totalSubjects: totalSubjects,
          totalCategories: totalCategories,
          totalNews: totalNews
        }
      });
    } catch (e) {
      return createJsonResponse({ success: false, error: e.message });
    }
  }
};
