import { z } from "zod";

export const vendorServiceTypeEnum = z.enum([
  "PHOTOGRAPHY",
  "CATERING",
  "DECORATION",
  "VENUE",
  "DJ_MUSIC",
  "SECURITY",
  "TRANSPORT",
  "PRINTING",
  "EQUIPMENT",
  "OTHER",
]);

export type VendorServiceType = z.infer<typeof vendorServiceTypeEnum>;

export const vendorStatusEnum = z.enum([
  "POTENTIAL",
  "CONTACTED",
  "NEGOTIATING",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
]);

export type VendorStatus = z.infer<typeof vendorStatusEnum>;

export const budgetCategoryEnum = z.enum([
  "VENUE",
  "FOOD",
  "DECORATION",
  "ENTERTAINMENT",
  "MARKETING",
  "STAFF",
  "TRANSPORT",
  "OTHER",
]);

export type BudgetCategory = z.infer<typeof budgetCategoryEnum>;

export const ALL_BUDGET_CATEGORIES: BudgetCategory[] = [
  "VENUE",
  "FOOD",
  "DECORATION",
  "ENTERTAINMENT",
  "MARKETING",
  "STAFF",
  "TRANSPORT",
  "OTHER",
];

export const vendorPaymentStatusEnum = z.enum([
  "NO_COST",
  "UNPAID",
  "PARTIAL",
  "PAID",
]);

export type VendorPaymentStatus = z.infer<typeof vendorPaymentStatusEnum>;

// ₹1 crore = ₹1,00,00,000 = 1,000,000,000 paise (fits within Postgres 32-bit signed Int max of 2,147,483,647)
export const MAX_AMOUNT_RUPEES = 10_000_000;
export const MAX_AMOUNT_PAISE = 1_000_000_000;

/**
 * Pure function to convert Rupee input (number or string) to integer paise.
 * Avoids IEEE 754 floating point inaccuracies.
 */
export function rupeesToPaise(val: number | string | null | undefined): number {
  if (val === null || val === undefined) return 0;
  if (typeof val === "number") {
    if (isNaN(val) || !isFinite(val)) return 0;
    return Math.round(val * 100);
  }
  const clean = val.replace(/,/g, "").trim();
  if (!clean) return 0;
  const num = parseFloat(clean);
  if (isNaN(num) || !isFinite(num)) return 0;
  return Math.round(num * 100);
}

/**
 * Pure function to convert integer paise to Rupee number.
 */
export function paiseToRupees(paise: number | null | undefined): number {
  if (!paise || isNaN(paise)) return 0;
  return Math.round(paise) / 100;
}

/**
 * Formats integer paise into INR currency display (e.g. ₹1,25,000).
 */
export function formatINR(paise: number | null | undefined): string {
  if (paise === null || paise === undefined || isNaN(paise)) {
    return "₹0";
  }
  const rupees = paise / 100;
  const isFractional = paise % 100 !== 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: isFractional ? 2 : 0,
    minimumFractionDigits: isFractional ? 2 : 0,
  }).format(rupees);
}

/**
 * Pure function to compute vendor payment status based on costPaise and paidPaise.
 * - NO_COST: cost === 0
 * - UNPAID: cost > 0 and paid === 0
 * - PARTIAL: cost > 0 and 0 < paid < cost
 * - PAID: cost > 0 and paid >= cost
 */
export function calculateVendorPaymentStatus(
  costPaise: number,
  paidPaise: number
): VendorPaymentStatus {
  if (costPaise <= 0) {
    return "NO_COST";
  }
  if (paidPaise <= 0) {
    return "UNPAID";
  }
  if (paidPaise < costPaise) {
    return "PARTIAL";
  }
  return "PAID";
}

/**
 * Checks if a vendor's payment is overdue.
 * Payment is overdue if:
 * - vendor is not CANCELLED
 * - costPaise > 0
 * - paidPaise < costPaise (not fully paid)
 * - paymentDueDate is in the past (< now)
 */
export function isVendorPaymentOverdue(
  vendor: {
    status: VendorStatus | string;
    costPaise: number;
    paidPaise: number;
    paymentDueDate?: Date | string | null;
  },
  now: Date = new Date()
): boolean {
  if (vendor.status === "CANCELLED") return false;
  if (vendor.costPaise <= 0) return false;
  if (vendor.paidPaise >= vendor.costPaise) return false;
  if (!vendor.paymentDueDate) return false;

  const dueDate = new Date(vendor.paymentDueDate);
  if (isNaN(dueDate.getTime())) return false;

  return dueDate.getTime() < now.getTime();
}

