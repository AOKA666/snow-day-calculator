"use client";

// The site's chrome: the skip link, the header and the footer that every page
// renders, in this order. One client island: the header reads the current path
// itself (usePathname), so aria-current never depends on the page passing it.
// Pages hand the site's config in as a prop — a client component never
// imports lib/site-config.
import { usePathname } from "next/navigation";
import { Brand, Footer, Header } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";

/** Paths compare without their trailing slash, so "/privacy" marks "/privacy/". */
function samePath(a: string, b: string): boolean {
  const norm = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);
  return norm(a) === norm(b);
}

/** The first focusable thing on every page: it jumps past the header to the content. */
export function SkipLink({ config }: { config: SiteConfig }) {
  return <a className="ss-skip" href="#main">{uiStringsFor(config.language).skip}</a>;
}

/** The site's header: the brand on the left, the nav links with aria-current, the menu drawer on a phone. */
export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const pathname = usePathname() ?? "/";
  const here = currentPath ?? pathname;
  const strings = uiStringsFor(config.language);
  return (
    <Header
      brand={
        <Brand
          name={config.brandName}
          logo={
            config.brandLogo ? (
              <img src={config.brandLogo} alt="" width={28} height={28} />
            ) : undefined
          }
        />
      }
      links={config.nav.map((item) => (
        <a
          key={item.href}
          href={item.href}
          aria-current={samePath(here, item.href) ? "page" : undefined}
        >
          {item.label}
        </a>
      ))}
      menuLabel={strings.menu}
    />
  );
}

/** The site's footer: one column per link group, then the site's small print. */
export function SiteFooter({ config }: { config: SiteConfig }) {
  return (
    <Footer smallprint={config.footerNote}>
      {(config.footerGroups ?? []).map((group) => (
        <div key={group.title} className="ss-footer-group">
          <h2>{group.title}</h2>
          <ul>
            {group.links.map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Footer>
  );
}
