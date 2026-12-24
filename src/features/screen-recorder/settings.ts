export type RecMode = 'board' | 'screen' | 'window';
export interface RecSettings {
  mode: RecMode; height: 480 | 720 | 1080; fps: 15 | 25 | 30;
  mic: boolean; deviceId: string; videoKbps: number; format: 'auto' | 'mp4' | 'webm';
  /** کشیدن مکان‌نما در ضبط تخته */
  cursor: boolean;
  /** حالت سبک: فقط ناحیهٔ تغییرکرده دوباره کشیده می‌شود (برای سیستم ضعیف) */
  light: boolean;
}
/** نرخ بیت پیش‌فرض هر کیفیت (کیلوبیت بر ثانیه)؛ برای محتوای تخته کم و مناسب ارسال در شاد */
export const DEFAULT_KBPS: Record<RecSettings['height'], number> = { 480: 450, 720: 800, 1080: 2000 };
export const DEFAULT_SETTINGS: RecSettings = { mode: 'board', height: 720, fps: 25, mic: true, deviceId: '', videoKbps: DEFAULT_KBPS[720], format: 'auto', cursor: true, light: false };
export const AUDIO_KBPS = 64;
