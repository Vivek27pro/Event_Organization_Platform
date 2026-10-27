import { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { getSiteUrl } from "@/lib/site-url";
import { TEMPLATE_SLUGS } from "@/features/templates/registry";
import { isEventExploreEligible } from "@/features/explore/eligibility";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const now = new Date();

  // Static public entries
  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/templates`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/explore`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 0.9,
    },
  ];

  // Template entries
  const templateEntries: MetadataRoute.Sitemap = TEMPLATE_SLUGS.map((slug) => ({
    url: `${baseUrl}/templates/${slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  // Fetch up to 1000 eligible events listed in Explore
  const rawEvents = await prisma.event.findMany({
    where: {
      status: "PUBLISHED",
      visibility: "PUBLIC",
      listedInExplore: true,
      suspendedAt: null,
      publicSlug: { not: null },
      OR: [
        { endsAt: { gte: now } },
        { endsAt: null, startsAt: { gte: now } },
      ],
    },
    select: {
      id: true,
      publicSlug: true,
      updatedAt: true,
      status: true,
      visibility: true,
      suspendedAt: true,
      listedInExplore: true,
      startsAt: true,
      endsAt: true,
    },
    orderBy: {
      updatedAt: "desc",
    },
    take: 1000,
  });

  const eventEntries: MetadataRoute.Sitemap = rawEvents
    .filter((event) => isEventExploreEligible(event, now))
    .map((event) => ({
      url: `${baseUrl}/e/${event.publicSlug}`,
      lastModified: event.updatedAt,
      changeFrequency: "daily",
      priority: 0.6,
    }));

  return [...staticEntries, ...templateEntries, ...eventEntries];
}
