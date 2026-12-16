// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads — tool
// labels, states, errors, aria-labels, the chrome's words, the contact form —
// comes from here by key, so a page never writes a visitor-facing literal.

export type UiLanguage = "en";

const en: Record<string, string> = {
  // Chrome
  skip: "Skip to content",
  menu: "Menu",
  // The calculator
  toolLabel: "Snow day chance tool",
  zipLabel: "ZIP code",
  zipPlaceholder: "e.g. 14201",
  zipHint: "Nothing is stored: your ZIP is used once and kept nowhere.",
  tryExample: "Try Buffalo, NY",
  exampleZip: "14201",
  primaryNotReady: "Enter a ZIP code",
  primaryReady: "Check tomorrow",
  primaryWorking: "Checking the forecast…",
  workingLocating: "Finding {zip} on the map…",
  workingForecast: "Reading the NWS forecast for {zip}…",
  workingWeighing: "Weighing snow, ice and timing for {zip}…",
  workingBarLabel: "How far along the check is",
  progressLabel: "Checking the forecast",
  invalidZip: "Enter a 5-digit ZIP code.",
  zipNotFound: "No US place found for {zip}. Check the five digits and try again.",
  networkError: "Couldn't reach the forecast service. Check your connection and run it again.",
  retry: "Run it again",
  resultTitle: "Tomorrow's chance",
  bandStrong: "A snow day is very likely.",
  bandCoinFlip: "A genuine coin flip — timing and plows decide.",
  bandDisruption: "Slush and delays, but classes most likely hold.",
  bandOpen: "Schools are very likely open.",
  placeLine: "{place} — checked against your ZIP, not your neighbor's guess.",
  forecastTime: "Built from the NWS forecast issued {time}.",
  factorSnowfall: "Snowfall",
  factorTiming: "Timing",
  factorTemperature: "Temperature",
  factorIce: "Ice",
  factorWind: "Wind",
  snowNone: "none",
  snowLight: "light",
  snowModerate: "moderate",
  snowHeavy: "heavy",
  timingNone: "none",
  timingCommute: "morning commute",
  timingOvernight: "overnight",
  timingAllDay: "much of the day",
  timingAfternoon: "afternoon",
  tempMild: "mild",
  tempChilly: "chilly",
  tempCold: "cold",
  tempBitter: "bitter cold",
  iceNone: "none",
  iceLight: "light",
  iceModerate: "moderate",
  iceHigh: "high",
  windCalm: "calm",
  windLight: "light",
  windGusty: "gusty",
  windStrong: "strong",
  windDamaging: "damaging",
  gaugeFactorLabel: "{factor}: {word}, weighs {score} of 100",
  weekDayLabel: "{day}: {pct}% chance",
  // The idle frame's preview: what the answer will contain — the five factors
  // and what each means. Real content, never a fake number or word.
  previewTitle: "What your forecast shows",
  previewFoot: "Enter a ZIP code to fill in the numbers.",
  previewSnowfall: "how much is expected to fall",
  previewTiming: "overnight snow vs. the morning commute",
  previewTemperature: "the snow–rain line for your district",
  previewIce: "the glaze that closes schools fastest",
  previewWind: "drifting and road visibility",
  previewChanceName: "Your chance",
  previewChance: "one clear percentage for tomorrow",
  previewWeekName: "The week ahead",
  previewWeek: "the next five mornings, ranked",
  unitInches: "in",
  tableChecked: "Checked",
  // Section headings the page's own code names (the closing, the FAQ)
  faqTitle: "Common questions",
  closingTitle: "Check tomorrow's odds now",
  closingLine: "One ZIP code, one number, every factor shown — the answer lands before the bus does.",
  // The legal pages' way back to the tool
  toolClosingTitle: "Check tomorrow's chance",
  toolClosingLine: "The calculator is free, needs only a ZIP code and computes the result on your device.",
  toolClosingAction: "Check tomorrow's odds",
  // The contact form
  formLabel: "Send a report or a question",
  nameLabel: "Your name (optional)",
  namePlaceholder: "Jordan D.",
  emailLabel: "Your email (so a reply can reach you)",
  messageLabel: "What did you see?",
  messagePlaceholder: "The ZIP code, the date, the chance the calculator showed, and what your district actually did.",
  submitLabel: "Send it",
  sendingLabel: "Sending…",
  sentMessage: "Thanks — your message is stored. The site owner reads it; nothing appears on any public page.",
  sendErrorMessage: "The message could not be stored right now. Try again in a moment.",
  errorEmail: "Enter a valid email address so a reply can reach you.",
  errorMessage: "Write a sentence or two about what you saw.",
};

const messages: Record<UiLanguage, Record<string, string>> = { en };

/** Every string a page's own code shows a visitor, in the page's language. */
export function uiStringsFor(language: string = "en"): Record<string, string> {
  return (messages as Record<string, Record<string, string>>)[language] ?? en;
}

/** The {slots} in a template get their values; an unknown slot stays visible so a gap shows. */
export function formatMessage(template: string, slots: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    Object.prototype.hasOwnProperty.call(slots, key) ? String(slots[key]) : whole);
}
