// /states/ — the snow-days-by-state guide: the approved copy as reading
// sections on the navy ground, drawn in the /cookies/ family, then the page's
// one closing action back to the calculator on the homepage.
import { Section, Points, Faq, Closing } from "@/components/Layout";
import { SkipLink, SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig } from "@/lib/site-config";
import type { PageContent, Route } from "@/lib/content";

export default function StatesPage({
  route,
  content,
}: {
  route: Route;
  content: PageContent;
}) {
  const strings = uiStringsFor(siteConfig.language);
  const faq = content.faq ?? [];
  const cta = content.ctas?.[0];
  return (
    <>
      <SkipLink config={siteConfig} />
      <SiteHeader config={siteConfig} currentPath={route.path} />
      <main id="main">
        <Section id="doc-title" title={content.h1} level={1} lead={content.heroText} />
        {(content.sections ?? []).map((section) => (
          <Section key={section.id} id={section.id} title={section.title}>
            {section.body}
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
          <Section id="faq" title={strings.faqTitle}>
            <Faq items={faq} />
          </Section>
        ) : null}
        <Closing
          id="check-tonight"
          title={strings.toolClosingTitle}
          line={strings.toolClosingLine}
          action={
            <a href={cta?.href ?? "/"}>{cta?.label ?? strings.toolClosingAction}</a>
          }
        />
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
