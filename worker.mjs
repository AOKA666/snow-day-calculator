// CSP script-src (CSP_SCRIPT_SRC wrangler var):
//   unset / anything else -> no script-src of either kind (the default). The
//                            enforced header still carries base-uri,
//                            object-src, frame-src, frame-ancestors and
//                            form-action on every response.
//   "enforce"             -> script-src joins the enforced header, by an
//                            explicit per-site decision.
// The default used to be Content-Security-Policy-Report-Only with no report
// endpoint: it enforced nothing, reported nowhere, and every browser logged a
// console error about it on every page, which the QA tester reported as the
// site's defect (Mashup Creator run_0a7bd2d5-2e9-infra-qa, 2026-11-14).
// Enforcing by default is not safe yet: the sites' ad and analytics tags load
// scripts the allowlist cannot foresee, and a blocked script is a broken tool
// or lost revenue that nothing on the page reports.
// The enforce allowlist comes from dist/__shipsite/csp.json (written by the
// postbuild generate-csp-manifest.mjs): per-route sha256 hashes for inline
// scripts plus the sanctioned external script hosts, with 'wasm-unsafe-eval'
// and blob: for the in-browser tools (WebAssembly decoders, blob-URL workers
// and audio worklets). A missing manifest or an unmapped route fails open: no
// script-src is sent for that response, with a console note so the gap is
// observable.
const cspManifestCache = new WeakMap();

// The site's analytics report through its own Content-Security-Policy. A
// feature that reaches another host (sign-in, payments, a model download)
// adds that host to the header's connect-src or script-src; the measurement
// hosts stay beside it, whatever else the header names. Pitch Changer
// (2026-12-10): the build that turned sign-in on wrote `connect-src 'self'`
// plus Google's sign-in hosts, and every GA4 and Plausible hit was refused
// while the page still carried both tags. withMeasurementHosts runs on the
// final header, so the header can grow anywhere above it. A directive the
// header leaves out allows everything already; with default-src only, the
// directive is spelled out from it. Must stay a superset of what
// shared/measurement-csp.ts reads on the live page.
const MEASUREMENT_SCRIPT_HOSTS = [
  "https://www.googletagmanager.com", "https://*.googletagmanager.com",
  "https://www.google-analytics.com", "https://*.google-analytics.com",
  "https://www.clarity.ms", "https://*.clarity.ms",
  "https://static.cloudflareinsights.com",
  "https://plausible.io",
];
const MEASUREMENT_CONNECT_HOSTS = [
  ...MEASUREMENT_SCRIPT_HOSTS,
  "https://*.analytics.google.com", "https://www.google.com",
  "https://cloudflareinsights.com",
];

/** `policy` with the measurement hosts (plus `extraHosts`: the site's own Plausible and ad hosts from csp.json) in its connect-src and script-src. */
export function withMeasurementHosts(policy, extraHosts = []) {
  const parts = String(policy ?? "").split(";").map((part) => part.trim()).filter(Boolean);
  const named = (name) => parts.findIndex((part) => part.split(/\s+/)[0].toLowerCase() === name);
  const fallback = named("default-src");
  for (const [directive, hosts] of [["connect-src", MEASUREMENT_CONNECT_HOSTS], ["script-src", MEASUREMENT_SCRIPT_HOSTS]]) {
    let at = named(directive);
    if (at < 0) {
      if (fallback < 0) continue;
      parts.push(`${directive} ${parts[fallback].split(/\s+/).slice(1).join(" ")}`.trim());
      at = parts.length - 1;
    }
    const [name, ...sources] = parts[at].split(/\s+/);
    const kept = sources.filter((source) => source.toLowerCase() !== "'none'");
    const have = new Set(kept.map((source) => source.toLowerCase()));
    const added = [...hosts, ...extraHosts.filter((host) => /^https:\/\/[a-z0-9*.-]+$/i.test(String(host)))].filter((host) => !have.has(host.toLowerCase()) && have.add(host.toLowerCase()));
    if (!added.length && kept.length === sources.length) continue;
    parts[at] = [name, ...(kept.length || added.length ? [...kept, ...added] : ["'none'"])].join(" ");
  }
  return parts.join("; ");
}

