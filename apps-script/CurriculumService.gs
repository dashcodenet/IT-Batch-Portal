/**
 * Curriculum Service - خدمات المواد والفئات
 */

var CurriculumService = {
  getCurriculumData: function(level, year, term) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Curriculum');
      let rows = [];
      
      if (sheet) {
        const data = sheet.getDataRange().getValues();
        if (data.length > 1) rows = data.slice(1);
      }
      
      if (level === 'years') {
        const years = new Set(['year-1', 'year-2', 'year-3', 'year-4']);
        rows.forEach(row => { if (row[0]) years.add(normalizeYear(row[0])); });
        return createJsonResponse({ success: true, data: Array.from(years) });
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
        rows.forEach(row => { 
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
  
  addSubject: function(year, term, subject) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Curriculum');
      if (!sheet) throw new Error("ورقة Curriculum غير موجودة");
      
      const targetYear = normalizeYear(year);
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
      return createJsonResponse({ success: true });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  deleteSubject: function(year, term, subject) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Curriculum');
      if (!sheet) throw new Error("ورقة Curriculum غير موجودة");
      
      const targetYear = normalizeYear(year);
      const targetTerm = normalizeTerm(term);
      const targetSubject = String(subject || '').trim();
      
      const data = sheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (normalizeYear(data[i][0]) === targetYear && 
            normalizeTerm(data[i][1]) === targetTerm && 
            String(data[i][2]).trim() === targetSubject) {
          sheet.deleteRow(i + 1);
          return createJsonResponse({ success: true });
        }
      }
      return createJsonResponse({ success: false, error: "المادة غير موجودة" });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  renameSubject: function(year, term, oldSubject, newSubject) {
    try {
      const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
      const sheet = ss.getSheetByName('Curriculum');
      if (!sheet) throw new Error("ورقة Curriculum غير موجودة");
      
      const targetYear = normalizeYear(year);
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

      // تحديث اسم المادة في Categories و AcademicFiles حتى لا تضيع الملفات والفئات المرتبطة بها
      const catSheet = ss.getSheetByName('Categories');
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

      const fileSheet = ss.getSheetByName('AcademicFiles');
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

      return createJsonResponse({ success: true });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  getCategories: function(year, term, subject, type) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Categories');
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

  addCategory: function(id, nameAr, nameEn, year, term, subject, type) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Categories');
      if (!sheet) throw new Error("ورقة Categories غير موجودة");
      
      const nYear = normalizeYear(year);
      const nTerm = normalizeTerm(term);
      const nSubj = String(subject || '').trim();
      const nType = normalizeType(type);
      const nAr = String(nameAr || '').trim();
      const nEn = String(nameEn || nAr).trim();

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

      sheet.appendRow([id, nAr, nEn, nYear, nTerm, nSubj, nType]);
      return createJsonResponse({ success: true });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  renameCategory: function(id, nameAr, nameEn) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Categories');
      if (!sheet) throw new Error("ورقة Categories غير موجودة");
      
      const textFinder = sheet.getRange("A:A").createTextFinder(String(id).trim()).matchEntireCell(true);
      const cell = textFinder.findNext();
      
      if (cell) {
        const row = cell.getRow();
        const nAr = String(nameAr || '').trim();
        const nEn = String(nameEn || nAr).trim();
        sheet.getRange(row, 2).setValue(nAr);
        sheet.getRange(row, 3).setValue(nEn);
        return createJsonResponse({ success: true });
      }
      return createJsonResponse({ success: false, error: "الفئة غير موجودة" });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  },

  deleteCategory: function(id) {
    try {
      const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Categories');
      if (!sheet) throw new Error("ورقة Categories غير موجودة");
      
      const textFinder = sheet.getRange("A:A").createTextFinder(String(id).trim()).matchEntireCell(true);
      const cell = textFinder.findNext();
      
      if (cell) {
        sheet.deleteRow(cell.getRow());
        return createJsonResponse({ success: true });
      }
      return createJsonResponse({ success: false, error: "الفئة غير موجودة" });
    } catch (error) {
      return createJsonResponse({ success: false, error: error.message });
    }
  }
};
