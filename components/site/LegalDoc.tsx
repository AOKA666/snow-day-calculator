// The legal-document page: one compact line naming the page, then the
// approved sections as reading sections on the navy ground, then the footer.
// Privacy, terms and cookies are drawn the same way — nav, hero, prose, footer
// — so they share this document; contact is drawn differently and is its own
// page.
import { Section, Points, Faq } from "@/components/Layout";
import { SkipLink, SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig } from "@/lib/site-config";
import type { PageContent, Route } from "@/lib/content";

export default function LegalDoc({
  route,
  content,
}: {
  route: Route;
  content: PageContent;
}) {
  const strings = uiStringsFor(siteConfig.language);
  const faq = content.faq ?? [];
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
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
