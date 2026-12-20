// /contact/ — the page's address is the form itself, where the eye lands,
// with what to send below it at the page's reading measure (a narrow
// beside-form column read at ~27 characters a line, so the approved sections
// follow the form in the full flow instead).
import { Section, Points, inline } from "@/components/Layout";
import { SkipLink, SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ContactForm from "./ContactForm";
import { uiStringsFor } from "@/lib/ui-strings";
import { siteConfig } from "@/lib/site-config";
import type { PageContent, Route } from "@/lib/content";

export default function ContactPage({
  route,
  content,
}: {
  route: Route;
  content: PageContent;
}) {
  const strings = uiStringsFor(siteConfig.language);
  const sections = content.sections ?? [];
  return (
    <>
      <SkipLink config={siteConfig} />
      <SiteHeader config={siteConfig} />
      <main id="main">
        <Section id="contact-title" title={content.h1} level={1} lead={content.heroText} />
        <Section id="write-to-us" title={strings.formLabel}>
          <ContactForm strings={strings} path={route.path} />
        </Section>
        {sections.map((section) => (
          <Section key={section.id} id={section.id} title={section.title}>
            {inline(section.body)}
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
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