/**
 * Checks if a vendor's payment is due soon (within N days from now, e.g. 3 days).
 */
export function isVendorPaymentDueSoon(
  vendor: {
    status: VendorStatus | string;
    costPaise: number;
    paidPaise: number;
    paymentDueDate?: Date | string | null;
  },
  now: Date = new Date(),
  days: number = 3
): boolean {
  if (vendor.status === "CANCELLED") return false;
  if (vendor.costPaise <= 0) return false;
  if (vendor.paidPaise >= vendor.costPaise) return false;
  if (!vendor.paymentDueDate) return false;

  const dueDate = new Date(vendor.paymentDueDate);
  if (isNaN(dueDate.getTime())) return false;

  const cutoff = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  return dueDate.getTime() >= now.getTime() && dueDate.getTime() <= cutoff.getTime();
}

export interface CategoryBudgetSummary {
  category: BudgetCategory;
  plannedPaise: number;
  spentPaise: number;
  committedPaise: number;
  remainingPaise: number;
  percentUsed: number; // (spent + committed) / planned * 100
  isOverBudget: boolean;
  isNearLimit: boolean; // >= 90%
}

export interface OverallBudgetSummary {
  totalBudgetPaise: number;
  totalPlannedPaise: number;
  spentPaise: number;
  committedPaise: number;
  remainingPaise: number;
  percentUsed: number;
  isOverBudget: boolean;
  isNearLimit: boolean;
  plansExceedTotal: boolean;
  categories: Record<BudgetCategory, CategoryBudgetSummary>;
}

/**
 * Pure function to calculate comprehensive budget metrics:
 * spent = sum(expenses) + sum(vendor.paidPaise) (CANCELLED vendors included only if paidPaise > 0)
 * committed = for vendors CONFIRMED or COMPLETED: max(costPaise - paidPaise, 0)
 * remaining = planned (or total budget) - spent - committed
 * Vendors without a category count under "OTHER".
 */
