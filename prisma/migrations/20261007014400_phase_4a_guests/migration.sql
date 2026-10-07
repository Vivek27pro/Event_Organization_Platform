-- CreateEnum
CREATE TYPE "GuestStatus" AS ENUM ('INVITED', 'REGISTERED', 'CONFIRMED', 'DECLINED', 'ATTENDED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "GuestSource" AS ENUM ('MANUAL', 'CSV', 'RSVP_LINK');

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "rsvp_enabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "rsvp_token_hash" TEXT;

-- CreateTable
CREATE TABLE "guests" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "party_size" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,
    "status" "GuestStatus" NOT NULL DEFAULT 'INVITED',
    "invited_at" TIMESTAMP(3),
    "responded_at" TIMESTAMP(3),
    "attended_at" TIMESTAMP(3),
    "invite_token_hash" TEXT,
    "source" "GuestSource" NOT NULL DEFAULT 'MANUAL',
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "guests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "guests_invite_token_hash_key" ON "guests"("invite_token_hash");

-- CreateIndex
CREATE INDEX "guests_event_id_idx" ON "guests"("event_id");

-- CreateIndex
CREATE INDEX "guests_event_id_status_idx" ON "guests"("event_id", "status");

-- CreateIndex
CREATE INDEX "guests_created_by_id_idx" ON "guests"("created_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "guests_event_id_email_key" ON "guests"("event_id", "email");

-- CreateIndex
CREATE UNIQUE INDEX "guests_event_id_lower_email_idx" ON "guests" ("event_id", lower("email")) WHERE "email" IS NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "events_rsvp_token_hash_key" ON "events"("rsvp_token_hash");

-- AddForeignKey
ALTER TABLE "guests" ADD CONSTRAINT "guests_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guests" ADD CONSTRAINT "guests_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
