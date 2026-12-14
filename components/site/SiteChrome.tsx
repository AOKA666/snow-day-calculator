// The site's chrome: the skip link, the header and the footer that every page
// renders, in this order. Server components: they read the site config and the
// page's language straight from the site's own modules.
import { Brand, Footer, Header } from "@/components/Layout";
import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route } from "@/lib/content";

const config = siteConfig;
const strings = uiStringsFor(config.language);

/** The first focusable thing on every page: it jumps past the header to the content. */
export function SkipLink() {
  return (
    <a className="ss-skip" href="#main">
      {strings.skip}
    </a>
  );
}

/** The site's header: the brand on the left, the nav links with aria-current, the menu drawer on a phone. */
export function SiteHeader({ route }: { route: Route }) {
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
          aria-current={route.path === item.href ? "page" : undefined}
        >
          {item.label}
        </a>
      ))}
      menuLabel={strings.menu}
    />
  );
}

/** The site's footer: one column per link group, then the site's small print. */
export function SiteFooter() {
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
