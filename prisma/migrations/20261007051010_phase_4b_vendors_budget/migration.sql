-- CreateEnum
CREATE TYPE "VendorServiceType" AS ENUM ('PHOTOGRAPHY', 'CATERING', 'DECORATION', 'VENUE', 'DJ_MUSIC', 'SECURITY', 'TRANSPORT', 'PRINTING', 'EQUIPMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "VendorStatus" AS ENUM ('POTENTIAL', 'CONTACTED', 'NEGOTIATING', 'CONFIRMED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "BudgetCategory" AS ENUM ('VENUE', 'FOOD', 'DECORATION', 'ENTERTAINMENT', 'MARKETING', 'STAFF', 'TRANSPORT', 'OTHER');

-- CreateTable
CREATE TABLE "vendors" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "service_type" "VendorServiceType" NOT NULL,
    "custom_service_label" TEXT,
    "contact_name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "cost_paise" INTEGER NOT NULL DEFAULT 0,
    "paid_paise" INTEGER NOT NULL DEFAULT 0,
    "payment_due_date" TIMESTAMP(3),
    "status" "VendorStatus" NOT NULL DEFAULT 'POTENTIAL',
    "budget_category" "BudgetCategory",
    "notes" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vendors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budget_plans" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "category" "BudgetCategory" NOT NULL,
    "planned_paise" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budget_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expenses" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "category" "BudgetCategory" NOT NULL,
    "description" TEXT NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "spent_on" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "vendors_event_id_idx" ON "vendors"("event_id");

-- CreateIndex
CREATE INDEX "vendors_event_id_status_idx" ON "vendors"("event_id", "status");

-- CreateIndex
CREATE INDEX "vendors_created_by_id_idx" ON "vendors"("created_by_id");

-- CreateIndex
CREATE INDEX "budget_plans_event_id_idx" ON "budget_plans"("event_id");

-- CreateIndex
CREATE UNIQUE INDEX "budget_plans_event_id_category_key" ON "budget_plans"("event_id", "category");

-- CreateIndex
CREATE INDEX "expenses_event_id_idx" ON "expenses"("event_id");

-- CreateIndex
CREATE INDEX "expenses_event_id_category_idx" ON "expenses"("event_id", "category");

-- CreateIndex
CREATE INDEX "expenses_created_by_id_idx" ON "expenses"("created_by_id");

-- AddForeignKey
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_plans" ADD CONSTRAINT "budget_plans_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
