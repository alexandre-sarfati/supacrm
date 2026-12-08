const initialsOf = (name: string) => {
  const words = name.replace(/[^\p{L}\p{N}\s'-]/gu, " ").trim().split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? "?") + (words.length > 1 ? words[words.length - 1]![0] : "")).toUpperCase();
};

/**
 * A face, a person's or a member's: their photo (`src`) when there is one, else their initials on a grey disc.
 * `labelled` when no name is written beside it: the face then says whose it is.
 */
export function Avatar({ name, size = 24, src, labelled = false, className = "" }: { name: string; size?: number; src?: string | null; labelled?: boolean; className?: string }) {
  const says = labelled ? { title: name } : {};
  return (
    <span className={`face ${className}`} style={{ width: size, height: size }} {...says} {...(labelled && !src ? { role: "img", "aria-label": name } : {})}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={labelled ? name : ""} width={size} height={size} loading="lazy" decoding="async" />
      ) : (
        <span aria-hidden="true" style={{ fontSize: Math.max(9, Math.round(size * 0.38)) }}>
          {initialsOf(name)}
        </span>
      )}
    </span>
  );
}