function loadCspManifest(env, requestUrl) {
  let cached = cspManifestCache.get(env.ASSETS);
  if (!cached) {
    cached = env.ASSETS.fetch(new URL("/__shipsite/csp.json", requestUrl))
      .then(async (response) => {
        if (!response.ok) throw new Error(`status_${response.status}`);
        const manifest = await response.json();
        if (!manifest || typeof manifest !== "object" || typeof manifest.routes !== "object" || manifest.routes === null) {
          throw new Error("malformed_manifest");
        }
        return manifest;
      })
      .catch((error) => {
        console.warn(`csp-manifest-unavailable: withholding script-src (fail-open): ${error?.message ?? error}`);
        return null;
      });
    cspManifestCache.set(env.ASSETS, cached);
  }
  return cached;
}

// Request pathname -> manifest route key. Must stay behavior-identical to
// routeKeyForDistPath in scripts/generate-csp-manifest.mjs.
export function cspRouteKey(pathname) {
  let path = pathname;
  if (path.endsWith("/index.html")) path = path.slice(0, -"/index.html".length);
  else if (path.endsWith(".html")) path = path.slice(0, -".html".length);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "" ? "/" : path;
}

// huggingface.co answers a model download whose Referer is a *.workers.dev
// page with a 404 and no CORS header, while the same request with no Referer,
// or with a custom-domain or pages.dev Referer, gets its CDN redirect and
// Access-Control-Allow-Origin (measured 2026-11-17). Under
// strict-origin-when-cross-origin every preview's on-device model failed to
// load and the tool fell back silently (Mashup Creator HTDemucs). A page on
// workers.dev (previews, dev Workers, a site with no domain yet) therefore
// sends no Referer off its own origin; a site on its own domain keeps the
// default policy, so ad networks, partners' referral reports and API keys
// restricted by referrer still see where the visitor came from. Must stay
// behavior-identical to referrerPolicyFor in worker.backend.mjs.
export function referrerPolicyFor(requestUrl) {
  let host = "";
  try { host = new URL(requestUrl).hostname.toLowerCase(); } catch { /* unparsable: strictest */ return "same-origin"; }
  return host === "workers.dev" || host.endsWith(".workers.dev") ? "same-origin" : "strict-origin-when-cross-origin";
}

// Search hygiene the asset layer leaves out (claude-seo audit of Beat Maker,
// 2026-11-18). Must stay behavior-identical to the same functions in
// worker.backend.mjs.
// - A visitor or crawler on plain http is sent to https once, permanently.
//   HSTS only works after a first https visit, and http answered 200, so
//   every page also existed at a second, insecure URL. Local hosts
//   (wrangler dev, the local stack) keep http.
export function httpsRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || /^[\d.]+$/.test(host) || host.startsWith("[")) return null;
  url.protocol = "https:";
  return url.toString();
}

// - A page or crawler request is moved with 301. Any other method (a
//   webhook or form POST sent to http) gets 308, because a 301 lets the
//   client resend it as a GET without its body.
export function httpsRedirectStatus(method) {
  return method === "GET" || method === "HEAD" ? 301 : 308;
}

// - The asset layer's trailing-slash redirect (/pricing -> /pricing/) is a
//   307, which says "temporary"; the slash URL is the canonical one for
//   good, so the redirect says so (308 keeps the method like 307 does).
export function permanentRedirectStatus(status) {
  return status === 307 ? 308 : status;
}

// - Next's hashed build output (/_next/static/), and the platform files
//   emit-static-assets.mjs names by their hash (/__shipsite/static/), never
//   change under their name, yet they were served max-age=0, so every page
//   view re-checked every script and stylesheet. Hashed files are cached for
//   a year, on a 304 too, since a revalidation answer replaces the cached
//   headers.
export function cacheControlFor(pathname, status) {
  return (status === 200 || status === 304) && (pathname.startsWith("/_next/static/") || pathname.startsWith("/__shipsite/static/")) ? "public, max-age=31536000, immutable" : null;
}

