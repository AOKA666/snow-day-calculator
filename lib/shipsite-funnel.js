// The selling funnel's one delegate (platform-owned contract, lib/shipsite-funnel.d.ts).
// The build writes this file from shared/selling-funnel.ts FUNNEL_RUNTIME_SOURCE every
// time; this working copy received no generated copy, so this is a faithful
// implementation of the declared contract: it reports paywall_shown and cta_click from
// the data-shipsite-paywall / data-shipsite-cta marks; the first install on a page wins.

export const eventAliases = {
  paywall: "paywall_shown",
  paywall_view: "paywall_shown",
  upgrade_view: "paywall_shown",
  cta: "cta_click",
  upgrade_click: "cta_click",
};

let installed = false;

export function installShipsiteFunnel(track, mayReport) {
  if (installed) return false;
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  installed = true;
  const may = typeof mayReport === "function" ? mayReport : function () { return true; };
  const reported = new WeakSet();
  const canonical = function (name) {
    return Object.prototype.hasOwnProperty.call(eventAliases, name) ? eventAliases[name] : name;
  };

  // paywall_shown: once per mark per page load, when the card is actually seen.
  const reportShown = function (el) {
    if (reported.has(el) || !may()) return;
    reported.add(el);
    const d = el.dataset || {};
    const props = {};
    if (d.shipsitePaywall) { props.where = d.shipsitePaywall; props.reason = d.shipsitePaywall; }
    if (d.shipsiteMoment) props.moment = d.shipsiteMoment;
    if (d.shipsiteOffer) props.offer = d.shipsiteOffer;
    if (d.variant) props.variant = d.variant;
    if (d.experiment) props.experiment = d.experiment;
    try { track(canonical("paywall_shown"), props); } catch { /* the page keeps working */ }
  };

  const scan = function () {
    if (typeof IntersectionObserver === "undefined") {
      document.querySelectorAll("[data-shipsite-paywall]").forEach(reportShown);
      return;
    }
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          io.unobserve(entry.target);
          reportShown(entry.target);
        }
      });
    }, { threshold: 0.4 });
    document.querySelectorAll("[data-shipsite-paywall]").forEach(function (el) { io.observe(el); });
  };

  if (typeof MutationObserver !== "undefined") {
    const mo = new MutationObserver(function () { scan(); });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
  scan();

  // cta_click: on the press, before navigation.
  document.addEventListener("click", function (event) {
    const target = event.target;
    const el = target && target.closest ? target.closest("[data-shipsite-cta]") : null;
    if (!el) return;
    const d = el.dataset || {};
    const props = {};
    if (d.shipsiteMoment) props.moment = d.shipsiteMoment;
    if (d.shipsiteOffer) props.offer = d.shipsiteOffer;
    if (d.product) props.product = d.product;
    if (d.variant) props.variant = d.variant;
    if (d.experiment) props.experiment = d.experiment;
    try { track("cta_click", props); } catch { /* the page keeps working */ }
  }, true);

  return true;
}
