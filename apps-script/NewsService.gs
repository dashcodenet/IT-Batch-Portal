/**
 * News Service - خدمات الأخبار والتعاميم والإعلانات والتفاعل (الإعجابات والتعليقات)
 * يدعم السجلات القديمة (Telegram)، وملفات GitHub Releases، والروابط الخارجية (YouTube / Drive)
 */

var NewsService = {
  _getSS: function() {
    return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  },

  _ensureLikesSheet: function() {
    const ss = this._getSS();
    let sheet = ss.getSheetByName(CONFIG.NEWS_LIKES_SHEET);
    if (!sheet) {
      sheet = ss.insertSheet(CONFIG.NEWS_LIKES_SHEET);
      sheet.appendRow(['newsId', 'deviceId', 'createdAt']);
      sheet.setFrozenRows(1);
    }
    return sheet;
  },

  _ensureCommentsSheet: function() {
    const ss = this._getSS();
    let sheet = ss.getSheetByName(CONFIG.NEWS_COMMENTS_SHEET);
    if (!sheet) {
      sheet = ss.insertSheet(CONFIG.NEWS_COMMENTS_SHEET);
      sheet.appendRow(['commentId', 'newsId', 'authorName', 'text', 'createdAt', 'status']);
      sheet.setFrozenRows(1);
    }
    return sheet;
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

  _buildUrls: function(row) {
    const fileId = String(row[0] || '');
    const originalName = String(row[1] || '');
    const fileType = String(row[2] || 'document').trim().toLowerCase();
    const storageType = String(row[11] || (fileType === 'text' ? 'none' : 'telegram')).trim().toLowerCase();
    const githubAssetId = String(row[12] || '').trim();

    if (fileType === 'text' || storageType === 'none' || !fileId || fileId.indexOf('news_txt_') === 0) {
      return { previewUrl: '', downloadUrl: '', imageUrl: '', storageType: 'none', githubAssetId: '', externalUrl: '' };
    }

    if (storageType === 'external' && githubAssetId) {
      return {
        previewUrl: githubAssetId,
        downloadUrl: githubAssetId,
        imageUrl: fileType === 'photo' ? githubAssetId : '',
        storageType: 'external',
        githubAssetId: '',
        externalUrl: githubAssetId
      };
    }

    const formatHint = fileType === 'photo' ? 'jpg' : (fileType === 'video' ? 'mp4' : 'bin');
    const fileNameWithExt = ensureExtension(originalName, formatHint);

    let previewUrl = '';
    let downloadUrl = '';
    if (storageType === 'github' && githubAssetId) {
      previewUrl = `${VERCEL_URL}?type=github&asset_id=${encodeURIComponent(githubAssetId)}&name=${encodeURIComponent(fileNameWithExt)}&mode=preview`;
      downloadUrl = `${VERCEL_URL}?type=github&asset_id=${encodeURIComponent(githubAssetId)}&name=${encodeURIComponent(fileNameWithExt)}&mode=download`;
    } else {
      previewUrl = `${VERCEL_URL}?file_id=${encodeURIComponent(fileId)}&name=${encodeURIComponent(fileNameWithExt)}&mode=preview&bot=news`;
      downloadUrl = `${VERCEL_URL}?file_id=${encodeURIComponent(fileId)}&name=${encodeURIComponent(fileNameWithExt)}&mode=download&bot=news`;
    }

    return {
      previewUrl: previewUrl,
      downloadUrl: downloadUrl,
      imageUrl: fileType === 'photo' ? previewUrl : '',
      storageType: storageType,
      githubAssetId: githubAssetId,
      externalUrl: ''
    };
  },

  getEngagementMaps: function(deviceId) {
    const ss = this._getSS();
    const likesCount = {};
    const likedByMe = {};
    const commentsCount = {};
    const dev = String(deviceId || '').trim();

    const likesSheet = ss.getSheetByName(CONFIG.NEWS_LIKES_SHEET);
    if (likesSheet && likesSheet.getLastRow() > 1) {
      const lData = likesSheet.getDataRange().getValues();
      for (let i = 1; i < lData.length; i++) {
        const nid = String(lData[i][0] || '').trim();
        const did = String(lData[i][1] || '').trim();
        if (!nid) continue;
        likesCount[nid] = (likesCount[nid] || 0) + 1;
        if (dev && did === dev) likedByMe[nid] = true;
      }
    }

    const commentsSheet = ss.getSheetByName(CONFIG.NEWS_COMMENTS_SHEET);
    if (commentsSheet && commentsSheet.getLastRow() > 1) {
      const cData = commentsSheet.getDataRange().getValues();
      for (let i = 1; i < cData.length; i++) {
        const nid = String(cData[i][1] || '').trim();
        const status = String(cData[i][5] || 'active').trim();
        if (!nid || status !== 'active') continue;
        commentsCount[nid] = (commentsCount[nid] || 0) + 1;
      }
    }

    return { likesCount: likesCount, likedByMe: likedByMe, commentsCount: commentsCount };
  },

  toggleLike: function(newsId, deviceId) {
    try {
      const nid = String(newsId || '').trim();
      const did = String(deviceId || '').trim();
      if (!nid || !did || did.length < 6) {
        return createJsonResponse({ success: false, error: "معرف الخبر أو الجهاز غير صالح." });
      }

      const sheet = this._ensureLikesSheet();
      const data = sheet.getDataRange().getValues();
      let foundRow = -1;
      let count = 0;

      for (let i = 1; i < data.length; i++) {
        if (String(data[i][0] || '').trim() === nid) {
          count++;
          if (String(data[i][1] || '').trim() === did) {
            foundRow = i + 1;
          }
        }
      }

      let liked = false;
      if (foundRow > -1) {
        sheet.deleteRow(foundRow);
        count = Math.max(0, count - 1);
        liked = false;
      } else {
        sheet.appendRow([nid, did, new Date().toISOString()]);
        count = count + 1;
        liked = true;
      }

      return createJsonResponse({ success: true, data: { newsId: nid, liked: liked, likesCount: count } });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في تسجيل الإعجاب: " + e.message });
    }
  },

  getComments: function(newsId) {
    try {
      const nid = String(newsId || '').trim();
      if (!nid) return createJsonResponse({ success: true, data: [] });

      const sheet = this._getSS().getSheetByName(CONFIG.NEWS_COMMENTS_SHEET);
      if (!sheet || sheet.getLastRow() <= 1) return createJsonResponse({ success: true, data: [] });

      const data = sheet.getDataRange().getValues();
      const result = [];
      for (let i = 1; i < data.length; i++) {
        const row = data[i];
        if (String(row[1] || '').trim() === nid && String(row[5] || 'active').trim() === 'active') {
          result.push({
            id: String(row[0] || ''),
            newsId: nid,
            authorName: String(row[2] || 'طالب'),
            text: String(row[3] || ''),
            createdAt: String(row[4] || '')
          });
        }
      }
      return createJsonResponse({ success: true, data: result.reverse() });
    } catch (e) {
      return createJsonResponse({ success: false, error: e.message });
    }
  },

  addComment: function(newsId, authorName, text) {
    try {
      const nid = String(newsId || '').trim();
      const cleanAuthor = String(authorName || '').replace(/<[^>]*>/g, '').trim();
      const cleanText = String(text || '').replace(/<[^>]*>/g, '').trim();

      if (!nid) return createJsonResponse({ success: false, error: "معرف الخبر مطلوب." });
      if (cleanAuthor.length < 2 || cleanAuthor.length > 50) {
        return createJsonResponse({ success: false, error: "يرجى كتابة اسم واضح (من 2 إلى 50 حرفاً)." });
      }
      if (cleanText.length < 2 || cleanText.length > 600) {
        return createJsonResponse({ success: false, error: "التعليق يجب أن يكون بين 2 و 600 حرف." });
      }

      // التحقق أن الخبر موجود ويسمح بالتعليقات وأنه خبر وليس تعميماً
      const newsSheet = this._getSS().getSheetByName(CONFIG.SHEET_NAME);
      if (newsSheet && newsSheet.getLastRow() > 1) {
        const rowIdx = this._findRowIndex(newsSheet, null, nid);
        if (rowIdx === -1) {
          return createJsonResponse({ success: false, error: "الخبر غير موجود." });
        }
        const rowVals = newsSheet.getRange(rowIdx, 1, 1, 14).getValues()[0];
        const cat = String(rowVals[5] || '').trim();
        const allowVal = String(rowVals[13] || '').trim().toLowerCase();
        if (cat !== 'announcement' || allowVal === 'false') {
          return createJsonResponse({ success: false, error: "التعليقات مغلقة لهذا المنشور." });
        }
      }

      const sheet = this._ensureCommentsSheet();
      const existing = sheet.getDataRange().getValues();
      const now = Date.now();
      let commentsCount = 0;

      for (let i = 1; i < existing.length; i++) {
        if (String(existing[i][1] || '').trim() === nid && String(existing[i][5] || 'active') === 'active') {
          commentsCount++;
          const prevText = String(existing[i][3] || '').trim();
          const prevAuthor = String(existing[i][2] || '').trim();
          const prevTime = new Date(existing[i][4]).getTime() || 0;
          if (prevAuthor === cleanAuthor && prevText === cleanText && (now - prevTime) < 30000) {
            return createJsonResponse({ success: false, error: "تم إرسال هذا التعليق للتو، يرجى الانتظار قليلاً." });
          }
        }
      }

      const commentId = 'cmt_' + now + '_' + Math.floor(Math.random() * 1000);
      const createdAt = new Date(now).toISOString();
      sheet.appendRow([commentId, nid, cleanAuthor, cleanText, createdAt, 'active']);

      return createJsonResponse({
        success: true,
        data: {
          comment: { id: commentId, newsId: nid, authorName: cleanAuthor, text: cleanText, createdAt: createdAt },
          commentsCount: commentsCount + 1
        }
      });
    } catch (e) {
      return createJsonResponse({ success: false, error: "تعذر إضافة التعليق: " + e.message });
    }
  },

  deleteComment: function(commentId, actor) {
    try {
      const cid = String(commentId || '').trim();
      if (!cid) return createJsonResponse({ success: false, error: "معرف التعليق مطلوب." });

      const sheet = this._getSS().getSheetByName(CONFIG.NEWS_COMMENTS_SHEET);
      if (!sheet || sheet.getLastRow() <= 1) {
        return createJsonResponse({ success: false, error: "التعليق غير موجود." });
      }

      const data = sheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][0] || '').trim() === cid) {
          const author = String(data[i][2] || '');
          sheet.deleteRow(i + 1);
          if (actor) {
            AuthService.logAudit(actor, 'delete_comment', cid, author);
          }
          return createJsonResponse({ success: true });
        }
      }
      return createJsonResponse({ success: false, error: "التعليق غير موجود." });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في حذف التعليق: " + e.message });
    }
  },

  updateCategory: function(rowNumber, category) {
    try {
      const sheet = this._getSS().getSheetByName(CONFIG.SHEET_NAME);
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
      const sheet = this._getSS().getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) throw new Error("ورقة " + CONFIG.SHEET_NAME + " غير موجودة");

      const category = String(data.category || 'announcement').trim() === 'circular' ? 'circular' : 'announcement';
      const titleAr = String(data.titleAr || '').trim();
      const titleEn = String(data.titleEn || titleAr).trim();
      const bodyAr = String(data.bodyAr || '').trim();
      const bodyEn = String(data.bodyEn || bodyAr).trim();
      const pinned = data.pinned === true || String(data.pinned) === 'true';

      let allowComments = 'false';
      if (category === 'announcement') {
        allowComments = (data.allowComments === false || String(data.allowComments) === 'false') ? 'false' : 'true';
      }

      let storageType = String(data.storageType || (data.github_asset_id ? 'github' : 'none')).trim().toLowerCase();
      let githubAssetId = String(data.github_asset_id || '').trim();
      const externalUrl = String(data.externalUrl || '').trim();

      if (storageType === 'external' || externalUrl) {
        if (!/^https?:\/\//i.test(externalUrl)) {
          return createJsonResponse({ success: false, error: "الرابط الخارجي يجب أن يبدأ بـ https:// أو http://" });
        }
        storageType = 'external';
        githubAssetId = externalUrl;
      }

      const fileType = storageType === 'none'
        ? 'text'
        : (storageType === 'external'
          ? String(data.fileType || 'video').trim().toLowerCase()
          : String(data.fileType || 'photo').trim().toLowerCase());

      let fileId = '';
      if (storageType === 'github' && githubAssetId) {
        fileId = githubAssetId;
      } else if (storageType === 'external') {
        fileId = 'ext_news_' + Date.now();
      } else {
        fileId = String(data.fileId || ('news_txt_' + Date.now())).trim();
      }

      const fileName = String(data.fileName || titleAr || 'خبر').trim();
      const sizeStr = data.fileSize ? ArchiveService.formatSize(data.fileSize) : (storageType === 'external' ? 'Link' : '0 B');

      if (!titleAr && storageType === 'none') {
        return createJsonResponse({ success: false, error: "يرجى إدخال عنوان أو إرفاق ملف." });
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
        githubAssetId,
        allowComments
      ]);

      if (actor) {
        AuthService.logAudit(actor, 'save_news', titleAr || fileName, category);
      }

      return createJsonResponse({ success: true, rowNumber: sheet.getLastRow(), fileId: fileId });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في النشر: " + e.message });
    }
  },

  updateWebNews: function(data, actor) {
    try {
      const sheet = this._getSS().getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) throw new Error("ورقة " + CONFIG.SHEET_NAME + " غير موجودة");

      const row = this._findRowIndex(sheet, data.rowNumber, data.fileId);
      if (row === -1) return createJsonResponse({ success: false, error: "العنصر غير موجود." });

      const category = String(data.category || 'announcement').trim() === 'circular' ? 'circular' : 'announcement';
      const titleAr = String(data.titleAr || '').trim();
      const titleEn = String(data.titleEn || titleAr).trim();
      const bodyAr = String(data.bodyAr || '').trim();
      const bodyEn = String(data.bodyEn || bodyAr).trim();
      const pinned = data.pinned === true || String(data.pinned) === 'true';

      let allowComments = 'false';
      if (category === 'announcement') {
        allowComments = (data.allowComments === false || String(data.allowComments) === 'false') ? 'false' : 'true';
      }

      if (titleAr) {
        const currentFileName = String(sheet.getRange(row, 2).getValue() || '');
        const extMatch = currentFileName.match(/\.(?:[a-z][a-z0-9]{0,9}|7z|3gp|3g2)$/i);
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
      sheet.getRange(row, 14).setValue(allowComments);

      if (data.externalUrl !== undefined) {
        const extUrl = String(data.externalUrl || '').trim();
        if (extUrl && /^https?:\/\//i.test(extUrl)) {
          sheet.getRange(row, 3).setValue(String(data.fileType || 'video').trim().toLowerCase());
          sheet.getRange(row, 12).setValue('external');
          sheet.getRange(row, 13).setValue(extUrl);
        }
      }

      if (actor) {
        AuthService.logAudit(actor, 'update_news', titleAr || String(sheet.getRange(row, 2).getValue()), category);
      }
      return createJsonResponse({ success: true });
    } catch (e) {
      return createJsonResponse({ success: false, error: "خطأ في التحديث: " + e.message });
    }
  },

  deleteNewsFile: function(rowNumber, fileId, actor) {
    try {
      const ss = this._getSS();
      const sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) throw new Error("ورقة " + CONFIG.SHEET_NAME + " غير موجودة");

      const row = this._findRowIndex(sheet, rowNumber, fileId);
      if (row === -1) return createJsonResponse({ success: false, error: "العنصر غير موجود." });

      const vals = sheet.getRange(row, 1, 1, 14).getValues()[0];
      const deletedId = String(vals[0] || '');
      const deletedMeta = {
        fileId: deletedId,
        fileName: String(vals[6] || vals[1] || ''),
        category: String(vals[5] || ''),
        storageType: String(vals[11] || 'telegram').trim().toLowerCase(),
        githubAssetId: String(vals[12] || '').trim()
      };

      sheet.deleteRow(row);

      // تنظيف الإعجابات والتعليقات المرتبطة بهذا الخبر
      try {
        const likesSheet = ss.getSheetByName(CONFIG.NEWS_LIKES_SHEET);
        if (likesSheet && likesSheet.getLastRow() > 1) {
          const lData = likesSheet.getDataRange().getValues();
          for (let i = lData.length - 1; i >= 1; i--) {
            if (String(lData[i][0] || '').trim() === deletedId) likesSheet.deleteRow(i + 1);
          }
        }
        const cmtSheet = ss.getSheetByName(CONFIG.NEWS_COMMENTS_SHEET);
        if (cmtSheet && cmtSheet.getLastRow() > 1) {
          const cData = cmtSheet.getDataRange().getValues();
          for (let i = cData.length - 1; i >= 1; i--) {
            if (String(cData[i][1] || '').trim() === deletedId) cmtSheet.deleteRow(i + 1);
          }
        }
      } catch (cleanupErr) {
        console.warn('News cleanup warning:', cleanupErr);
      }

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
      const sheet = this._getSS().getSheetByName(CONFIG.SHEET_NAME);
      if (!sheet) return createJsonResponse({ success: true, data: [] });

      const data = sheet.getDataRange().getValues();
      if (data.length <= 1) return createJsonResponse({ success: true, data: [] });

      const eng = this.getEngagementMaps('');
      const self = this;
      const result = [];
      data.slice(1).forEach(function(row, index) {
        const cat = String(row[5] || '').trim();
        if (row[0] && (cat === 'announcement' || cat === 'circular')) {
          const urls = self._buildUrls(row);
          const originalName = String(row[1] || '');
          const titleAr = String(row[6] || '').trim() || stripExtension(originalName);
          const titleEn = String(row[7] || '').trim() || titleAr;
          const id = String(row[0]);
          const allowRaw = String(row[13] || '').trim().toLowerCase();
          const allowComments = cat === 'announcement' ? (allowRaw !== 'false') : false;

          result.push({
            rowNumber: index + 2,
            fileId: id,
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
            externalUrl: urls.externalUrl,
            imageUrl: urls.imageUrl,
            previewUrl: urls.previewUrl,
            downloadUrl: urls.downloadUrl,
            allowComments: allowComments,
            likesCount: eng.likesCount[id] || 0,
            commentsCount: eng.commentsCount[id] || 0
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
      const sheet = this._getSS().getSheetByName(CONFIG.SHEET_NAME);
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