export function calculateBudgetSummary(params: {
  totalBudgetPaise?: number | null;
  budgetPlans?: Array<{ category: BudgetCategory | string; plannedPaise: number }>;
  vendors?: Array<{
    costPaise: number;
    paidPaise: number;
    status: VendorStatus | string;
    budgetCategory?: BudgetCategory | string | null;
  }>;
  expenses?: Array<{
    category: BudgetCategory | string;
    amountPaise: number;
  }>;
}): OverallBudgetSummary {
  const totalBudgetPaise = Math.max(0, params.totalBudgetPaise || 0);

  // Initialize categories record
  const categoryMap: Record<BudgetCategory, CategoryBudgetSummary> = {} as Record<
    BudgetCategory,
    CategoryBudgetSummary
  >;

  for (const cat of ALL_BUDGET_CATEGORIES) {
    categoryMap[cat] = {
      category: cat,
      plannedPaise: 0,
      spentPaise: 0,
      committedPaise: 0,
      remainingPaise: 0,
      percentUsed: 0,
      isOverBudget: false,
      isNearLimit: false,
    };
  }

  // Populate planned from budgetPlans
  let totalPlannedPaise = 0;
  if (params.budgetPlans) {
    for (const plan of params.budgetPlans) {
      const cat = plan.category as BudgetCategory;
      if (categoryMap[cat]) {
        const planned = Math.max(0, plan.plannedPaise || 0);
        categoryMap[cat].plannedPaise = planned;
        totalPlannedPaise += planned;
      }
    }
  }

  let totalExpensesPaise = 0;
  let totalVendorPaidPaise = 0;
  let totalCommittedPaise = 0;

  // Add expenses
  if (params.expenses) {
    for (const exp of params.expenses) {
      const cat = (exp.category as BudgetCategory) || "OTHER";
      const target = categoryMap[cat] || categoryMap.OTHER;
      const amt = Math.max(0, exp.amountPaise || 0);
      target.spentPaise += amt;
      totalExpensesPaise += amt;
    }
  }

  // Add vendors
  if (params.vendors) {
    for (const v of params.vendors) {
      const cat = (v.budgetCategory as BudgetCategory) || "OTHER";
      const target = categoryMap[cat] || categoryMap.OTHER;
      const cost = Math.max(0, v.costPaise || 0);
      const paid = Math.max(0, v.paidPaise || 0);
      const status = v.status as VendorStatus;

      // Spent: vendor paidPaise (cancelled included only if money was paid)
      if (status === "CANCELLED") {
        if (paid > 0) {
          target.spentPaise += paid;
          totalVendorPaidPaise += paid;
        }
      } else {
        target.spentPaise += paid;
        totalVendorPaidPaise += paid;

        // Committed: for CONFIRMED or COMPLETED: max(cost - paid, 0)
        if (status === "CONFIRMED" || status === "COMPLETED") {
          const committed = Math.max(cost - paid, 0);
          target.committedPaise += committed;
          totalCommittedPaise += committed;
        }
      }
    }
  }

  // Finalize each category
  for (const cat of ALL_BUDGET_CATEGORIES) {
    const item = categoryMap[cat];
    item.remainingPaise = item.plannedPaise - item.spentPaise - item.committedPaise;
    const utilized = item.spentPaise + item.committedPaise;
    if (item.plannedPaise > 0) {
      item.percentUsed = Math.round((utilized / item.plannedPaise) * 100);
      item.isOverBudget = utilized > item.plannedPaise;
      item.isNearLimit = utilized >= item.plannedPaise * 0.9 && !item.isOverBudget;
    } else {
      item.percentUsed = utilized > 0 ? 100 : 0;
      item.isOverBudget = utilized > 0;
      item.isNearLimit = false;
    }
  }

  const totalSpentPaise = totalExpensesPaise + totalVendorPaidPaise;
  const overallUtilized = totalSpentPaise + totalCommittedPaise;
  const remainingPaise = totalBudgetPaise - overallUtilized;
  const percentUsed =
    totalBudgetPaise > 0 ? Math.round((overallUtilized / totalBudgetPaise) * 100) : 0;
  const isOverBudget = totalBudgetPaise > 0 && overallUtilized > totalBudgetPaise;
  const isNearLimit =
    totalBudgetPaise > 0 &&
    overallUtilized >= totalBudgetPaise * 0.9 &&
    !isOverBudget;
  const plansExceedTotal =
    totalBudgetPaise > 0 && totalPlannedPaise > totalBudgetPaise;

  return {
    totalBudgetPaise,
    totalPlannedPaise,
    spentPaise: totalSpentPaise,
    committedPaise: totalCommittedPaise,
    remainingPaise,
    percentUsed,
    isOverBudget,
    isNearLimit,
    plansExceedTotal,
    categories: categoryMap,
  };
}

/**
 * Zod schemas for vendor mutations
 */
export const vendorCreateSchema = z
  .object({
    eventId: z.string().min(1, "Event ID is required"),
    name: z.string().trim().min(1, "Vendor name is required").max(100, "Name cannot exceed 100 characters"),
    serviceType: vendorServiceTypeEnum,
    customServiceLabel: z
      .string()
      .trim()
      .max(50, "Custom service label cannot exceed 50 characters")
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    contactName: z
      .string()
      .trim()
      .max(100, "Contact name cannot exceed 100 characters")
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    email: z
      .string()
      .trim()
      .email("Invalid email address")
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    phone: z
      .string()
      .trim()
      .max(30, "Phone cannot exceed 30 characters")
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    costPaise: z.coerce
      .number()
      .int("Cost must be an integer in paise")
      .min(0, "Cost cannot be negative")
      .max(MAX_AMOUNT_PAISE, "Amount cannot exceed ₹1,00,00,000 (1 crore)")
      .default(0),
    paidPaise: z.coerce
      .number()
      .int("Paid amount must be an integer in paise")
      .min(0, "Paid amount cannot be negative")
      .max(MAX_AMOUNT_PAISE, "Amount cannot exceed ₹1,00,00,000 (1 crore)")
      .default(0),
    paymentDueDate: z
      .string()
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    status: vendorStatusEnum.default("POTENTIAL"),
    budgetCategory: budgetCategoryEnum.optional().nullable(),
    notes: z
      .string()
      .trim()
      .max(1000, "Notes cannot exceed 1000 characters")
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
  })
  .refine((data) => data.paidPaise <= data.costPaise, {
    message: "Paid amount cannot exceed total cost",
    path: ["paidPaise"],
  });

export type VendorCreateInput = z.infer<typeof vendorCreateSchema>;

