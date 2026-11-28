/**
 * IT Batch Telegram Backend - Database Layer
 * هذا الملف مسؤول عن جميع التعاملات المباشرة مع Google Sheets
 */

function getSheet() {
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.SHEET_NAME);
}

function isFileArchivedInDB(fileId) {
  try {
    const sheet = getSheet();
    const textFinder = sheet.getRange("A:A").createTextFinder(fileId).matchEntireCell(true);
    return textFinder.findNext() !== null;
  } catch (e) {
    Logger.log("❌ خطأ في فحص التكرار: " + e.message);
    return false;
  }
}

function saveFileToDB(fileId, fileName, fileType, fileSize) {
  try {
    const sheet = getSheet();
    const date = new Date().toLocaleString('ar-EG');
    
    let sizeStr = fileSize + " B";
    if (fileSize > 1024 * 1024) {
      sizeStr = (fileSize / (1024 * 1024)).toFixed(2) + " MB";
    } else if (fileSize > 1024) {
      sizeStr = (fileSize / 1024).toFixed(2) + " KB";
    }

    const rowData = [
      fileId, fileName, fileType, sizeStr, date, 
      CONFIG.PENDING_VALUE, '', '', '', ''
    ];
    
    sheet.appendRow(rowData);
    return sheet.getLastRow();
  } catch (e) {
    Logger.log("❌ خطأ في حفظ الملف: " + e.message);
    return null;
  }
}

function updateFileCategoryInDB(rowNumber, newCategory) {
  try {
    const sheet = getSheet();
    if (rowNumber < 2 || rowNumber > sheet.getLastRow()) return false;

    const currentCategory = String(sheet.getRange(rowNumber, CONFIG.CATEGORY_COL).getValue()).trim();
    if (currentCategory !== CONFIG.PENDING_VALUE) return false;

    sheet.getRange(rowNumber, CONFIG.CATEGORY_COL).setValue(String(newCategory).trim());
    return true;
  } catch (e) {
    Logger.log("❌ خطأ في تحديث التصنيف: " + e.message);
    return false;
  }
}