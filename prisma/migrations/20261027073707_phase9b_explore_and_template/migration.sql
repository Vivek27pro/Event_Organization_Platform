-- AlterEnum
ALTER TYPE "AIRecommendationItemKind" ADD VALUE 'SCHEDULE';

-- AlterEnum
ALTER TYPE "AIRecommendationType" ADD VALUE 'TEMPLATE';

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "listed_in_explore" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "events_status_visibility_listed_in_explore_starts_at_idx" ON "events"("status", "visibility", "listed_in_explore", "starts_at");
