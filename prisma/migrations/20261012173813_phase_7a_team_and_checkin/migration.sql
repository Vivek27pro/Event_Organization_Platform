-- CreateEnum
CREATE TYPE "InviteStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED');

-- AlterTable
ALTER TABLE "tickets" ADD COLUMN     "checked_in_by_id" TEXT;

-- CreateTable
CREATE TABLE "event_invites" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "email_normalized" TEXT NOT NULL,
    "role" "EventRole" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "status" "InviteStatus" NOT NULL DEFAULT 'PENDING',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "invited_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accepted_at" TIMESTAMP(3),

    CONSTRAINT "event_invites_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "event_invites_token_hash_key" ON "event_invites"("token_hash");

-- CreateIndex
CREATE INDEX "event_invites_event_id_idx" ON "event_invites"("event_id");

-- CreateIndex
CREATE INDEX "event_invites_email_normalized_idx" ON "event_invites"("email_normalized");

-- CreateIndex
CREATE INDEX "event_invites_token_hash_idx" ON "event_invites"("token_hash");

-- CreateIndex
CREATE INDEX "event_invites_status_idx" ON "event_invites"("status");

-- CreateIndex
CREATE INDEX "event_invites_expires_at_idx" ON "event_invites"("expires_at");

-- CreateIndex
CREATE INDEX "tickets_checked_in_by_id_idx" ON "tickets"("checked_in_by_id");

-- AddForeignKey
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_checked_in_by_id_fkey" FOREIGN KEY ("checked_in_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_invites" ADD CONSTRAINT "event_invites_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_invites" ADD CONSTRAINT "event_invites_invited_by_id_fkey" FOREIGN KEY ("invited_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
