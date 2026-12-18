/**
 * IT Batch Portal - Configuration
 * ملف الإعدادات الثابتة وبيانات الأوراق
 */

var CONFIG = {
  // 1. توكنات البوتات القديمة (تُستخدم فقط لتمرير الملفات القديمة المخزنة سابقاً على تيليجرام)
  NEWS_BOT_TOKEN: '8844991808:AAGUxYZ5hY6UDh-Iubq_QkIumTFdl6djbOg',
  ADMIN_BOT_TOKEN: '8969870263:AAGBtSZ2V3UNz7qLCeveiK54LppvvZZilQE',
  UPLOAD_BOT_TOKEN: '9156609980:AAEPb_sOkRnEptzxBDa_VASCtXwEhc0YPzo',

  // 2. معلومات قاعدة البيانات (Google Sheets)
  SPREADSHEET_ID: '1W23-I964jQinsNgIOOdyI3_WhaYb27a128scqhutuX4',
  SHEET_NAME: 'Archive',              // الأخبار والإعلانات والتعاميم
  ACADEMIC_SHEET: 'AcademicFiles',    // الملفات الأكاديمية
  CURRICULUM_SHEET: 'Curriculum',     // السنوات والتروم والمواد
  CATEGORIES_SHEET: 'Categories',     // الفئات
  ADMINS_SHEET: 'Admins',             // حسابات المشرفين والحساب الرئيسي
  SESSIONS_SHEET: 'AdminSessions',    // جلسات تسجيل الدخول
  AUDIT_SHEET: 'AuditLog',            // سجل النشاط الإداري
  SCHEDULE_SHEET: 'Schedule',         // الجداول الدراسية
  SETTINGS_SHEET: 'SiteSettings',     // إعدادات الموقع العامة
  NEWS_LIKES_SHEET: 'NewsLikes',      // إعجابات الأخبار
  NEWS_COMMENTS_SHEET: 'NewsComments',// تعليقات الأخبار
  PORTAL_VERSION: '2.0',

  // 3. إعدادات النظام
  CATEGORY_COL: 6,
  SUB_CATEGORY_COL: 11,
  PENDING_VALUE: 'pending',
  CACHE_TTL: 3600,
  SESSION_TTL_MS: 7 * 24 * 60 * 60 * 1000, // 7 أيام
  ALL_PERMISSIONS: ['upload', 'edit', 'delete', 'subjects', 'news', 'schedule'],
  ALL_YEARS: ['year-1', 'year-2', 'year-3', 'year-4'],

  // 4. أنواع الملفات المدعومة
  SUPPORTED_TYPES: ['photo', 'video', 'audio', 'document', 'text', 'external']
};
