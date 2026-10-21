-- CreateEnum
CREATE TYPE "AIRecommendationType" AS ENUM ('PLAN');

-- CreateEnum
CREATE TYPE "AIRecommendationStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "AIRecommendationItemKind" AS ENUM ('TASK', 'VENDOR', 'BUDGET', 'FORM');

-- CreateEnum
CREATE TYPE "AIRecommendationItemStatus" AS ENUM ('SUGGESTED', 'ACCEPTED', 'REJECTED');

-- CreateTable
CREATE TABLE "ai_recommendations" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "type" "AIRecommendationType" NOT NULL DEFAULT 'PLAN',
    "prompt_version" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "input_hash" TEXT NOT NULL,
    "result" JSONB NOT NULL,
    "status" "AIRecommendationStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_recommendations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_recommendation_items" (
    "id" TEXT NOT NULL,
    "recommendation_id" TEXT NOT NULL,
    "kind" "AIRecommendationItemKind" NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "AIRecommendationItemStatus" NOT NULL DEFAULT 'SUGGESTED',
    "decided_by_id" TEXT,
    "decided_at" TIMESTAMP(3),
    "created_entity_id" TEXT,

    CONSTRAINT "ai_recommendation_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_recommendations_event_id_status_created_at_idx" ON "ai_recommendations"("event_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "ai_recommendations_event_id_input_hash_idx" ON "ai_recommendations"("event_id", "input_hash");

-- CreateIndex
CREATE INDEX "ai_recommendation_items_recommendation_id_status_idx" ON "ai_recommendation_items"("recommendation_id", "status");

-- AddForeignKey
ALTER TABLE "ai_recommendations" ADD CONSTRAINT "ai_recommendations_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_recommendations" ADD CONSTRAINT "ai_recommendations_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_recommendation_items" ADD CONSTRAINT "ai_recommendation_items_recommendation_id_fkey" FOREIGN KEY ("recommendation_id") REFERENCES "ai_recommendations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_recommendation_items" ADD CONSTRAINT "ai_recommendation_items_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
