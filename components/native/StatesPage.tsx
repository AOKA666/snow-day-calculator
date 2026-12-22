// /states/ — the snow-days-by-state guide: the approved copy as reading
// sections on the navy ground, drawn in the /cookies/ family, then the page's
// one closing action back to the calculator on the homepage.
import { Section, Points, Faq, Closing } from "@/components/Layout";
import { SkipLink, SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig } from "@/lib/site-config";
import type { PageContent, Route } from "@/lib/content";
import { bodyParagraphs, SectionAside } from "./ContentBits";

// The page's strategy commits to showing when its facts were last checked;
// the date lives on the route in lib/site-config.json (kept with the content).
function formatDate(at: string): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return at;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

// A section's data table, drawn in code from the approved copy (post-launch: every
// screen of the guide needs something the eye can land on).
function GuideTable({ table }: { table: NonNullable<PageContent["sections"][number]["table"]> }) {
  return (
    <div className="ss-table-card">
      <div className="ss-scroll">
        <table>
          <caption>{table.caption}</caption>
          <thead>
            <tr>
              {table.columns.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, index) => (
              <tr key={index}>
                {row.cells.map((cell, cellIndex) => (
                  <td key={cellIndex}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function StatesPage({
  route,
  content,
}: {
  route: Route;
  content: PageContent;
}) {
  const strings = uiStringsFor(siteConfig.language);
  const closing = content.sections?.find(section => section.id === "use-the-calculator");
  const faq = content.faq ?? [];
  const cta = content.ctas?.[0];
  return (
    <>
      <SkipLink config={siteConfig} />
      <SiteHeader config={siteConfig} currentPath={route.path} />
      <main id="main">
        <Section id="doc-title" title={content.h1} level={1} lead={content.heroText}>
          {route.lastModified ? (
            <p className="ss-table-checked">
              Last updated{" "}
              <time dateTime={route.lastModified}>{formatDate(route.lastModified)}</time>
            </p>
          ) : null}
        </Section>
        {(content.sections ?? []).filter(section => section !== closing).map((section) => (
          <Section
            key={section.id}
            id={section.id}
            title={section.title}
            aside={section.aside ? <SectionAside aside={section.aside} /> : undefined}
          >
            {bodyParagraphs(section.body)}
            {section.table ? <GuideTable table={section.table} /> : null}
            {section.items?.length ? (
              <Points
                items={section.items.map((item) => ({
                  title: item.title,
                  text: item.body ?? "",
                }))}
              />
            ) : null}
          </Section>
        ))}
        {faq.length ? (
          <Section id="faq" title="Questions about snow days by state">
            <Faq items={faq} />
          </Section>
        ) : null}
        {closing ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={closing.body}
            action={
              <a href={cta?.href ?? "/"}>{cta?.label ?? strings.toolClosingAction}</a>
            }
          />
        ) : null}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
