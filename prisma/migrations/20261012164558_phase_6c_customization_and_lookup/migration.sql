-- CreateEnum
CREATE TYPE "ThemeMode" AS ENUM ('LIGHT', 'DARK', 'SYSTEM');

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "accent_color" VARCHAR(7),
ADD COLUMN     "tagline" VARCHAR(120),
ADD COLUMN     "theme_mode" "ThemeMode" NOT NULL DEFAULT 'SYSTEM';

-- CreateTable
CREATE TABLE "ticket_lookup_tokens" (
    "id" TEXT NOT NULL,
    "email_normalized" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_lookup_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ticket_lookup_tokens_token_hash_key" ON "ticket_lookup_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "ticket_lookup_tokens_email_normalized_idx" ON "ticket_lookup_tokens"("email_normalized");

-- CreateIndex
CREATE INDEX "ticket_lookup_tokens_expires_at_idx" ON "ticket_lookup_tokens"("expires_at");