// Production only: a visitor who lands on the www twin of the canonical host
// (or the apex twin of a www canonical) is moved once, permanently, to the
// canonical URL instead of serving the site at two hostnames. Only static
// public page paths qualify (clean path segments plus robots.txt and
// sitemap.xml): hashed asset paths, API routes, anything auth- or
// payment-shaped, any request carrying an OAuth/payment round-trip parameter
// (code, token, state, session_id), any non-GET/HEAD method, any preview
// environment and any uncertain canonical (no scheme, http, a port, a bare
// hostname, a workers.dev/pages.dev host) are left alone. Runs after the
// site's own /api/ routes, so a custom route always answers before a host
// rule can move anything.
export function publicHostRedirect(request, env) {
  if (env.SHIPSITE_ENVIRONMENT !== "production" || !["GET", "HEAD"].includes(request.method)) return null;
  const url = new URL(request.url);
  let site;
  try { site = new URL(env.NEXT_PUBLIC_SITE_URL); } catch { return null; }
  if (site.protocol !== "https:" || site.port || site.pathname !== "/" || url.port || url.protocol !== "https:" ||
      !site.hostname.includes(".") || /(?:^|\.)(?:workers\.dev|pages\.dev|localhost)$/.test(site.hostname)) return null;
  const twin = site.hostname.startsWith("www.") ? site.hostname.slice(4) : "www." + site.hostname;
  if (url.hostname !== twin || !/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$|^\/(?:robots\.txt|sitemap\.xml)$/i.test(url.pathname) ||
      /\/(?:api|auth|oauth|callback|login|logout|sign-?in|sign-?up|account|billing|checkout|pay|payment|webhook|admin)(?:\/|$)/i.test(url.pathname) ||
      /(?:^|[?&])(?:code|token|state|session_id)=/i.test(url.search)) return null;
  url.hostname = site.hostname;
  return url.href;
}

// Production only, GET, no query: a public hashed stylesheet
// (/_next/static/css or the platform's __shipsite/static, with the build's
// hash in the name) that answers 404 — a deploy where the browser still holds
// the previous HTML — is served from the edge cache copy of that exact URL
// when one exists, so an open tab keeps its styles instead of arriving
// unstyled. A successful response is cached for that purpose on the way out
// (never a private/no-store one, never one carrying Set-Cookie). Cache
// availability never blocks asset delivery: every failure path returns the
// original response untouched. The caller awaits this before applying the
// response headers, so a restored copy goes out with the same security
// headers as a live one.
async function retainedStyle(request, response, env, ctx) {
  const url = new URL(request.url);
  if (env.SHIPSITE_ENVIRONMENT !== "production" || request.method !== "GET" || url.search ||
      request.headers.has("Authorization") || request.headers.has("Range") ||
      !/^\/(?:_next\/static\/(?:chunks|css)|__shipsite\/static)\/(?:recipe\.)?[a-z0-9_-]{8,}\.css$/i.test(url.pathname)) return response;
  try {
    const cache = globalThis.caches?.default;
    if (!cache) return response;
    if (response.status === 404) {
      const old = await cache.match(url.href);
      if (old?.status === 200 && old.headers.get("X-Shipsite-Style") === "1" && /^text\/css\b/i.test(old.headers.get("Content-Type"))) return old;
    }
    if (ctx?.waitUntil && response.status === 200 && /^text\/css\b/i.test(response.headers.get("Content-Type")) &&
        !response.headers.has("Set-Cookie") && !/private|no-store/i.test(response.headers.get("Cache-Control"))) {
      const copy = new Response(response.clone().body, { headers: {
        "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=2592000, immutable", "X-Shipsite-Style": "1",
      } });
      ctx.waitUntil(cache.put(url.href, copy).catch(() => {}));
    }
  } catch { /* Cache availability never blocks asset delivery. */ }
  return response;
}

