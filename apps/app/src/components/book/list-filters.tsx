"use client";

import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";

export type FilterChoice = { facet: string; title: string; value: string; choices: { value: string; label: string; href: string }[] };

/** One box a filter. Picking a value is a change of address, built by the server: the rows are narrowed there. */
export function ListFilters({ filters, more }: { filters: FilterChoice[]; more: FilterChoice[] }) {
  const router = useRouter();
  const box = (f: FilterChoice) => (
    <label key={f.facet} className="lst-filter" data-on={f.value ? "" : undefined}>
      <span>{f.title}</span>
      <select
        value={f.value}
        aria-label={f.title}
        onChange={(e) => {
          const picked = f.choices.find((c) => c.value === e.target.value);
          if (picked) router.push(picked.href, { scroll: false });
        }}
      >
        {f.choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
      </select>
    </label>
  );
  const on = more.filter((f) => f.value).length;
  return (
    <>
      {filters.length > 0 && <div className="lst-filters">{filters.map(box)}</div>}
      {more.length > 0 && (
        <details className="lst-more">
          <summary>More filters{on > 0 && <b>{on}</b>}<ChevronDown aria-hidden="true" /></summary>
          <div>{more.map(box)}</div>
        </details>
      )}
    </>
  );
}
