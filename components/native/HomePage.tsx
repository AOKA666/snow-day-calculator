// The home page: the tool first, one compact line above it, then the approved
// sections in their approved order — what the number means (with the factor
// table), how it works, where the data comes from (the verdict bands as
// snow-gauge rows), when to check — then the questions, and one action that
// says the tool's own verb and lands back on the tool.
import "../../app/globals.css";
import { HeroTool, Section, Points, Closing, Faq, inline } from "@/components/Layout";
import { SkipLink, SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import SnowDayTool from "./SnowDayTool";
import { uiStringsFor, formatMessage } from "@/lib/ui-strings";
import { siteConfig } from "@/lib/site-config";
import entityMarks from "@/lib/entity-marks.json";
import type { PageContent, Route } from "@/lib/content";

type Strings = ReturnType<typeof uiStringsFor>;
type PageSection = PageContent["sections"][number];
type SectionTable = NonNullable<PageSection["table"]>;

const updated = siteConfig.routes.find((route) => route.path === "/")?.lastModified;
const MARKS = entityMarks as Record<string, string>;

function formatDate(at: string): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return at;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function FactorTableCard({ table, strings }: { table: SectionTable; strings: Strings }) {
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
                {row.cells.map((cell, cellIndex) => {
                  const icon =
                    cellIndex === 0 && row.recordKey ? MARKS[row.recordKey] : undefined;
                  return (
                    <td key={cellIndex}>
                      {cellIndex === 0 ? (
                        <span className="ss-table-entity">
                          {icon ? <img src={icon} alt="" width={22} height={22} /> : null}
                          <span>{cell}</span>
                        </span>
                      ) : (
                        cell
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.lastCheckedAt ? (
        <p className="ss-table-checked">
          {formatMessage(strings.tableChecked, { date: formatDate(table.lastCheckedAt) })}
        </p>
      ) : null}
    </div>
  );
}

function BandsAside({ table }: { table: SectionTable }) {
  return (
    <div className="ss-bands">
      <h3 className="ss-bands-title">{table.caption}</h3>
      {table.rows.map((row, index) => {
        const icon = row.recordKey ? MARKS[row.recordKey] : undefined;
        return (
          <div className="ss-band-row" key={index}>
            {icon ? <img src={icon} alt="" width={48} height={24} /> : null}
            <span className="ss-band-range">{row.cells[0]}</span>
            <p className="ss-band-mean">{row.cells[1]}</p>
          </div>
        );
      })}
    </div>
  );
}

function points(items: Array<{ title?: string; body?: string }>) {
  return items.map((item) => ({ title: item.title, text: item.body ?? "" }));
}

function renderSection(section: PageSection, strings: Strings) {
  if (section.id === "what-the-number-means") {
    return (
      <Section key={section.id} id={section.id} title={section.title}>
        {inline(section.body)}
        {section.items?.length ? <Points items={points(section.items)} /> : null}
        {section.table ? <FactorTableCard table={section.table} strings={strings} /> : null}
      </Section>
    );
  }
  if (section.id === "how-it-works") {
    return (
      <Section
        key={section.id}
        id={section.id}
        title={section.title}
        aside={section.steps?.length ? <Points items={points(section.steps)} ordered /> : undefined}
      >
        {inline(section.body)}
      </Section>
    );
  }
  if (section.id === "forecast-source") {
    return (
      <Section
        key={section.id}
        id={section.id}
        title={section.title}
        aside={section.table ? <BandsAside table={section.table} /> : undefined}
      >
        {inline(section.body)}
      </Section>
    );
  }
  if (section.id === "when-to-check") {
    return (
      <Section key={section.id} id={section.id} title={section.title}>
        {inline(section.body)}
        {section.steps?.length ? <Points items={points(section.steps)} ordered /> : null}
      </Section>
    );
  }
  // Generic sections render like the named ones: body first, then whatever
  // landing material the copy carries (points, ordered steps, a table).
  return (
    <Section key={section.id} id={section.id} title={section.title}>
      {section.id === "accuracy-honest" && updated ? (
        <p className="ss-table-checked">Last updated <time dateTime={updated}>{formatDate(updated)}</time></p>
      ) : null}
      {inline(section.body)}
      {section.items?.length ? <Points items={points(section.items)} /> : null}
      {section.steps?.length ? <Points items={points(section.steps)} ordered /> : null}
      {section.table ? <FactorTableCard table={section.table} strings={strings} /> : null}
    </Section>
  );
}

export default function HomePage({
  route,
  content,
}: {
  route: Route;
  content: PageContent;
}) {
  const strings = uiStringsFor(siteConfig.language);
  const withClosing = content as PageContent & { closing?: { title: string; body: string } };
  const faq = content.faq ?? [];
  return (
    <>
      <SkipLink config={siteConfig} />
      <SiteHeader config={siteConfig} />
      <main id="main">
        <HeroTool title={content.h1} intro={content.heroText}>
          <SnowDayTool strings={strings} />
        </HeroTool>
        {(content.sections ?? []).map((section) => renderSection(section, strings))}
        {faq.length ? (
          <Section id="faq" title={strings.faqTitle}>
            <Faq items={faq} />
          </Section>
        ) : null}
        <Closing
          id="closing"
          title={withClosing.closing?.title ?? strings.closingTitle}
          line={withClosing.closing?.body ?? strings.closingLine}
          action={
            <a href="#snow-day-tool">{strings.toolClosingAction}</a>
          }
        />
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
