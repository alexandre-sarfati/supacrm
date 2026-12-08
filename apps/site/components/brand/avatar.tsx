import { PEOPLE, type PersonId } from "@/lib/people";

// A PERSON'S PORTRAIT: the brand's one way to draw somebody. A painted head and shoulders on their own colour, cut to a
// disc by CSS (`.av`), served from public/brand/people/<who>-<width>.webp (160 and 320 for everyone, 560 for Maya, the
// hero). Every face is invented. Decoration beside a name that is already
// written, so empty alt. Lazy, except the hero's
// (drawn at about half its size on a phone, so asked at half).
const WIDTHS: Partial<Record<PersonId, readonly number[]>> = { maya: [160, 320, 560] };

export function Avatar({ who, size = 48, className = "", priority = false }: { who: PersonId; size?: number; className?: string; priority?: boolean }) {
  const widths = WIDTHS[who] ?? [160, 320];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a fixed-size portrait with its own srcset, no optimizer needed
    <img
      className={`av ${className}`}
      src={`/brand/people/${who}-160.webp`}
      srcSet={widths.map((w) => `/brand/people/${who}-${w}.webp ${w}w`).join(", ")}
      sizes={priority ? `(max-width: 720px) ${Math.round(size / 2)}px, ${size}px` : `${size}px`}
      width={size}
      height={size}
      alt=""
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      style={{ background: PEOPLE[who].bg }}
    />
  );
}
