import type { TranslationKey } from './en';

export const th: Record<TranslationKey, string> = {
  'tabs.today': 'วันนี้',
  'tabs.calendar': 'ปฏิทิน',
  'tabs.library': 'คลัง',
  'tabs.settings': 'ตั้งค่า',

  'today.empty.title': 'วันนี้ยังไม่มีแผน',
  'today.empty.body': 'กิจกรรมที่คุณตั้งเวลาไว้จะแสดงที่นี่ตามลำดับเวลา',
  'calendar.empty.title': 'ปฏิทินยังว่างอยู่',
  'calendar.empty.body': 'กิจกรรมที่ตั้งเวลาไว้จะแสดงที่นี่ทั้งแบบวัน สัปดาห์ และเดือน',
  'library.empty.title': 'ยังไม่มีเทมเพลต',
  'library.empty.body': 'สูตรอาหาร การออกกำลังกาย และกิจวัตรที่อยากใช้ซ้ำจะเก็บไว้ที่นี่',

  'settings.appearance': 'รูปแบบการแสดงผล',
  'settings.theme.system': 'ตามอุปกรณ์',
  'settings.theme.light': 'สว่าง',
  'settings.theme.dark': 'มืด',
  'settings.theme.saveFailed': 'บันทึกธีมไม่สำเร็จ โปรดลองอีกครั้ง',
  'settings.about': 'เกี่ยวกับ',
  'settings.version': 'เวอร์ชัน',
  'settings.timeZone': 'เขตเวลา',

  'startup.error.title': 'Dayflow เปิดข้อมูลของคุณไม่ได้',
  'startup.error.body': 'ข้อมูลของคุณยังไม่ถูกลบ โปรดลองอีกครั้ง หรือเปิดแอปใหม่',
  'startup.error.retry': 'ลองอีกครั้ง',
};
