/** آیکون «ابزار ریاضی»: چهار عمل اصلی (＋ − × ÷) */
export default function MathIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M3 6.5h7M6.5 3v7M14 6.5h7M4 14.5l5 5M9 14.5l-5 5M14 17h7M17.5 14v.01M17.5 20v.01" />
    </svg>
  );
}