// ── The site's own backend: the measurement kit's event sink and the contact
// form's storage, both kept in the site's own D1 database (binding DB in
// wrangler.toml, migrated by migrations/). This site sells nothing, so no
// payment endpoint exists here and the event sink refuses the payment
// platform's reserved names. GET on an /api/ path is a visitor opening a
// backend address in a browser: it answers with a redirect to a page, never
// raw JSON or an error body — the one exception is the snow day tool's
// forecast relay below, whose addresses are endpoints by design. Rate
// limiting keeps a per-visitor window in
// isolate memory only; nothing identifying is persisted for aggregate events.
const RESERVED_EVENT_NAMES = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);
const rateBuckets = new Map();

function apiHeaders(extra) {
  return {
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
    ...extra,
  };
}

function apiJson(status, body, extra) {
  return new Response(JSON.stringify(body ?? { ok: true }), { status, headers: apiHeaders({ "Content-Type": "application/json; charset=utf-8", ...extra }) });
}

// Marks every forecast-relay answer (404s included) so the client can tell a
// relay that exists and speaks for the upstream (a 404 means "not found") from
// a static export where the /api route is simply not served — there the client
// reads the public services directly.
const RELAY_MARK = { "x-shipsite-relay": "forecast" };

function rateLimited(visitorKey, now = Date.now(), windowMs = 60000, max = 240) {
  const cutoff = now - windowMs;
  const times = rateBuckets.get(visitorKey) ?? [];
  while (times.length && times[0] < cutoff) times.shift();
  const full = times.length >= max;
  if (!full) times.push(now);
  rateBuckets.set(visitorKey, times);
  if (rateBuckets.size > 5000) for (const [key, value] of rateBuckets) if (!value.length || value[value.length - 1] < cutoff) rateBuckets.delete(key);
  return full;
}

function visitorKeyOf(request) {
  return request.headers.get("x-shipsite-qa-visit") || request.headers.get("cf-connecting-ip") || "anon";
}