export const vendorUpdateSchema = z
  .object({
    id: z.string().min(1, "Vendor ID is required"),
    eventId: z.string().min(1, "Event ID is required"),
    name: z.string().trim().min(1, "Vendor name is required").max(100, "Name cannot exceed 100 characters"),
    serviceType: vendorServiceTypeEnum,
    customServiceLabel: z
      .string()
      .trim()
      .max(50, "Custom service label cannot exceed 50 characters")
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    contactName: z
      .string()
      .trim()
      .max(100, "Contact name cannot exceed 100 characters")
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    email: z
      .string()
      .trim()
      .email("Invalid email address")
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    phone: z
      .string()
      .trim()
      .max(30, "Phone cannot exceed 30 characters")
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    costPaise: z.coerce
      .number()
      .int("Cost must be an integer in paise")
      .min(0, "Cost cannot be negative")
      .max(MAX_AMOUNT_PAISE, "Amount cannot exceed ₹1,00,00,000 (1 crore)")
      .default(0),
    paidPaise: z.coerce
      .number()
      .int("Paid amount must be an integer in paise")
      .min(0, "Paid amount cannot be negative")
      .max(MAX_AMOUNT_PAISE, "Amount cannot exceed ₹1,00,00,000 (1 crore)")
      .default(0),
    paymentDueDate: z
      .string()
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    status: vendorStatusEnum.default("POTENTIAL"),
    budgetCategory: budgetCategoryEnum.optional().nullable(),
    notes: z
      .string()
      .trim()
      .max(1000, "Notes cannot exceed 1000 characters")
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
  })
  .refine((data) => data.paidPaise <= data.costPaise, {
    message: "Paid amount cannot exceed total cost",
    path: ["paidPaise"],
  });

export type VendorUpdateInput = z.infer<typeof vendorUpdateSchema>;

export const vendorStatusUpdateSchema = z.object({
  id: z.string().min(1, "Vendor ID is required"),
  eventId: z.string().min(1, "Event ID is required"),
  status: vendorStatusEnum,
});

export const expenseCreateSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  category: budgetCategoryEnum,
  description: z.string().trim().min(1, "Description is required").max(200, "Description cannot exceed 200 characters"),
  amountPaise: z.coerce
    .number()
    .int("Amount must be an integer in paise")
    .min(1, "Amount must be at least ₹0.01")
    .max(MAX_AMOUNT_PAISE, "Amount cannot exceed ₹1,00,00,000 (1 crore)"),
  spentOn: z.string().min(1, "Date spent on is required"),
  notes: z
    .string()
    .trim()
    .max(1000, "Notes cannot exceed 1000 characters")
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
});

export type ExpenseCreateInput = z.infer<typeof expenseCreateSchema>;

export const expenseUpdateSchema = z.object({
  id: z.string().min(1, "Expense ID is required"),
  eventId: z.string().min(1, "Event ID is required"),
  category: budgetCategoryEnum,
  description: z.string().trim().min(1, "Description is required").max(200, "Description cannot exceed 200 characters"),
  amountPaise: z.coerce
    .number()
    .int("Amount must be an integer in paise")
    .min(1, "Amount must be at least ₹0.01")
    .max(MAX_AMOUNT_PAISE, "Amount cannot exceed ₹1,00,00,000 (1 crore)"),
  spentOn: z.string().min(1, "Date spent on is required"),
  notes: z
    .string()
    .trim()
    .max(1000, "Notes cannot exceed 1000 characters")
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
});

export type ExpenseUpdateInput = z.infer<typeof expenseUpdateSchema>;

export const budgetPlanUpdateSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  category: budgetCategoryEnum,
  plannedPaise: z.coerce
    .number()
    .int("Planned amount must be an integer in paise")
    .min(0, "Planned amount cannot be negative")
    .max(MAX_AMOUNT_PAISE, "Amount cannot exceed ₹1,00,00,000 (1 crore)"),
});

export type BudgetPlanUpdateInput = z.infer<typeof budgetPlanUpdateSchema>;

export const eventBudgetUpdateSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  totalBudgetPaise: z.coerce
    .number()
    .int("Total budget must be an integer in paise")
    .min(0, "Total budget cannot be negative")
    .max(MAX_AMOUNT_PAISE, "Amount cannot exceed ₹1,00,00,000 (1 crore)")
    .optional()
    .nullable(),
});

export type EventBudgetUpdateInput = z.infer<typeof eventBudgetUpdateSchema>;
