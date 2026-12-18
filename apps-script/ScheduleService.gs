/**
 * Schedule Service - خدمات إدارة وعرض الجداول الدراسية
 */

var ScheduleService = {
  DAYS_META: [
    { id: 'sat', order: 0, nameAr: 'السبت', nameEn: 'Saturday' },
    { id: 'sun', order: 1, nameAr: 'الأحد', nameEn: 'Sunday' },
    { id: 'mon', order: 2, nameAr: 'الإثنين', nameEn: 'Monday' },
    { id: 'tue', order: 3, nameAr: 'الثلاثاء', nameEn: 'Tuesday' },
    { id: 'wed', order: 4, nameAr: 'الأربعاء', nameEn: 'Wednesday' },
    { id: 'thu', order: 5, nameAr: 'الخميس', nameEn: 'Thursday' }
  ],

  _ensureSheet: function() {
    const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    let sheet = ss.getSheetByName(CONFIG.SCHEDULE_SHEET);
    if (!sheet) {
      sheet = ss.insertSheet(CONFIG.SCHEDULE_SHEET);
      sheet.appendRow(['id', 'year', 'term', 'dayId', 'time', 'subjectAr', 'subjectEn', 'room', 'type']);
      sheet.setFrozenRows(1);
    } else if (sheet.getLastRow() === 0) {
      sheet.appendRow(['id', 'year', 'term', 'dayId', 'time', 'subjectAr', 'subjectEn', 'room', 'type']);
      sheet.setFrozenRows(1);
    }
    return sheet;
  },

  _normalizeDayId: function(val) {
    const d = String(val || '').trim().toLowerCase();
    if (['sat', 'saturday', 'السبت', '0'].includes(d)) return 'sat';
    if (['sun', 'sunday', 'الأحد', 'الاحد', '1'].includes(d)) return 'sun';
    if (['mon', 'monday', 'الإثنين', 'الاثنين', '2'].includes(d)) return 'mon';
    if (['tue', 'tuesday', 'الثلاثاء', '3'].includes(d)) return 'tue';
    if (['wed', 'wednesday', 'الأربعاء', 'الاربعاء', '4'].includes(d)) return 'wed';
    if (['thu', 'thursday', 'الخميس', '5'].includes(d)) return 'thu';
    return 'sat';
  },

  _getSlotsRaw: function(year, term) {
    const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    const sheet = ss.getSheetByName(CONFIG.SCHEDULE_SHEET);
    if (!sheet) return [];

    const nYear = normalizeYear(year);
    const nTerm = normalizeTerm(term);
    const data = sheet.getDataRange().getValues();
    const slots = [];

    for (let i = 1; i < data.length; i++) {
      const r = data[i];
      if (!r[0]) continue;
      if (normalizeYear(r[1]) === nYear && normalizeTerm(r[2]) === nTerm) {
        slots.push({
          id: String(r[0]).trim(),
          year: nYear,
          term: nTerm,
          dayId: this._normalizeDayId(r[3]),
          time: String(r[4] || '').trim(),
          subjectAr: String(r[5] || '').trim(),
          subjectEn: String(r[6] || r[5] || '').trim(),
          room: String(r[7] || '').trim(),
          type: String(r[8] || 'lecture').trim().toLowerCase()
        });
      }
    }
    return slots;
  },

  _groupByDays: function(slots) {
    const map = {};
    this.DAYS_META.forEach(function(d) {
      map[d.id] = { id: d.id, nameAr: d.nameAr, nameEn: d.nameEn, slots: [] };
    });

    slots.forEach(function(s) {
      if (map[s.dayId]) {
        map[s.dayId].slots.push(s);
      }
    });

    return this.DAYS_META
      .map(function(d) { return map[d.id]; })
      .filter(function(day) { return day.slots.length > 0; });
  },

  getWebSchedule: function(year, term) {
    try {
      const nYear = normalizeYear(year || 'year-1');
      const nTerm = normalizeTerm(term || 'term-1');
      const slots = this._getSlotsRaw(nYear, nTerm);
      const days = this._groupByDays(slots);
      return createJsonResponse({
        success: true,
        data: { year: nYear, term: nTerm, days: days }
      });
    } catch (e) {
      return createJsonResponse({ success: false, error: e.message });
    }
  },

  getAdminSchedule: function(year, term, actor) {
    try {
      const nYear = normalizeYear(year || 'year-1');
      const nTerm = normalizeTerm(term || 'term-1');
      const slots = this._getSlotsRaw(nYear, nTerm);
      return createJsonResponse({
        success: true,
        data: {
          year: nYear,
          term: nTerm,
          slots: slots,
          days: this._groupByDays(slots)
        }
      });
    } catch (e) {
      return createJsonResponse({ success: false, error: e.message });
    }
  },

  saveScheduleSlot: function(payload, actor) {
    try {
      const sheet = this._ensureSheet();
      const nYear = normalizeYear(payload.year);
      const nTerm = normalizeTerm(payload.term);
      const dayId = this._normalizeDayId(payload.dayId);
      const time = String(payload.time || '').trim();
      const subjectAr = String(payload.subjectAr || '').trim();
      const subjectEn = String(payload.subjectEn || subjectAr).trim();
      const room = String(payload.room || '').trim();
      const slotType = ['lecture', 'lab', 'exam'].includes(String(payload.type || '').toLowerCase())
        ? String(payload.type).toLowerCase()
        : 'lecture';

      if (!nYear || !nTerm || !time || !subjectAr) {
        return createJsonResponse({ success: false, error: 'السنة والترم والوقت واسم المادة مطلوبة.' });
      }

      const slotId = String(payload.id || '').trim();
      if (slotId) {
        const data = sheet.getDataRange().getValues();
        for (let i = 1; i < data.length; i++) {
          if (String(data[i][0] || '').trim() === slotId) {
            const rowYear = normalizeYear(data[i][1]);
            if (actor && actor.role !== 'super_admin' && actor.allowedYears.indexOf('all') === -1 && actor.allowedYears.indexOf(rowYear) === -1) {
              return createJsonResponse({ success: false, code: 'FORBIDDEN', error: 'ليست لديك صلاحية على سنة هذه الحصة.' });
            }
            const rowNum = i + 1;
            sheet.getRange(rowNum, 2, 1, 8).setValues([[nYear, nTerm, dayId, time, subjectAr, subjectEn, room, slotType]]);
            AuthService.logAudit(actor, 'update_schedule_slot', subjectAr, nYear + ' / ' + nTerm + ' / ' + dayId + ' ' + time);
            return createJsonResponse({ success: true, data: { id: slotId } });
          }
        }
        return createJsonResponse({ success: false, error: 'الحصة المطلوبة غير موجودة.' });
      }

      const newId = 'sch_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      sheet.appendRow([newId, nYear, nTerm, dayId, time, subjectAr, subjectEn, room, slotType]);
      AuthService.logAudit(actor, 'add_schedule_slot', subjectAr, nYear + ' / ' + nTerm + ' / ' + dayId + ' ' + time);
      return createJsonResponse({ success: true, data: { id: newId } });
    } catch (e) {
      return createJsonResponse({ success: false, error: e.message });
    }
  },

  deleteScheduleSlot: function(id, actor) {
    try {
      const sheet = this._ensureSheet();
      const targetId = String(id || '').trim();
      if (!targetId) return createJsonResponse({ success: false, error: 'معرف الحصة مطلوب.' });

      const data = sheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][0] || '').trim() === targetId) {
          const rowYear = normalizeYear(data[i][1]);
          if (actor && actor.role !== 'super_admin' && actor.allowedYears.indexOf('all') === -1 && actor.allowedYears.indexOf(rowYear) === -1) {
            return createJsonResponse({ success: false, code: 'FORBIDDEN', error: 'ليست لديك صلاحية لحذف حصة من هذه السنة.' });
          }
          const subj = String(data[i][5] || '');
          sheet.deleteRow(i + 1);
          AuthService.logAudit(actor, 'delete_schedule_slot', subj, rowYear);
          return createJsonResponse({ success: true });
        }
      }
      return createJsonResponse({ success: false, error: 'الحصة غير موجودة.' });
    } catch (e) {
      return createJsonResponse({ success: false, error: e.message });
    }
  }
};