function hexId(prefix) {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return prefix + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ── Forecast relay: the snow day tool reads the National Weather Service's
// public forecast, located by ZIP. Some visitors' browsers (QA's real-use
// browser among them) cannot reach third-party origins at run time, so the
// client asks this site's own /api/weather addresses and this worker forwards
// each one to its one upstream host. The allow-list below admits only those
// forecast paths — it is never an open proxy — and answers carry no-store
// except a two-minute public cache on success. Upstream failures surface as
// 502 so the client can show its retry message, and an upstream 404 stays a
// 404 so the client can say the ZIP was not found.
const FORECAST_ROUTES = [
  { pattern: /^\/api\/weather\/zip\/(\d{5})$/, upstream: (m) => `https://api.zippopotam.us/us/${m[1]}` },
  { pattern: /^\/api\/weather\/nws\/points\/(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)$/, upstream: (m) => `https://api.weather.gov/points/${m[1]},${m[2]}` },
  { pattern: /^\/api\/weather\/nws\/gridpoints\/([A-Za-z]{3,4})\/(\d{1,4}),(\d{1,4})$/, upstream: (m) => `https://api.weather.gov/gridpoints/${m[1].toUpperCase()}/${m[2]},${m[3]}` },
];

async function relayForecast(request, url) {
  const path = url.pathname.replace(/\/+$/, "");
  if (request.method !== "GET") return apiJson(405, { ok: false, error: "method_not_allowed" }, RELAY_MARK);
  const route = FORECAST_ROUTES.find((candidate) => candidate.pattern.test(path));
  if (!route) return apiJson(404, { ok: false, error: "unknown_endpoint" }, RELAY_MARK);
  if (rateLimited(visitorKeyOf(request), Date.now(), 60000, 60)) return apiJson(429, { ok: false, error: "rate_limited" }, RELAY_MARK);
  try {
    // api.weather.gov asks callers to identify themselves; this describes the
    // site without carrying a visitor's data.
    const upstream = await fetch(route.upstream(path.match(route.pattern)), {
      headers: { Accept: "application/geo+json, application/json;q=0.9", "User-Agent": "(snow-day-calculator; contact via the site's contact form)" },
      signal: AbortSignal.timeout(12000),
    });
    if (upstream.status >= 500) return apiJson(502, { ok: false, error: "upstream_unavailable" }, RELAY_MARK);
    const body = upstream.status === 204 ? null : await upstream.text();
    const headers = apiHeaders({
      "Content-Type": upstream.headers.get("Content-Type") ?? "application/json; charset=utf-8",
      ...(upstream.ok ? { "Cache-Control": "public, max-age=120" } : {}),
    });
    return new Response(body, { status: upstream.status, headers: { ...headers, ...RELAY_MARK } });
  } catch (error) {
    console.warn(`forecast-relay-error:${url.pathname}:${error?.message ?? error}`);
    return apiJson(502, { ok: false, error: "upstream_unavailable" }, RELAY_MARK);
  }
}

async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/api";
  if (path.startsWith("/api/weather/")) return relayForecast(request, url);
  if (request.method !== "POST") {
    const dest = path === "/api/_site/contact" ? "/contact/" : "/";
    return Response.redirect(new URL(dest, url.origin).toString(), 302);
  }
  if (rateLimited(visitorKeyOf(request))) return apiJson(429, { ok: false, error: "rate_limited" });
  let body;
  try { body = await request.json(); } catch { return apiJson(400, { ok: false, error: "bad_json" }); }
  if (!env.DB) return apiJson(503, { ok: false, error: "storage_unavailable" });
  if (path === "/api/_site/events") {
    const name = typeof body?.name === "string" ? body.name : "";
    if (!/^[a-z][a-z0-9_]{1,39}$/.test(name)) return apiJson(400, { ok: false, error: "bad_name" });
    if (RESERVED_EVENT_NAMES.has(name)) return apiJson(400, { ok: false, error: "reserved_name" });
    const sid = typeof body?.sid === "string" ? body.sid.trim().slice(0, 64) : "";
    const props = body?.props && typeof body.props === "object" && !Array.isArray(body.props) ? { ...body.props } : {};
    // Aggregate events carry no identifiers: the kit strips them, the sink enforces it.
    if (!sid) { delete props.attempt_id; delete props.checkout; delete props.checkout_reference; }
    const eventPath = typeof body?.path === "string" ? body.path.slice(0, 300) : "/";
    await env.DB.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
      .bind(hexId("evt_"), name, eventPath, JSON.stringify(props), new Date().toISOString(), sid || null).run();
    return new Response(null, { status: 204, headers: apiHeaders() });
  }
  if (path === "/api/_site/contact") {
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 10000) return apiJson(400, { ok: false, error: "bad_message" });
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return apiJson(400, { ok: false, error: "bad_email" });
    const payload = { message, email: email || null };
    if (typeof body?.topic === "string" && body.topic.trim()) payload.topic = body.topic.trim().slice(0, 120);
    const pagePath = typeof body?.path === "string" ? body.path.slice(0, 300) : "/";
    await env.DB.prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?1, ?2, ?3, ?4)")
      .bind(hexId("msg_"), pagePath, JSON.stringify(payload), new Date().toISOString()).run();
    return apiJson(200, { ok: true });
  }
  return apiJson(404, { ok: false, error: "unknown_endpoint" });
}

