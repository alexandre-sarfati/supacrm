import { PRODUCT_NAME } from "@/lib/site";

// THE MARK: the ring, in one drawing. The person is the red dot in the middle; the ring around them is the channels
// they are reached on; the square riding the ring is one channel, plugged in. The same drawing as app/icon.svg (the
// favicon), public/brand/mark.svg (the share card's lockup) and the app's mark. `currentColor` draws the ring, so the
// mark is ink on the paper and paper on the dark band.
export function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 32 32" fill="none" className="block shrink-0">
      <path d="M27.39 14.4A11.5 11.5 0 1 1 14.4 4.61" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
      <rect x="20.23" y="3.97" width="7.8" height="7.8" rx="2.5" fill="currentColor" />
      <circle cx="16" cy="16" r="4.8" fill="#D4470F" />
    </svg>
  );
}

// The lockup: the mark beside the name, set in the interface's semibold, tight.
export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2 text-ink">
      <Mark />
      <span className="t-lead font-semibold tracking-[-0.02em]">{PRODUCT_NAME}</span>
    </span>
  );
}
