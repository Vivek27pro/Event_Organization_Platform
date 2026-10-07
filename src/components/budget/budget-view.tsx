"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Wallet,
  Plus,
  Search,
  Pencil,
  Trash2,
  AlertTriangle,
  Calendar,
  CreditCard,
  Layers,
  TrendingUp,
} from "lucide-react";
import {
  type BudgetCategory,
  type VendorStatus,
  ALL_BUDGET_CATEGORIES,
  formatINR,
  calculateBudgetSummary,
} from "@/features/vendors/schemas";
import { ExpenseDialog, type ExpenseItem } from "./expense-dialog";
import { ExpenseDeleteDialog } from "./expense-delete-dialog";
import { BudgetPlanDialog } from "./budget-plan-dialog";
import { TotalBudgetDialog } from "./total-budget-dialog";
import { cn } from "@/lib/utils";

export interface BudgetViewProps {
  eventId: string;
  totalBudgetPaise: number | null;
  budgetPlans: Array<{ id: string; category: BudgetCategory; plannedPaise: number }>;
  vendors: Array<{
    id: string;
    name: string;
    costPaise: number;
    paidPaise: number;
    status: VendorStatus;
    budgetCategory?: BudgetCategory | null;
  }>;
  expenses: ExpenseItem[];
  canManage: boolean;
}

const CATEGORY_NAMES: Record<BudgetCategory, string> = {
  VENUE: "Venue & Facilities",
  FOOD: "Food & Catering",
  DECORATION: "Decoration & Floral",
  ENTERTAINMENT: "Entertainment & Music",
  MARKETING: "Marketing & Invites",
  STAFF: "Staff & Crew",
  TRANSPORT: "Logistics & Transport",
  OTHER: "Miscellaneous & Other",
};

