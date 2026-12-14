// The snow day model: locate a US ZIP code, read the National Weather Service
// gridpoint forecast for it, and weigh tomorrow's school-closing chance from
// snowfall, ice, temperature, storm timing and wind. The percentage is computed
// in the visitor's browser; the forecast lookup goes through this site's own
// /api/weather routes, which relay it to the two public services
// (api.zippopotam.us and api.weather.gov) and keep no record of the search.

export type SeriesPoint = {
  start: number; // UTC ms of the interval's beginning
  hours: number; // the interval's length
  snowfallIn: number | null;
  iceIn: number | null;
  tempF: number | null;
  windMph: number | null;
  popPct: number | null;
};

export type Stage = "locating" | "forecast" | "weighing";
export type FactorKey = "snowfall" | "timing" | "temperature" | "ice" | "wind";
export type Factor = { key: FactorKey; score: number; wordKey: string; val?: string };
export type WeekDay = { label: string; pct: number };
export type SnowDayResult = {
  zip: string;
  place: string; // "Buffalo, NY"
  pct: number;
  bandKey: string; // the verdict sentence's ui-strings key
  factors: Factor[];
  forecastIssued: string; // formatted in the location's own timezone
  week: WeekDay[];
};

export class ZipNotFoundError extends Error {
  constructor(zip: string) {
    super(`no US place found for ${zip}`);
    this.name = "ZipNotFoundError";
  }
}

export class ForecastUnavailableError extends Error {
  constructor(stage: string) {
    super(`forecast unavailable at ${stage}`);
    this.name = "ForecastUnavailableError";
  }
}

class NotFoundSignal extends Error {}

const HOUR = 3_600_000;
const FETCH_TIMEOUT_MS = 12_000;

async function getJson(url: string, expectRelay = false): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: "application/geo+json, application/json;q=0.9" } });
    if (expectRelay && response.headers.get("x-shipsite-relay") === null) throw new RelayMissingError();
    if (response.status === 404) throw new NotFoundSignal();
    if (!response.ok) throw new Error(`http_${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

class RelayMissingError extends Error {}

// Reads the forecast through this site's own /api/weather relay (the browser
// may not be allowed to reach third-party origins itself). On a static export
// the /api route is not served — the relay answers without its marker header —
// so fall back to the public services directly.
async function fetchWithFallback(relayPath: string, directUrl: string): Promise<any> {
  try {
    return await getJson(relayPath, true);
  } catch (error) {
    if (error instanceof RelayMissingError) return await getJson(directUrl);
    throw error;
  }
}

export type ZipLocation = { zip: string; city: string; state: string; lat: number; lng: number };

export async function locateZip(zip: string): Promise<ZipLocation> {
  let data: any;
  try {
    data = await fetchWithFallback(`/api/weather/zip/${encodeURIComponent(zip)}`, `https://api.zippopotam.us/us/${encodeURIComponent(zip)}`);
  } catch (error) {
    if (error instanceof NotFoundSignal) throw new ZipNotFoundError(zip);
    throw error;
  }
  const place = Array.isArray(data?.places) ? data.places[0] : undefined;
  const lat = Number(place?.latitude);
  const lng = Number(place?.longitude);
  if (!place || !Number.isFinite(lat) || !Number.isFinite(lng)) throw new ZipNotFoundError(zip);
  const city = String(place["place name"] ?? place.city ?? "").trim();
  const state = String(place["state abbreviation"] ?? place.state ?? "").trim();
  return { zip, city, state, lat, lng };
}

type RawValue = { validTime: string; value: number | null };