export default {
  async fetch(request, env, ctx) {
    const secureUrl = httpsRedirectFor(request.url);
    if (secureUrl) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: secureUrl, "Cache-Control": "public, max-age=3600" } });
    if (new URL(request.url).pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, env);
      } catch (error) {
        console.warn(`api-error:${error?.message ?? error}`);
        return apiJson(500, { ok: false, error: "server_error" });
      }
    }
    // A public host alias moves to the canonical host only for static public
    // pages, after the custom routes above: /api/ (including the login and
    // checkout-adjacent endpoints) always answers here first, and the helper
    // itself refuses auth/payment-shaped paths and OAuth/payment round-trip
    // queries and never runs outside production (a preview never redirects).
    const hostRedirect = publicHostRedirect(request, env);
    if (hostRedirect) return new Response(null, { status: 301, headers: { Location: hostRedirect, "Cache-Control": "public, max-age=3600", "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload", "X-Content-Type-Options": "nosniff" } });
    // retainedStyle may swap a production 404 for the edge-cached copy of the
    // exact hashed CSS; it runs (and its cache.put is awaited via ctx) before
    // the headers below are applied, so a restored copy leaves with the same
    // security headers and Cache-Control as a live one.
    const response = await retainedStyle(request, await env.ASSETS.fetch(request), env, ctx);
    const headers = new Headers(response.headers);
    const cacheControl = cacheControlFor(new URL(request.url).pathname, response.status);
    if (cacheControl) headers.set("Cache-Control", cacheControl);
    // The assets layer answers a miss (404) with no Content-Type header at
    // all. Paired with the nosniff header this worker always sets, firefox
    // reports any such script/style miss as `blocked due to MIME type ("")
    // mismatch` — which reads like a serving bug and buried a propagation
    // 404 behind a MIME mystery (run_2873ca24-9c0-infra, 2026-08-12). A body
    // without a declared type is served as plain text, so the block message
    // names an honest type and the 404 stays diagnosable as a 404.
    if (!headers.has("Content-Type")) headers.set("Content-Type", "text/plain; charset=utf-8");
    const preview = env.SHIPSITE_ENVIRONMENT === "preview";
    headers.set("Content-Security-Policy", `base-uri 'self'; object-src 'none'; frame-src 'self' https://www.youtube-nocookie.com; frame-ancestors ${preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"}; form-action 'self' https://accounts.google.com https://connect.stripe.com`);
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    headers.set("X-Content-Type-Options", "nosniff");
    if (!preview) headers.set("X-Frame-Options", "DENY");
    else headers.delete("X-Frame-Options");
    headers.set("Referrer-Policy", referrerPolicyFor(request.url));
    headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
    if (env.CF_VERSION_METADATA?.id) headers.set("X-Shipsite-Worker-Version", env.CF_VERSION_METADATA.id);
    const enforceScriptSrc = String(env.CSP_SCRIPT_SRC ?? "").toLowerCase() === "enforce";
    if (enforceScriptSrc && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      // Unknown paths serve the exported 404 page, so its hashes are the
      // right ones for every 404 response regardless of the requested path.
      const routeKey = response.status === 404 ? "/404" : cspRouteKey(new URL(request.url).pathname);
      const hashes = manifest?.routes?.[routeKey];
      if (Array.isArray(hashes)) {
        const hosts = Array.isArray(manifest.hosts) ? manifest.hosts : [];
        const scriptSrc = ["script-src 'self' 'wasm-unsafe-eval' blob:", ...hosts, ...hashes.map((hash) => `'${hash}'`)].join(" ");
        headers.set("Content-Security-Policy", `${headers.get("Content-Security-Policy")}; ${scriptSrc}; worker-src 'self' blob:`);
      } else if (manifest) {
        console.warn(`csp-route-unmapped:${routeKey} — withholding script-src (fail-open)`);
      }
    }
    const policy = headers.get("Content-Security-Policy") ?? "";
    if (/(^|;)\s*(connect-src|script-src|default-src)\s/i.test(policy) && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      headers.set("Content-Security-Policy", withMeasurementHosts(policy, Array.isArray(manifest?.hosts) ? manifest.hosts : []));
    }
    const status = permanentRedirectStatus(response.status);
    return new Response(response.body, { status, statusText: status === response.status ? response.statusText : "Permanent Redirect", headers });
  },
};
