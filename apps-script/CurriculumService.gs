/**
 * Curriculum Service - خدمات المواد والفئات
 */

var CurriculumService = {
  _checkActorYear: function(actor, yearVal) {
    if (!actor || actor.role === 'super_admin') return true;
    const ny = normalizeYear(yearVal);
    return actor.allowedYears.indexOf('all') !== -1 || actor.allowedYears.indexOf(ny) !== -1;
  },

  getCurriculumData: function(level, year, term, actor) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.CURRICULUM_SHEET);
      let rows = [];

      if (sheet) {
        const data = sheet.getDataRange().getValues();
        if (data.length > 1) rows = data.slice(1);
      }

      if (level === 'years') {
        const years = new Set(['year-1', 'year-2', 'year-3', 'year-4']);
        rows.forEach(function(row) { if (row[0]) years.add(normalizeYear(row[0])); });
        let arr = Array.from(years);
        if (actor && actor.role !== 'super_admin' && actor.allowedYears.indexOf('all') === -1) {
          arr = arr.filter(function(y) { return actor.allowedYears.indexOf(y) !== -1; });
        }
        return createJsonResponse({ success: true, data: arr });
      }

      if (level === 'terms') {
        const terms = new Set();
        const targetYear = normalizeYear(year);

        for (let i = 0; i < rows.length; i++) {
          if (normalizeYear(rows[i][0]) === targetYear && rows[i][1]) {
            terms.add(normalizeTerm(rows[i][1]));
          }
        }

        if (terms.size === 0) {
          terms.add('term-1');
          terms.add('term-2');
        }

        return createJsonResponse({ success: true, data: Array.from(terms) });
      }

      if (level === 'subjects') {
        const subjects = new Set();
        const targetYear = normalizeYear(year);
        const targetTerm = normalizeTerm(term);
        rows.forEach(function(row) {
          if (normalizeYear(row[0]) === targetYear && normalizeTerm(row[1]) === targetTerm && row[2]) {
            subjects.add(String(row[2]).trim());
          }
        });
        return createJsonResponse({ success: true, data: Array.from(subjects) });
      }

      return createJsonResponse({ success: false, error: "مستوى غير معروف" });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  addSubject: function(year, term, subject, actor) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.CURRICULUM_SHEET);
      if (!sheet) throw new Error("ورقة Curriculum غير موجودة");

      const targetYear = normalizeYear(year);
      if (!this._checkActorYear(actor, targetYear)) {
        return createJsonResponse({ success: false, code: 'FORBIDDEN', error: "ليست لديك صلاحية على هذه السنة." });
      }

      const targetTerm = normalizeTerm(term);
      const targetSubject = String(subject || '').trim();
      if (!targetSubject) return createJsonResponse({ success: false, error: "اسم المادة مطلوب." });

      const data = sheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (normalizeYear(data[i][0]) === targetYear &&
            normalizeTerm(data[i][1]) === targetTerm &&
            String(data[i][2]).trim().toLowerCase() === targetSubject.toLowerCase()) {
          return createJsonResponse({ success: false, error: "هذه المادة موجودة مسبقاً في هذا الترم." });
        }
      }

      sheet.appendRow([targetYear, targetTerm, targetSubject]);
      if (actor) AuthService.logAudit(actor, 'add_subject', targetSubject, targetYear + ' / ' + targetTerm);
      return createJsonResponse({ success: true });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  deleteSubject: function(year, term, subject, force, actor) {
    try {
      const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
      const sheet = ss.getSheetByName(CONFIG.CURRICULUM_SHEET);
      if (!sheet) throw new Error("ورقة Curriculum غير موجودة");

      const targetYear = normalizeYear(year);
      if (!this._checkActorYear(actor, targetYear)) {
        return createJsonResponse({ success: false, code: 'FORBIDDEN', error: "ليست لديك صلاحية على هذه السنة." });
      }

      const targetTerm = normalizeTerm(term);
      const targetSubject = String(subject || '').trim();
      const targetLower = targetSubject.toLowerCase();

      // فحص الملفات المرتبطة لمنع فقدان الارتباطات أو بقاء ملفات يتيمة في GitHub
      const fileSheet = ss.getSheetByName(CONFIG.ACADEMIC_SHEET);
      let linkedFiles = 0;
      if (fileSheet) {
        const fData = fileSheet.getDataRange().getValues();
        for (let i = 1; i < fData.length; i++) {
          if (fData[i][0] &&
              normalizeYear(fData[i][6]) === targetYear &&
              normalizeTerm(fData[i][7]) === targetTerm &&
              String(fData[i][8] || '').trim().toLowerCase() === targetLower) {
            linkedFiles++;
          }
        }
      }

      if (linkedFiles > 0 && force !== true) {
        return createJsonResponse({
          success: false,
          error: `توجد ${linkedFiles} ملفات مرتبطة بهذه المادة. احذف الملفات أولاً حتى تُحذف أيضاً من GitHub.`
        });
      }

      const data = sheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (normalizeYear(data[i][0]) === targetYear &&
            normalizeTerm(data[i][1]) === targetTerm &&
            String(data[i][2]).trim() === targetSubject) {
          sheet.deleteRow(i + 1);

          // حذف الفئات المرتبطة بهذه المادة
          const catSheet = ss.getSheetByName(CONFIG.CATEGORIES_SHEET);
          if (catSheet) {
            const cData = catSheet.getDataRange().getValues();
            for (let j = cData.length - 1; j >= 1; j--) {
              if (normalizeYear(cData[j][3]) === targetYear &&
                  normalizeTerm(cData[j][4]) === targetTerm &&
                  String(cData[j][5] || '').trim().toLowerCase() === targetLower) {
                catSheet.deleteRow(j + 1);
              }
            }
          }

          if (actor) AuthService.logAudit(actor, 'delete_subject', targetSubject, targetYear + ' / ' + targetTerm);
          return createJsonResponse({ success: true });
        }
      }
      return createJsonResponse({ success: false, error: "المادة غير موجودة" });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  renameSubject: function(year, term, oldSubject, newSubject, actor) {
    try {
      const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
      const sheet = ss.getSheetByName(CONFIG.CURRICULUM_SHEET);
      if (!sheet) throw new Error("ورقة Curriculum غير موجودة");

      const targetYear = normalizeYear(year);
      if (!this._checkActorYear(actor, targetYear)) {
        return createJsonResponse({ success: false, code: 'FORBIDDEN', error: "ليست لديك صلاحية على هذه السنة." });
      }

      const targetTerm = normalizeTerm(term);
      const targetOld = String(oldSubject || '').trim();
      const targetNew = String(newSubject || '').trim();
      if (!targetNew) return createJsonResponse({ success: false, error: "الاسم الجديد مطلوب." });

      const data = sheet.getDataRange().getValues();
      let foundRow = -1;

      for (let i = 1; i < data.length; i++) {
        const rYear = normalizeYear(data[i][0]);
        const rTerm = normalizeTerm(data[i][1]);
        const rSubj = String(data[i][2] || '').trim();
        if (rYear === targetYear && rTerm === targetTerm) {
          if (rSubj === targetOld && foundRow === -1) foundRow = i + 1;
          if (rSubj.toLowerCase() === targetNew.toLowerCase() && rSubj !== targetOld) {
            return createJsonResponse({ success: false, error: "يوجد مادة أخرى بهذا الاسم مسبقاً." });
          }
        }
      }

      if (foundRow === -1) {
        return createJsonResponse({ success: false, error: "المادة غير موجودة" });
      }

      sheet.getRange(foundRow, 3).setValue(targetNew);

      const catSheet = ss.getSheetByName(CONFIG.CATEGORIES_SHEET);
      if (catSheet) {
        const catData = catSheet.getDataRange().getValues();
        for (let i = 1; i < catData.length; i++) {
          if (normalizeYear(catData[i][3]) === targetYear &&
              normalizeTerm(catData[i][4]) === targetTerm &&
              String(catData[i][5] || '').trim() === targetOld) {
            catSheet.getRange(i + 1, 6).setValue(targetNew);
          }
        }
      }

      const fileSheet = ss.getSheetByName(CONFIG.ACADEMIC_SHEET);
      if (fileSheet) {
        const fileData = fileSheet.getDataRange().getValues();
        for (let i = 1; i < fileData.length; i++) {
          if (normalizeYear(fileData[i][6]) === targetYear &&
              normalizeTerm(fileData[i][7]) === targetTerm &&
              String(fileData[i][8] || '').trim() === targetOld) {
            fileSheet.getRange(i + 1, 9).setValue(targetNew);
          }
        }
      }

      if (actor) AuthService.logAudit(actor, 'rename_subject', targetOld + ' → ' + targetNew, targetYear + ' / ' + targetTerm);
      return createJsonResponse({ success: true });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  getCategories: function(year, term, subject, type) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.CATEGORIES_SHEET);
      if (!sheet) return createJsonResponse({ success: true, data: [] });

      const data = sheet.getDataRange().getValues();
      const result = [];

      const tYear = year ? normalizeYear(year) : '';
      const tTerm = term ? normalizeTerm(term) : '';
      const tSubj = String(subject || '').trim().toLowerCase();
      const tType = type ? normalizeType(type) : '';

      for (let i = 1; i < data.length; i++) {
        if (data[i][0]) {
          const dYear = normalizeYear(data[i][3]);
          const dTerm = normalizeTerm(data[i][4]);
          const dSubj = String(data[i][5] || '').trim().toLowerCase();
          const dType = normalizeType(data[i][6]);

          const matchYear = !tYear || dYear === tYear;
          const matchTerm = !tTerm || dTerm === tTerm;
          const matchSubject = !tSubj || dSubj === tSubj;
          const matchType = !tType || dType === tType;

          if (matchYear && matchTerm && matchSubject && matchType) {
            result.push({
              id: String(data[i][0]).trim(),
              nameAr: String(data[i][1] || data[i][0]).trim(),
              nameEn: String(data[i][2] || data[i][1] || data[i][0]).trim()
            });
          }
        }
      }
      return createJsonResponse({ success: true, data: result });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  addCategory: function(id, nameAr, nameEn, year, term, subject, type, actor) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.CATEGORIES_SHEET);
      if (!sheet) throw new Error("ورقة Categories غير موجودة");

      const nYear = normalizeYear(year);
      if (!this._checkActorYear(actor, nYear)) {
        return createJsonResponse({ success: false, code: 'FORBIDDEN', error: "ليست لديك صلاحية على هذه السنة." });
      }

      const nTerm = normalizeTerm(term);
      const nSubj = String(subject || '').trim();
      const nType = normalizeType(type);
      const nAr = String(nameAr || '').trim();
      const nEn = String(nameEn || nAr).trim();
      const nId = String(id || ('c_' + Date.now())).trim();

      if (!nAr) return createJsonResponse({ success: false, error: "اسم الفئة مطلوب." });

      const data = sheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (data[i][0] &&
            normalizeYear(data[i][3]) === nYear &&
            normalizeTerm(data[i][4]) === nTerm &&
            String(data[i][5] || '').trim().toLowerCase() === nSubj.toLowerCase() &&
            normalizeType(data[i][6]) === nType &&
            String(data[i][1] || '').trim() === nAr) {
          return createJsonResponse({ success: false, error: "هذه الفئة موجودة مسبقاً." });
        }
      }

      sheet.appendRow([nId, nAr, nEn, nYear, nTerm, nSubj, nType]);
      if (actor) AuthService.logAudit(actor, 'add_category', nAr, nYear + ' / ' + nSubj + ' / ' + nType);
      return createJsonResponse({ success: true, data: { id: nId } });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  renameCategory: function(id, nameAr, nameEn, actor) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.CATEGORIES_SHEET);
      if (!sheet) throw new Error("ورقة Categories غير موجودة");

      const textFinder = sheet.getRange("A:A").createTextFinder(String(id).trim()).matchEntireCell(true);
      const cell = textFinder.findNext();

      if (cell) {
        const row = cell.getRow();
        const rowYear = normalizeYear(sheet.getRange(row, 4).getValue());
        if (!this._checkActorYear(actor, rowYear)) {
          return createJsonResponse({ success: false, code: 'FORBIDDEN', error: "ليست لديك صلاحية لتعديل فئات هذه السنة." });
        }
        const nAr = String(nameAr || '').trim();
        const nEn = String(nameEn || nAr).trim();
        if (!nAr) return createJsonResponse({ success: false, error: "اسم الفئة مطلوب." });
        sheet.getRange(row, 2).setValue(nAr);
        sheet.getRange(row, 3).setValue(nEn);
        if (actor) AuthService.logAudit(actor, 'rename_category', nAr, rowYear);
        return createJsonResponse({ success: true });
      }
      return createJsonResponse({ success: false, error: "الفئة غير موجودة" });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  deleteCategory: function(id, force, actor) {
    try {
      const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
      const sheet = ss.getSheetByName(CONFIG.CATEGORIES_SHEET);
      if (!sheet) throw new Error("ورقة Categories غير موجودة");

      const targetId = String(id || '').trim();
      const textFinder = sheet.getRange("A:A").createTextFinder(targetId).matchEntireCell(true);
      const cell = textFinder.findNext();

      if (cell) {
        const row = cell.getRow();
        const rowYear = normalizeYear(sheet.getRange(row, 4).getValue());
        if (!this._checkActorYear(actor, rowYear)) {
          return createJsonResponse({ success: false, code: 'FORBIDDEN', error: "ليست لديك صلاحية لحذف فئات هذه السنة." });
        }

        const fileSheet = ss.getSheetByName(CONFIG.ACADEMIC_SHEET);
        let linkedFiles = 0;
        if (fileSheet) {
          const fData = fileSheet.getDataRange().getValues();
          for (let i = 1; i < fData.length; i++) {
            if (fData[i][0] && String(fData[i][10] || '').trim() === targetId) {
              linkedFiles++;
            }
          }
        }
        if (linkedFiles > 0 && force !== true) {
          return createJsonResponse({
            success: false,
            error: `توجد ${linkedFiles} ملفات داخل هذه الفئة. احذف الملفات أولاً حتى تُحذف أيضاً من GitHub.`
          });
        }

        const catName = String(sheet.getRange(row, 2).getValue() || targetId);
        sheet.deleteRow(row);
        if (actor) AuthService.logAudit(actor, 'delete_category', catName, rowYear);
        return createJsonResponse({ success: true });
      }
      return createJsonResponse({ success: false, error: "الفئة غير موجودة" });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  }
};