function parseValidTime(validTime: string): { start: number; hours: number } {
  const [iso, duration] = validTime.split("/");
  const match = /^P(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(duration ?? "");
  const hours = match ? Number(match[1] ?? 0) + Number(match[2] ?? 0) / 60 : 1;
  const start = Date.parse(iso ?? "");
  return { start: Number.isFinite(start) ? start : 0, hours: Math.min(24, Math.max(0.5, hours || 1)) };
}

const toF = (celsius: number): number => (celsius * 9) / 5 + 32;
const toMph = (kmh: number): number => kmh * 0.621371;

function mergeSeries(grid: any): SeriesPoint[] {
  const bySpan = new Map<string, SeriesPoint>();
  const properties = grid?.properties ?? {};
  const add = (values: RawValue[] | undefined, transform: (v: number) => number, assign: (point: SeriesPoint, v: number) => void): void => {
    for (const entry of values ?? []) {
      if (typeof entry?.validTime !== "string" || typeof entry?.value !== "number") continue;
      const { start, hours } = parseValidTime(entry.validTime);
      const id = `${start}|${hours}`;
      let point = bySpan.get(id);
      if (!point) {
        point = { start, hours, snowfallIn: null, iceIn: null, tempF: null, windMph: null, popPct: null };
        bySpan.set(id, point);
      }
      assign(point, transform(entry.value));
    }
  };
  add(properties.snowfallAmount?.values, (v) => v, (p, v) => { p.snowfallIn = v; });
  add(properties.iceAccumulation?.values, (v) => v, (p, v) => { p.iceIn = v; });
  add(properties.temperature?.values, toF, (p, v) => { p.tempF = v; });
  add(properties.windSpeed?.values, toMph, (p, v) => { p.windMph = v; });
  add(properties.probabilityOfPrecipitation?.values, (v) => v, (p, v) => { p.popPct = Math.max(0, Math.min(100, v)); });
  return [...bySpan.values()].sort((a, b) => a.start - b.start);
}

export async function fetchForecast(lat: number, lng: number): Promise<{ points: SeriesPoint[]; updateTime: number; timeZone: string }> {
  let pointsData: any;
  try {
    pointsData = await fetchWithFallback(`/api/weather/nws/points/${lat.toFixed(4)},${lng.toFixed(4)}`, `https://api.weather.gov/points/${lat.toFixed(4)},${lng.toFixed(4)}`);
  } catch (error) {
    if (error instanceof NotFoundSignal) throw new ForecastUnavailableError("points");
    throw error;
  }
  const properties = pointsData?.properties ?? {};
  const { gridId, gridX, gridY } = properties;
  if (!gridId || !Number.isFinite(gridX) || !Number.isFinite(gridY)) throw new ForecastUnavailableError("points");
  const timeZone = typeof properties.timeZone === "string" && properties.timeZone ? properties.timeZone : "America/New_York";
  const grid = await fetchWithFallback(`/api/weather/nws/gridpoints/${gridId}/${gridX},${gridY}`, `https://api.weather.gov/gridpoints/${gridId}/${gridX},${gridY}`);
  const updateTime = Date.parse(grid?.properties?.updateTime ?? "");
  return {
    points: mergeSeries(grid),
    updateTime: Number.isFinite(updateTime) ? updateTime : Date.now(),
    timeZone,
  };
}

// ── Wall-clock helpers: the school decision lives in the location's own morning,
// so every window below is computed in the forecast's timezone.

function tzOffsetMs(timeZone: string, at: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(at));
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? "0");
  return Date.UTC(value("year"), value("month") - 1, value("day"), value("hour") % 24, value("minute"), value("second")) - Math.floor(at / 1000) * 1000;
}

/** Local midnight of the day `at` falls in, shifted `dayOffset` days, as a UTC instant. */
export function localMidnight(timeZone: string, at: number, dayOffset = 0): number {
  const wall = (() => {
    const local = new Date(at + tzOffsetMs(timeZone, at));
    return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + dayOffset);
  })();
  return wall - tzOffsetMs(timeZone, wall + 12 * HOUR);
}

function weekdayShort(timeZone: string, at: number): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(new Date(at));
}

// ── The score. Snowfall dominates (a plowable storm is the whole argument);
// ice, temperature, when the storm sits and wind each move the number less.

type Ramp = [number, number][];
const SNOW_RAMP: Ramp = [[0, 0], [0.5, 6], [1, 14], [2, 30], [3, 48], [4, 62], [6, 78], [8, 90], [12, 100]];
const ICE_RAMP: Ramp = [[0, 0], [0.005, 10], [0.02, 35], [0.05, 60], [0.1, 80], [0.2, 95], [0.35, 100]];
const TEMP_RAMP: Ramp = [[36, 0], [32, 30], [28, 50], [24, 63], [20, 75], [15, 85], [10, 92], [0, 100]];
const WIND_RAMP: Ramp = [[10, 0], [15, 20], [20, 40], [25, 55], [30, 70], [40, 88], [50, 100]];

