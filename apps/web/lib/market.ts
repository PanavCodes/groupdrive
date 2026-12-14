export const LAUNCH_MARKET_CITY_SLUG = "mumbai" as const;
export const LAUNCH_MARKET_LABEL = "Mumbai Metropolitan Region";
export const LAUNCH_MARKET_COVERAGE = "Mumbai · Navi Mumbai · Thane · nearby suburbs";

export const WAITLIST_CITIES = [
  { slug: "pune", name: "Pune", windowLabel: "Q1 2027" },
  { slug: "delhi-ncr", name: "Delhi NCR", windowLabel: "Q2 2027" },
  { slug: "ahmedabad", name: "Ahmedabad", windowLabel: "Q2 2027" },
  { slug: "bengaluru", name: "Bengaluru", windowLabel: "Q3 2027" },
  { slug: "hyderabad", name: "Hyderabad", windowLabel: "Q3 2027" },
] as const;

export type WaitlistCitySlug = (typeof WAITLIST_CITIES)[number]["slug"];
