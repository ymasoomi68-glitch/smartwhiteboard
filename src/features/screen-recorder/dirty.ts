/** نشانهٔ «تخته تغییر کرده است» برای ضبط: فریم تازه فقط وقتی ساخته می‌شود که لازم باشد */
let until = 0;
export const markBoardDirty = () => { until = performance.now() + 150; };
export const isBoardDirty = () => performance.now() < until;