function ramp(value: number, stops: Ramp): number {
  if (!Number.isFinite(value)) return 0;
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (value <= first[0]) return first[1];
  if (value >= last[0]) return last[1];
  for (let i = 1; i < stops.length; i += 1) {
    if (value <= stops[i][0]) {
      const [x0, y0] = stops[i - 1];
      const [x1, y1] = stops[i];
      return y0 + ((value - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return last[1];
}

type Window = { from: number; to: number };

function inWindow(point: SeriesPoint, window: Window): boolean {
  return point.start < window.to && point.start + point.hours * HOUR > window.from;
}

function overlapHours(point: SeriesPoint, window: Window): number {
  const from = Math.max(point.start, window.from);
  const to = Math.min(point.start + point.hours * HOUR, window.to);
  return Math.max(0, (to - from) / HOUR);
}

function localHour(timeZone: string, at: number): number {
  const hour = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hour12: false }).format(new Date(at));
  return Number(hour) % 24;
}

export type DayScore = {
  pct: number;
  snowIn: number;
  iceIn: number;
  minTempF: number | null;
  maxWindMph: number | null;
  timingScore: number;
  commuteShare: number;
  overnightShare: number;
  afternoonShare: number;
  precipHours: number;
};

/**
 * One school day's score. `accumulation` spans tonight's early hours into
 * tomorrow's noon (what the superintendent actually wakes up to); `commute` is
 * tomorrow's 05:30–10:00, when untreated roads decide closings.
 */
export function scoreDay(points: SeriesPoint[], accumulation: Window, commute: Window, timeZone: string): DayScore {
  let snowIn = 0;
  let iceIn = 0;
  let minTempF: number | null = null;
  let maxWindMph: number | null = null;
  let maxPop = 0;
  let precipHours = 0;
  let commuteHours = 0;
  let overnightHours = 0;
  let afternoonHours = 0;
  for (const point of points) {
    const hours = overlapHours(point, accumulation);
    if (hours <= 0 || !inWindow(point, accumulation)) continue;
    if (point.snowfallIn != null) snowIn += point.snowfallIn * hours;
    if (point.iceIn != null) iceIn += point.iceIn * hours;
    if (point.tempF != null) minTempF = minTempF == null ? point.tempF : Math.min(minTempF, point.tempF);
    if (point.windMph != null) maxWindMph = maxWindMph == null ? point.windMph : Math.max(maxWindMph, point.windMph);
    if (point.popPct != null) maxPop = Math.max(maxPop, point.popPct);
    if ((point.snowfallIn ?? 0) > 0.05 || (point.iceIn ?? 0) > 0.005) {
      precipHours += hours;
      commuteHours += overlapHours(point, commute);
      const midHour = localHour(timeZone, point.start + (point.hours * HOUR) / 2);
      if (midHour >= 21 || midHour < 5) overnightHours += hours;
      else if (midHour >= 12 && midHour < 17) afternoonHours += hours;
    }
  }
  const timingScore = precipHours > 0 ? Math.min(100, (commuteHours / precipHours) * 150) : 0;
  const snowScore = ramp(snowIn, SNOW_RAMP);
  const iceScore = ramp(iceIn, ICE_RAMP);
  const tempScore = minTempF == null ? (snowIn > 0 ? 40 : 0) : ramp(minTempF, TEMP_RAMP);
  const windScore = maxWindMph == null ? 0 : ramp(maxWindMph, WIND_RAMP);
  let total = 0.44 * snowScore + 0.16 * iceScore + 0.16 * tempScore + 0.14 * timingScore + 0.10 * windScore;
  total *= 0.3 + 0.7 * (maxPop / 100);
  return {
    pct: Math.max(0, Math.min(99, Math.round(total))),
    snowIn,
    iceIn,
    minTempF,
    maxWindMph,
    timingScore,
    commuteShare: precipHours > 0 ? commuteHours / precipHours : 0,
    overnightShare: precipHours > 0 ? overnightHours / precipHours : 0,
    afternoonShare: precipHours > 0 ? afternoonHours / precipHours : 0,
    precipHours,
  };
}

export function bandKeyFor(pct: number): string {
  if (pct >= 80) return "bandStrong";
  if (pct >= 50) return "bandCoinFlip";
  if (pct >= 20) return "bandDisruption";
  return "bandOpen";
}

function snowWordKey(inches: number): string {
  if (inches < 0.05) return "snowNone";
  if (inches < 1.5) return "snowLight";
  if (inches < 4) return "snowModerate";
  return "snowHeavy";
}

function iceWordKey(inches: number): string {
  if (inches < 0.005) return "iceNone";
  if (inches < 0.05) return "iceLight";
  if (inches < 0.15) return "iceModerate";
  return "iceHigh";
}

function windWordKey(mph: number | null): string {
  if (mph == null || mph < 8) return "windCalm";
  if (mph < 15) return "windLight";
  if (mph < 28) return "windGusty";
  if (mph < 40) return "windStrong";
  return "windDamaging";
}

function tempWordKey(minTempF: number | null): string {
  if (minTempF == null) return "tempMild";
  if (minTempF <= 8) return "tempBitter";
  if (minTempF <= 20) return "tempCold";
  if (minTempF <= 32) return "tempChilly";
  return "tempMild";
}

function timingWordKey(day: DayScore): string {
  if (day.precipHours <= 0) return "timingNone";
  if (day.commuteShare >= 0.3) return "timingCommute";
  if (day.overnightShare >= 0.45) return "timingOvernight";
  if (day.afternoonShare >= 0.45) return "timingAfternoon";
  if (day.precipHours >= 8) return "timingAllDay";
  return day.overnightShare >= day.afternoonShare ? "timingOvernight" : "timingAfternoon";
}

function buildFactors(day: DayScore): Factor[] {
  return [
    { key: "snowfall", score: Math.round(ramp(day.snowIn, SNOW_RAMP)), wordKey: snowWordKey(day.snowIn), val: `${(Math.round(day.snowIn * 10) / 10).toString()} in` },
    { key: "timing", score: Math.round(day.timingScore), wordKey: timingWordKey(day) },
    { key: "temperature", score: day.minTempF == null ? 0 : Math.round(ramp(day.minTempF, TEMP_RAMP)), wordKey: tempWordKey(day.minTempF), val: day.minTempF == null ? undefined : `${Math.round(day.minTempF)}°F` },
    { key: "ice", score: Math.round(ramp(day.iceIn, ICE_RAMP)), wordKey: iceWordKey(day.iceIn) },
    { key: "wind", score: Math.round(ramp(day.maxWindMph ?? 0, WIND_RAMP)), wordKey: windWordKey(day.maxWindMph) },
  ];
}

function nextSchoolDays(timeZone: string, count: number, fromMid: number): number[] {
  const days: number[] = [];
  for (let offset = 1; offset <= 10 && days.length < count; offset += 1) {
    const mid = localMidnight(timeZone, fromMid, offset);
    const weekday = weekdayShort(timeZone, mid);
    if (weekday === "Sat" || weekday === "Sun") continue;
    days.push(mid);
  }
  return days;
}

function formatIssued(at: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit", month: "short", day: "numeric" }).format(new Date(at));
}

/** The whole job: ZIP → location → NWS gridpoint → tomorrow's number, factors and week. */
export async function computeFromZip(zip: string, onStage?: (stage: Stage) => void): Promise<SnowDayResult> {
  if (!/^\d{5}$/.test(zip)) throw new ZipNotFoundError(zip);
  onStage?.("locating");
  const location = await locateZip(zip);
  onStage?.("forecast");
  const { points, updateTime, timeZone } = await fetchForecast(location.lat, location.lng);
  onStage?.("weighing");
  const todayMid = localMidnight(timeZone, Date.now());
  const tomorrowMid = localMidnight(timeZone, Date.now(), 1);
  const tomorrow = scoreDay(
    points,
    { from: todayMid + 18 * HOUR, to: tomorrowMid + 12 * HOUR },
    { from: tomorrowMid + 5.5 * HOUR, to: tomorrowMid + 10 * HOUR },
    timeZone,
  );
  const week: WeekDay[] = nextSchoolDays(timeZone, 4, todayMid).map((mid) => ({
    label: weekdayShort(timeZone, mid),
    pct: scoreDay(points, { from: mid - 6 * HOUR, to: mid + 12 * HOUR }, { from: mid + 5.5 * HOUR, to: mid + 10 * HOUR }, timeZone).pct,
  }));
  const place = [location.city, location.state].filter(Boolean).join(", ");
  return {
    zip,
    place,
    pct: tomorrow.pct,
    bandKey: bandKeyFor(tomorrow.pct),
    factors: buildFactors(tomorrow),
    forecastIssued: formatIssued(updateTime, timeZone),
    week,
  };
}
