// /cookies/ — what the site sets in a browser, drawn as the legal document it is.
import LegalDoc from "@/components/site/LegalDoc";
import type { PageContent, Route } from "@/lib/content";

export default function CookiesPage({
  route,
  content,
}: {
  route: Route;
  content: PageContent;
}) {
  return <LegalDoc route={route} content={content} />;
}
