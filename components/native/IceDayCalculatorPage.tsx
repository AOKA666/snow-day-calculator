// /ice-day-calculator/ — the tool_variant page for ice and freezing rain:
// the same homepage calculator on the first screen (no new tool), the approved
// copy as reading sections around it, and the page's own closing action back
// to the calculator. In the /states/ family: same header, footer and kit.
import { HeroTool, Section, Points, Faq, Closing } from "@/components/Layout";
import { SkipLink, SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import SnowDayTool from "./SnowDayTool";
import { bodyParagraphs, SectionAside } from "./ContentBits";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig } from "@/lib/site-config";
import type { PageContent, Route } from "@/lib/content";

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

export default function IceDayCalculatorPage({
  route,
  content,
}: {
  route: Route;
  content: PageContent;
}) {
  const strings = uiStringsFor(siteConfig.language);
  const closing = content.sections?.find(
    (section) => section.id === "check-your-zip",
  );
  const points = (list: Array<{ title?: string; body?: string }>) =>
    list.map((item) => ({ title: item.title, text: item.body ?? "" }));
  const faq = content.faq ?? [];
  const cta = content.ctas?.[0];
  return (
    <>
      <SkipLink config={siteConfig} />
      <SiteHeader config={siteConfig} currentPath={route.path} />
      <main id="main">
        <HeroTool id="calculator" title={content.h1} intro={content.heroText}>
          <SnowDayTool strings={strings} />
        </HeroTool>
        {(content.sections ?? [])
          .filter((section) => section !== closing)
          .map((section, index) => (
            <Section
              key={section.id}
              id={section.id}
              title={section.title}
              aside={section.aside ? <SectionAside aside={section.aside} /> : undefined}
            >
              {route.lastModified && index === 0 ? (
                <p className="ss-table-checked">
                  Last updated{" "}
                  <time dateTime={route.lastModified}>
                    {formatDate(route.lastModified)}
                  </time>
                </p>
              ) : null}
              {bodyParagraphs(section.body)}
              {section.items?.length ? (
                <Points items={points(section.items)} />
              ) : null}
            </Section>
          ))}
        {faq.length ? (
          <Section id="faq" title={strings.faqTitle}>
            <Faq items={faq} />
          </Section>
        ) : null}
        {closing ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={closing.body}
            action={
              <a href={cta?.href ?? "#calculator"}>{cta?.label}</a>
            }
          />
        ) : null}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
