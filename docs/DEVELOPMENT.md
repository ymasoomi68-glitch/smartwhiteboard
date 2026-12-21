# راهنمای توسعه

## راه‌اندازی
```bash
npm install
npm run dev
```
`predev`/`prebuild` هستهٔ FFmpeg.wasm را از `node_modules` به `public/ffmpeg/` کپی می‌کند (در گیت ذخیره نمی‌شود).

## دستورها
| دستور | کار |
|---|---|
| `npm run dev` | سرور توسعه (Service Worker در این حالت فعال نیست) |
| `npm run build` | بررسی TypeScript و ساخت `dist/` (شامل `dist/sw.js`) |
| `npm run preview` | اجرای نسخهٔ ساخته‌شده؛ برای آزمایش PWA و آفلاین |
| `npm test` | آزمون‌ها (Vitest) |

آزمون‌های رابط (`tests/ui.test.tsx`) به بستهٔ `canvas` نیاز دارند و بدون آن خودکار رد می‌شوند. برای اجرای آن‌ها: `npm i --no-save canvas@3`. آزمون Service Worker پس از `npm run build` فعال می‌شود.

## ساختار
```
src/
  App.tsx                 وضعیت اصلی: پروژه‌ها، صفحه‌ها، تاریخچه، ذخیره، پنل‌ها
  components/
    canvas/               Board (Konva)، ObjectNode، PdfLayer، TextEditor، Background
    toolbar/              Toolbar، OptionsBar، SelectionBar، TopBar، PageBar
    math-tools/           MathLab، Calculator، Symbols
    pdf-viewer/           PdfPanel
    recording/            RecordingPanel، RecorderBar، ShadDialog
    settings/             SettingsPanel، PwaBanner
  features/
    math-kit.ts           ابزار ساخت شیء برای تولیدکننده‌ها (shp، txt، tbl، …)
    registry.ts           فهرست ابزارهای ریاضی؛ هر ابزار: fields + gen(params) → اشیای تخته
    fractions|number-line|geometry|place-value|charts|misc/   تولیدکننده‌ها
    drawing/refine.ts     اصلاح خودکار خط
    screen-recorder/      ضبط (MediaRecorder)
    video-export/         برنامه‌ریزی (plan.ts) و تبدیل (converter.ts، FFmpeg.wasm)
  services/
    storage/              db (IndexedDB)، projects، backup (.swb)، sanitize، usage
    pdf/pdfStore.ts       بارگذاری و رندر PDF (PDF.js، تنبل)
    export/               pdfExport (pdf-lib، تنبل)، overlay
    recording/videoStore.ts
  pwa/pwa.ts              ثبت Service Worker، نصب، به‌روزرسانی
scripts/                  copy-ffmpeg.mjs، sw.template.js
tests/                    آزمون‌ها و فایل‌های نمونه
```

## مدل داده
`Doc → pages[] → objects[]`. هر شیء یکی از `stroke | shape | text | image | table` است (`src/types`). همهٔ خروجی‌های آزمایشگاه ریاضی هم از همین اشیا ساخته می‌شوند، پس انتخاب‌پذیر و ویرایش‌پذیرند. صفحهٔ PDF یک `Page` با `pdf: {id, n, w, h}` و پس‌زمینهٔ `pdf` است؛ حاشیه‌نویسی‌ها اشیای عادی روی آن‌اند.

## افزودن ابزار ریاضی
در یکی از پوشه‌های `features/*` یک `MathTool` تعریف کنید و در `registry.ts` اضافه کنید:
```ts
{ id: 'my-tool', group: 'سایر ابزارها', title: 'ابزار من',
  fields: [{ key: 'n', label: 'عدد', type: 'number', def: 3, min: 1, max: 10 }],
  gen: (p) => ({ objs: [txt(10, 10, fd(num(p, 'n', 1, 10)))], w: 100, h: 50 }) }
```
`gen` باید خروجی معتبر بدهد یا با `fail('پیام فارسی')` خطا بدهد؛ آزمون `unit.test.ts` همهٔ ابزارها را خودکار امتحان می‌کند.

## نکات مهم
- رسم زنده با Konva به‌صورت imperative و با ref انجام می‌شود (نه state)، تا هنگام رها کردن اشاره‌گر نقطه‌ای گم نشود و با اشیای زیاد کند نشود.
- `ObjectNode` با `memo` فقط برای شیء تغییرکرده دوباره رسم می‌شود.
- ضبط «فقط تخته» از canvasهای Konva (همهٔ لایه‌ها جز آخرین لایه، یعنی لایهٔ انتخاب) تصویر می‌سازد؛ پس لایهٔ UI باید همیشه آخرین لایه بماند.
- ورودی‌های بیرونی (پشتیبان، تصویر) فقط از `sanitize.ts` و `utils/image.ts` عبور می‌کنند.
- Service Worker را `vite.config.ts` (افزونهٔ `swPlugin`) از `scripts/sw.template.js` می‌سازد.
