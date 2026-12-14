// /contact/ — the page's address is the form itself, where the eye lands, with
// what to send beside it. The first two approved sections sit next to the form;
// the rest follow below, each answered once.
import { Section, inline } from "@/components/Layout";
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
  const besideForm = sections.slice(0, 2);
  const afterForm = sections.slice(2);
  return (
    <>
      <SkipLink config={siteConfig} />
      <SiteHeader config={siteConfig} />
      <main id="main">
        <Section id="contact-title" title={content.h1} level={1} lead={content.heroText} />
        <Section
          id="write-to-us"
          title={strings.formLabel}
          aside={
            <div>
              {besideForm.map((section) => (
                <div key={section.id} id={section.id}>
                  <h3>{section.title}</h3>
                  <p>{inline(section.body)}</p>
                </div>
              ))}
            </div>
          }
        >
          <ContactForm strings={strings} path={route.path} />
        </Section>
        {afterForm.map((section) => (
          <Section key={section.id} id={section.id} title={section.title}>
            {inline(section.body)}
          </Section>
        ))}
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
