// Shared content helpers for the reading pages: a section body that splits on
// blank lines into real paragraphs (its markdown links live), and a section's
// key-numbers aside drawn in the kit's bands card beside the prose.
import type { ReactNode } from "react";
import { inline } from "@/components/Layout";
import type { PageSection } from "@/lib/content";

export type SectionAside = NonNullable<PageSection["aside"]>;

/** A body string as one paragraph per blank-line block — the kit's paragraph() for bodies that carry links. */
export function bodyParagraphs(body: string): ReactNode {
  return body
    .split(/\n{2,}/)
    .filter((text) => text.trim())
    .map((text, index) => <p key={index}>{inline(text)}</p>);
}

/** The `aside` field's key facts, in the bands card the homepage already uses. */
export function SectionAside({ aside }: { aside: SectionAside }) {
  return (
    <div className="ss-bands ss-facts">
      <h3 className="ss-bands-title">{aside.title}</h3>
      {aside.rows.map((row, index) => (
        <div className="ss-band-row" key={index}>
          <span className="ss-band-range">{row.label}</span>
          <p className="ss-band-mean">{inline(row.text)}</p>
        </div>
      ))}
    </div>
  );
}
