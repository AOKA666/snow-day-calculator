// Keep the estimate and timing visible, with supporting detail in Common questions.
import "../../app/globals.css";
import { HeroTool, Section, Points, Closing, Faq } from "@/components/Layout";
import { SkipLink, SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import SnowDayTool from "./SnowDayTool";
import { bodyParagraphs, SectionAside } from "./ContentBits";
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
      <img
        className="ss-bands-scene"
        src="/images/winter-morning.png"
        alt="Flat drawing of a winter-storm morning: a slate-blue sky with light snowfall, a pale band of snow, a line of amber light on the horizon and one small snow-gauge post"
        width={1200}
        height={360}
        loading="lazy"
      />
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

const readingIds = new Set([
  "how-it-works", "forecast-source", "accuracy-honest", "why-flips",
  "can-and-cannot", "reading-overnight", "verdict-plain",
]);

function renderSection(section: PageSection, strings: Strings) {
  if (readingIds.has(section.id)) return null;
  return (
    <Section
      key={section.id}
      id={section.id}
      title={section.title}
      aside={section.aside ? <SectionAside aside={section.aside} /> : undefined}
    >
      {bodyParagraphs(section.body)}
      {section.items?.length ? <Points items={points(section.items)} /> : null}
      {section.steps?.length ? <Points items={points(section.steps)} ordered /> : null}
      {section.table ? <FactorTableCard table={section.table} strings={strings} /> : null}
      {section.id === "what-the-number-means" ? <a href="#faq">{strings.faqTitle}</a> : null}
    </Section>
  );
}

function ReadingDetail({ section, strings }: { section: PageSection; strings: Strings }) {
  return (
    <details id={section.id} className="ss-faq-item">
      <summary>{section.title}</summary>
      <div className="ss-faq-answer">
        {section.id === "accuracy-honest" && updated ? (
          <p className="ss-table-checked">Last updated <time dateTime={updated}>{formatDate(updated)}</time></p>
        ) : null}
        {bodyParagraphs(section.body)}
        {section.steps?.length ? <Points items={points(section.steps)} ordered /> : null}
        {section.table ? (
          section.id === "forecast-source" ? <BandsAside table={section.table} /> :
            <FactorTableCard table={section.table} strings={strings} />
        ) : null}
      </div>
    </details>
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
  const reading = content.sections.filter(section => readingIds.has(section.id));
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
        {faq.length || reading.length ? (
          <Section id="faq" title={strings.faqTitle}>
            {reading.length ? (
              <div className="ss-faq">
                {reading.map(section => <ReadingDetail key={section.id} section={section} strings={strings} />)}
              </div>
            ) : null}
            <Faq items={faq} />
          </Section>
        ) : null}
        <Closing
          id="closing"
          title={withClosing.closing?.title ?? strings.closingTitle}
          line={withClosing.closing?.body ?? strings.closingLine}
          action={
            <a href="#snow-day-tool">{strings.primaryNotReady}</a>
          }
        />
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
