"use client";

import { useEffect, useState } from "react";

// THE DOCS' "ON THIS PAGE": the sections of the page, the one being read marked as it scrolls by (the last section whose
// top has passed a third of the screen). Without script it is a plain list of links.
export function DocsToc({ items }: { items: readonly { id: string; label: string }[] }) {
  const [current, setCurrent] = useState(items[0]?.id);
  useEffect(() => {
    const sections = items.flatMap((i) => document.getElementById(i.id) ?? []);
    const read = () => {
      const line = innerHeight / 3;
      const passed = sections.filter((s) => s.getBoundingClientRect().top < line);
      setCurrent((passed.at(-1) ?? sections[0])?.id);
    };
    read();
    addEventListener("scroll", read, { passive: true });
    return () => removeEventListener("scroll", read);
  }, [items]);
  return (
    <nav aria-label="On this page">
      <p>On this page</p>
      <ul>
        {items.map((i) => (
          <li key={i.id}>
            <a href={`#${i.id}`} aria-current={current === i.id ? "location" : undefined}>{i.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
