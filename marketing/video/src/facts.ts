// Every figure and claim the launch videos show. Each one is checked against
// the app's own engine and catalogue by verify.ts (`npm run verify`), so a
// video can never say something the app doesn't. Prices are in pence.

/** Subscriptions people pay for on their own, with their cheapest verified monthly price. */
export const PRICES = {
  netflix: 799,
  "disney-plus": 699,
  "uber-one": 499,
  "amazon-prime": 899,
  "apple-one": 1895,
  "apple-tv-plus": 999,
  "apple-music": 1199,
  "xbox-game-pass-ultimate": 1699,
} as const;

/** Monthly prices of the plans the videos name. */
export const PLAN_PRICES = {
  "sky-ultimate-tv": 2400,
  "monzo-max": 1900,
  "ee-full-works": 4200,
  "ee-all-rounder": 3600,
} as const;

/** "X comes with Y": each pair is an edge in the catalogue that reach() treats as active or pick-one. */
export const INCLUDED_WITH: [perk: keyof typeof PRICES | "railcard" | "travel-insurance", plan: string][] = [
  ["netflix", "sky-ultimate-tv"],
  ["disney-plus", "sky-ultimate-tv"],
  ["uber-one", "monzo-max"],
  ["railcard", "monzo-max"],
  ["travel-insurance", "monzo-max"],
  ["apple-one", "ee-full-works"],
  ["netflix", "ee-all-rounder"],
  ["amazon-prime", "vodafone-entertainment-plan"],
];

/** Selections the videos show, with the monthly saving the app gives for each. */
export const SCENARIOS = {
  sky: { paid: ["sky-ultimate-tv", "netflix", "disney-plus"], saving: 1498 },
  netflix3: { paid: ["ee-all-rounder", "sky-ultimate-tv", "netflix"], saving: 799 },
  monzo: { paid: ["monzo-max", "uber-one"], saving: 499 },
  ee: { paid: ["ee-full-works", "apple-one"], saving: 1895 },
  /** The launch video: Netflix three times, Disney+ and Uber One twice. */
  launch: { paid: ["ee-all-rounder", "sky-ultimate-tv", "monzo-max", "netflix", "disney-plus", "uber-one"], saving: 799 + 699 + 499 },
  /** The big one: four plans and four subscriptions that are all doubles. */
  stack: {
    paid: ["sky-ultimate-tv", "monzo-max", "ee-full-works", "netflix", "disney-plus", "uber-one", "apple-one"],
    saving: 799 + 699 + 499 + 1895,
  },
} as const;

/** Everything each plan includes, by name, as the app lists it. */
export const PLAN_INCLUDES = {
  "monzo-max": ["Breakdown cover", "Vue cinema ticket", "Greggs treat", "Phone insurance", "Railcard", "Travel insurance", "Uber One", "YouTube Premium Lite"],
  "sky-ultimate-tv": ["discovery+", "Disney+", "hayu", "HBO Max", "Netflix"],
} as const;

/** Plans where you choose one extra from a list, by name, as the app lists them. */
export const PLAN_OPTIONS = {
  "ee-full-works": ["Apple One", "Google AI Pro", "Netflix", "TNT Sports", "Xbox Game Pass Ultimate"],
} as const;

/** The receipt in direction C: the stack's plans and subscriptions, a month. */
export const RECEIPT = {
  lines: [
    ["Sky Ultimate TV", 2400],
    ["Monzo Max", 1900],
    ["EE Full Works", 4200],
    ["Netflix", 799],
    ["Disney+", 699],
    ["Uber One", 499],
    ["Apple One", 1895],
  ] as [string, number][],
  total: 12392,
  /** What's left once the doubles go: the three plans. */
  without: 8500,
};

/** How many plans include Netflix, and the size of the catalogue. */
export const COUNTS = { netflixPlans: 13, monzoMaxExtras: 8, providers: 25, plans: 51 } as const;

export const DATE_CHECKED = "8 December 2026";

/** Money as pounds with pence, the app's rule. */
export const pounds = (pence: number) => `£${(pence / 100).toFixed(2)}`;
