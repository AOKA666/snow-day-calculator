// /privacy/ — the privacy policy, drawn as the legal document it is.
import LegalDoc from "@/components/site/LegalDoc";
import type { PageContent, Route } from "@/lib/content";

export default function PrivacyPage({
  route,
  content,
}: {
  route: Route;
  content: PageContent;
}) {
  return <LegalDoc route={route} content={content} />;
}
