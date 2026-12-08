const initialsOf = (name: string, one: boolean) => {
  const words = name.replace(/[^\p{L}\p{N}\s'-]/gu, " ").trim().split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? "?") + (!one && words.length > 1 ? words[words.length - 1]![0] : "")).toUpperCase();
};

/**
 * A face, a person's or a member's: their photo (`src`) when there is one, else their initials on a grey disc, in
 * the scale's small type (one letter under 28px, the large type from 48px).
 * `labelled` when no name is written beside it: the face then says whose it is.
 */
export function Avatar({ name, size = 24, src, labelled = false, className = "" }: { name: string; size?: number; src?: string | null; labelled?: boolean; className?: string }) {
  const says = labelled ? { title: name } : {};
  return (
    <span className={`face ${className}`} data-big={size >= 48 ? "" : undefined} style={{ width: size, height: size }} {...says} {...(labelled && !src ? { role: "img", "aria-label": name } : {})}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={labelled ? name : ""} width={size} height={size} loading="lazy" decoding="async" />
      ) : (
        <span aria-hidden="true">{initialsOf(name, size < 28)}</span>
      )}
    </span>
  );
}
