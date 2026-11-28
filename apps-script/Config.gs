/**
 * IT Batch Telegram Backend - Configuration
 * ملف الإعدادات الثابتة (Pure Data)
 */

var CONFIG = {
  // 1. توكنات البوتات
  NEWS_BOT_TOKEN: '8844991808:AAGUxYZ5hY6UDh-Iubq_QkIumTFdl6djbOg', // بوت الأخبار
  ADMIN_BOT_TOKEN: '8969870263:AAGBtSZ2V3UNz7qLCeveiK54LppvvZZilQE', // البوت الرئيسي
  UPLOAD_BOT_TOKEN: '9156609980:AAEPb_sOkRnEptzxBDa_VASCtXwEhc0YPzo', // بوت الرفع الجديد (Upload_data_It_bot)
  
  // 2. معلومات قاعدة البيانات (Google Sheets)
  SPREADSHEET_ID: '1W23-I964jQinsNgIOOdyI3_WhaYb27a128scqhutuX4', 
  SHEET_NAME: 'Archive', // للأخبار والإعلانات
  
  // 3. إعدادات النظام (Constants)
  CATEGORY_COL: 6,          // رقم عمود التصنيف (F) - category
  SUB_CATEGORY_COL: 11,     // رقم عمود الفئة الفرعية (K) - sub_category
  PENDING_VALUE: 'pending', // القيمة الافتراضية للحالة المعلقة
  CACHE_TTL: 3600,          // مدة بقاء التحديث في الكاش لمنع التكرار (بالثواني)
  
  // 4. أنواع الملفات المدعومة
  SUPPORTED_TYPES: ['photo', 'document']
};