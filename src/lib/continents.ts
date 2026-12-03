/**
 * Continent groups for the home page's Regional Plans boxes, keyed by region
 * slug (the slug comes from ROAM's name and doesn't change when we rename a
 * region). A new ROAM region that isn't listed here lands in "More regions".
 */
export type Continent = { name: string; icon: string; slugs: string[] };

export const CONTINENTS: Continent[] = [
  { name: "Africa", icon: "🦁", slugs: ["africa"] },
  {
    name: "Asia",
    icon: "🏯",
    slugs: [
      "asia-7-areas",
      "asia-12-areas",
      "asia-20",
      "china-mainland-hk-macao",
      "china-mainland-and-japan-and-south-korea",
      "singapore-and-malaysia-and-thailand",
      "central-asia",
    ],
  },
  {
    name: "Europe",
    icon: "🏰",
    slugs: ["europe", "europe-30-areas", "europe-40-areas-and-morocco"],
  },
  { name: "Middle East", icon: "🕌", slugs: ["middle-east", "gulf-region"] },
  { name: "North America", icon: "🗽", slugs: ["north-america"] },
  { name: "Caribbean", icon: "🏝️", slugs: ["caribbean-20-areas"] },
  { name: "Oceania", icon: "🦘", slugs: ["australia-and-new-zealand"] },
  { name: "South America", icon: "🦙", slugs: ["south-america"] },
];

export const OTHER_CONTINENT: Omit<Continent, "slugs"> = {
  name: "More regions",
  icon: "🌐",
};
