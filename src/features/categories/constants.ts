export const SYSTEM_CATEGORY_DEFINITIONS = [
  { name: "Wedding", slug: "wedding" },
  { name: "Birthday", slug: "birthday" },
  { name: "College/School", slug: "college-school" },
  { name: "Corporate", slug: "corporate" },
  { name: "Concert", slug: "concert" },
  { name: "Sports", slug: "sports" },
  { name: "Festival", slug: "festival" },
  { name: "Conference", slug: "conference" },
  { name: "Exhibition", slug: "exhibition" },
  { name: "Private Party", slug: "private-party" },
  { name: "Social Gathering", slug: "social-gathering" },
  { name: "Online/Hybrid", slug: "online-hybrid" },
] as const;

export const SYSTEM_CATEGORY_SLUGS = SYSTEM_CATEGORY_DEFINITIONS.map((c) => c.slug);
