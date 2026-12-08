import { CastHalo } from "@/components/pages/channel-halo";
import type { CastPerson } from "@/lib/channel-cast";
import { PRODUCT_NAME } from "@/lib/site";

// A COMPARE PAGE'S PICTURE: the other CRM as what it is to you, then supacrm as the ring that fills itself, a person of
// the cast on it and your AI beside her, reading her. A classic CRM (`form`) is a grey grid of fields waiting to be
// typed. A named CRM (`app`) is drawn fairly, as an app with its rows filled in, a table of records you open: what
// differs is that you open it, not that it is empty.
const FIELDS = ["Name", "Company", "Email", "Phone", "Last call", "Last email"] as const;
const ROWS = [
  ["Inès Moreau", "Kettle", "Demo"],
  ["Tomás Rivera", "Norte Labs", "Proposal"],
  ["Jon Baptiste", "Fieldnote", "Won"],
  ["Rosa Blum", "Atelier Nord", "Lead"],
] as const;

export function VsPicture({ other, person, kind = "form" }: { other: string; person: CastPerson; kind?: "form" | "app" }) {
  const them = kind === "form" ? "a grid of empty fields to type in" : "an app of records in rows, opened to read";
  return (
    <figure className="m-0 vsp" role="img" aria-label={`${other}: ${them}. ${PRODUCT_NAME}: ${person.name} in a ring her channels fill by themselves, and your AI beside her, reading her.`}>
      <div className="vsp-old" aria-hidden="true">
        <p className="vsp-head">{other}</p>
        {kind === "form" ? (
          <div className="vsp-grid">
            {FIELDS.map((f, i) => (
              <span key={f} className="vsp-field" data-caret={i === 0 ? "" : undefined}>
                <i>{f}</i>
                <b />
              </span>
            ))}
            <span className="vsp-field vsp-wide"><i>Notes</i><b /></span>
          </div>
        ) : (
          <div className="vsp-table">
            <span className="vsp-tr vsp-th"><i>Name</i><i>Company</i><i>Stage</i></span>
            {ROWS.map(([name, org, stage]) => (
              <span key={name} className="vsp-tr">
                <i><u>{name.split(" ").map((w) => w[0]).join("")}</u>{name}</i>
                <i>{org}</i>
                <i><s>{stage}</s></i>
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="vsp-new" aria-hidden="true">
        <p className="vsp-head" data-us="">{PRODUCT_NAME}</p>
        <CastHalo person={person} />
      </div>
    </figure>
  );
}
