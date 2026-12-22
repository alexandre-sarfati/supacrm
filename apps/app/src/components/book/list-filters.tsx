"use client";

import { useRouter } from "next/navigation";

export type FilterChoice = { facet: string; title: string; value: string; choices: { value: string; label: string; href: string }[] };

/** One box a filter. Picking a value is a change of address, built by the server: the rows are narrowed there. */
export function ListFilters({ filters }: { filters: FilterChoice[] }) {
  const router = useRouter();
  return filters.map((f) => (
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
  ));
}