export function BudgetView({
  eventId,
  totalBudgetPaise,
  budgetPlans,
  vendors,
  expenses,
  canManage,
}: BudgetViewProps) {
  // State for expenses search & filtering
  const [expenseSearch, setExpenseSearch] = useState("");
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState<string>("ALL");

  // Modal dialog states
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);

  const [deleteExpenseDialogOpen, setDeleteExpenseDialogOpen] = useState(false);
  const [deletingExpense, setDeletingExpense] = useState<{ id: string; description: string } | null>(null);

  const [planDialogOpen, setPlanDialogOpen] = useState(false);
  const [editingPlanCategory, setEditingPlanCategory] = useState<BudgetCategory | null>(null);
  const [currentEditingPlannedPaise, setCurrentEditingPlannedPaise] = useState<number>(0);

  const [totalBudgetDialogOpen, setTotalBudgetDialogOpen] = useState(false);

  // Pure Budget Summary calculation
  const summary = useMemo(() => {
    return calculateBudgetSummary({
      totalBudgetPaise,
      budgetPlans,
      vendors,
      expenses,
    });
  }, [totalBudgetPaise, budgetPlans, vendors, expenses]);

  // Filtered expenses
  const filteredExpenses = useMemo(() => {
    return expenses
      .filter((exp) => {
        if (expenseSearch.trim()) {
          const q = expenseSearch.toLowerCase();
          const matchDesc = exp.description.toLowerCase().includes(q);
          const matchNotes = exp.notes?.toLowerCase().includes(q) || false;
          if (!matchDesc && !matchNotes) return false;
        }

        if (expenseCategoryFilter !== "ALL" && exp.category !== expenseCategoryFilter) {
          return false;
        }

        return true;
      })
      .sort((a, b) => new Date(b.spentOn).getTime() - new Date(a.spentOn).getTime());
  }, [expenses, expenseSearch, expenseCategoryFilter]);

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Wallet className="h-6 w-6 text-primary" />
            <span>Budget & Financials</span>
          </h2>
          <p className="text-sm text-muted-foreground">
            Track planned category limits, vendor liabilities, and direct out-of-pocket expenses.
          </p>
        </div>

        {canManage && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setTotalBudgetDialogOpen(true)}
            >
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              Edit Total Budget
            </Button>
            <Button
              onClick={() => {
                setEditingExpense(null);
                setExpenseDialogOpen(true);
              }}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Record Expense
            </Button>
          </div>
        )}
      </div>

      {/* SECTION 1: TOTALS & PROGRESS */}
      <div className="space-y-4">
        <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-primary" />
          <span>Overall Financial Overview</span>
        </h3>

        {/* Plan Exceeds Total Warning */}
        {summary.plansExceedTotal && (
          <div className="flex items-center gap-2.5 p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-sm">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <span className="font-semibold">Planning Notice: </span>
              The sum of category plans ({formatINR(summary.totalPlannedPaise)}) exceeds your total event budget ({formatINR(summary.totalBudgetPaise)}).
            </div>
          </div>
        )}

        {/* 4 Metrics Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* Total Budget */}
          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">Total Budget</p>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setTotalBudgetDialogOpen(true)}
                  className="text-xs text-primary hover:underline"
                >
                  Edit
                </button>
              )}
            </div>
            <p className="text-2xl font-bold text-foreground mt-1.5">
              {summary.totalBudgetPaise > 0 ? (
                formatINR(summary.totalBudgetPaise)
              ) : (
                <span className="text-muted-foreground text-lg">Not set</span>
              )}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Planned: {formatINR(summary.totalPlannedPaise)}
            </p>
          </div>

          {/* Spent */}
          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <p className="text-xs font-medium text-muted-foreground">Spent</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1.5">
              {formatINR(summary.spentPaise)}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Expenses + Vendor advances
            </p>
          </div>

          {/* Committed */}
          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <p className="text-xs font-medium text-muted-foreground">Committed</p>
            <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1.5">
              {formatINR(summary.committedPaise)}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Confirmed vendor balance
            </p>
          </div>

          {/* Remaining */}
          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <p className="text-xs font-medium text-muted-foreground">Remaining Budget</p>
            <p
              className={cn(
                "text-2xl font-bold mt-1.5",
                summary.remainingPaise < 0
                  ? "text-destructive"
                  : "text-foreground"
              )}
            >
              {formatINR(summary.remainingPaise)}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {summary.isOverBudget
                ? "Over budget"
                : summary.totalBudgetPaise > 0
                ? `${summary.percentUsed}% utilized`
                : "No ceiling set"}
            </p>
          </div>
        </div>

        {/* Overall Progress Bar */}
        {summary.totalBudgetPaise > 0 && (
          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">
                Budget Utilization ({formatINR(summary.spentPaise + summary.committedPaise)} of {formatINR(summary.totalBudgetPaise)})
              </span>
              <span
                className={cn(
                  "font-semibold",
                  summary.isOverBudget
                    ? "text-destructive"
                    : summary.isNearLimit
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-muted-foreground"
                )}
              >
                {summary.percentUsed}%
              </span>
            </div>

            <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  summary.isOverBudget
                    ? "bg-destructive"
                    : summary.isNearLimit
                    ? "bg-amber-500"
                    : "bg-primary"
                )}
                style={{ width: `${Math.min(100, Math.max(0, summary.percentUsed))}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* SECTION 2: CATEGORY BUDGET ALLOCATION TABLE */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
            <Layers className="h-4 w-4 text-primary" />
            <span>Category Budget Breakdown</span>
          </h3>
          <p className="text-xs text-muted-foreground hidden sm:block">
            Vendors without a category automatically pool into Miscellaneous & Other
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/40 text-xs font-semibold text-muted-foreground border-b border-border">
                <tr>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Planned</th>
                  <th className="py-3 px-4">Spent</th>
                  <th className="py-3 px-4">Committed</th>
                  <th className="py-3 px-4">Remaining</th>
                  <th className="py-3 px-4 w-44">Utilization</th>
                  {canManage && <th className="py-3 px-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {ALL_BUDGET_CATEGORIES.map((cat) => {
                  const item = summary.categories[cat];
                  const utilized = item.spentPaise + item.committedPaise;

                  return (
                    <tr key={cat} className="hover:bg-muted/20 transition-colors">
                      {/* Name */}
                      <td className="py-3.5 px-4 font-semibold text-foreground">
                        {CATEGORY_NAMES[cat]}
                      </td>

                      {/* Planned */}
                      <td className="py-3.5 px-4 font-medium text-foreground">
                        {item.plannedPaise > 0 ? (
                          formatINR(item.plannedPaise)
                        ) : (
                          <span className="text-muted-foreground/60 text-xs">₹0</span>
                        )}
                      </td>

                      {/* Spent */}
                      <td className="py-3.5 px-4 text-emerald-600 dark:text-emerald-400 font-medium">
                        {formatINR(item.spentPaise)}
                      </td>

                      {/* Committed */}
                      <td className="py-3.5 px-4 text-blue-600 dark:text-blue-400 font-medium">
                        {formatINR(item.committedPaise)}
                      </td>

                      {/* Remaining */}
                      <td className="py-3.5 px-4">
                        <span
                          className={cn(
                            "font-semibold",
                            item.remainingPaise < 0
                              ? "text-destructive"
                              : "text-foreground"
                          )}
                        >
                          {formatINR(item.remainingPaise)}
                        </span>
                      </td>

                      {/* Utilization Bar */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                            <span>{formatINR(utilized)}</span>
                            <span
                              className={cn(
                                "font-medium",
                                item.isOverBudget
                                  ? "text-destructive"
                                  : item.isNearLimit
                                  ? "text-amber-600 dark:text-amber-400"
                                  : ""
                              )}
                            >
                              {item.percentUsed}%
                            </span>
                          </div>
                          <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all duration-300",
                                item.isOverBudget
                                  ? "bg-destructive"
                                  : item.isNearLimit
                                  ? "bg-amber-500"
                                  : "bg-primary"
                              )}
                              style={{
                                width: `${Math.min(100, Math.max(0, item.percentUsed))}%`,
                              }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Action */}
                      {canManage && (
                        <td className="py-3.5 px-4 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs gap-1"
                            onClick={() => {
                              setEditingPlanCategory(cat);
                              setCurrentEditingPlannedPaise(item.plannedPaise);
                              setPlanDialogOpen(true);
                            }}
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Set Budget</span>
                          </Button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* SECTION 3: EXPENSES LIST */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-primary" />
              <span>Out-of-Pocket Expenses</span>
            </h3>
            <p className="text-xs text-muted-foreground">
              Direct purchases, permits, consumables, and misc costs logged for this event.
            </p>
          </div>

          {canManage && (
            <Button
              size="sm"
              onClick={() => {
                setEditingExpense(null);
                setExpenseDialogOpen(true);
              }}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Record Expense
            </Button>
          )}
        </div>

        {/* Expenses Search and Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={expenseSearch}
              onChange={(e) => setExpenseSearch(e.target.value)}
              placeholder="Search expenses by description or notes..."
              className="pl-9"
            />
          </div>

          <select
            value={expenseCategoryFilter}
            onChange={(e) => setExpenseCategoryFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring sm:w-[180px]"
          >
            <option value="ALL">All Categories</option>
            <option value="VENUE">Venue</option>
            <option value="FOOD">Food & Beverage</option>
            <option value="DECORATION">Decoration</option>
            <option value="ENTERTAINMENT">Entertainment</option>
            <option value="MARKETING">Marketing</option>
            <option value="STAFF">Staff</option>
            <option value="TRANSPORT">Transport</option>
            <option value="OTHER">Other</option>
          </select>
        </div>

        {/* Expenses Table */}
        {filteredExpenses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-8 text-center bg-card/40">
            <CreditCard className="mx-auto h-8 w-8 text-muted-foreground/60" />
            <h4 className="mt-2 text-sm font-semibold text-foreground">
              {expenses.length === 0 ? "No expenses recorded yet" : "No matching expenses"}
            </h4>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              {expenses.length === 0
                ? "Keep track of day-of cash spending, taxi fares, printing, or decor purchases."
                : "Try adjusting your search keywords or category filter."}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/40 text-xs font-semibold text-muted-foreground border-b border-border">
                  <tr>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Date Spent</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Notes</th>
                    {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredExpenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-muted/20 transition-colors">
                      <td className="py-3 px-4 font-semibold text-foreground">
                        {exp.description}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant="outline" className="text-xs font-normal">
                          {CATEGORY_NAMES[exp.category]}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5" />
                          <span>
                            {new Date(exp.spentOn).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold text-foreground">
                        {formatINR(exp.amountPaise)}
                      </td>
                      <td className="py-3 px-4 text-xs text-muted-foreground max-w-xs truncate">
                        {exp.notes || "—"}
                      </td>
                      {canManage && (
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-foreground"
                              onClick={() => {
                                setEditingExpense(exp);
                                setExpenseDialogOpen(true);
                              }}
                              title="Edit expense"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              onClick={() => {
                                setDeletingExpense({ id: exp.id, description: exp.description });
                                setDeleteExpenseDialogOpen(true);
                              }}
                              title="Delete expense"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Dialogs */}
      <ExpenseDialog
        open={expenseDialogOpen}
        onOpenChange={setExpenseDialogOpen}
        eventId={eventId}
        expense={editingExpense}
      />

      <ExpenseDeleteDialog
        open={deleteExpenseDialogOpen}
        onOpenChange={setDeleteExpenseDialogOpen}
        eventId={eventId}
        expenseId={deletingExpense?.id || null}
        description={deletingExpense?.description || null}
      />

      <BudgetPlanDialog
        open={planDialogOpen}
        onOpenChange={setPlanDialogOpen}
        eventId={eventId}
        category={editingPlanCategory}
        currentPlannedPaise={currentEditingPlannedPaise}
      />

      <TotalBudgetDialog
        open={totalBudgetDialogOpen}
        onOpenChange={setTotalBudgetDialogOpen}
        eventId={eventId}
        currentBudgetPaise={totalBudgetPaise}
      />
    </div>
  );
}
