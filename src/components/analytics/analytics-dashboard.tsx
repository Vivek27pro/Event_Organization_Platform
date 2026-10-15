"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Lock,
  Ticket,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  EventAnalyticsData,
  getEventAnalyticsAction,
} from "@/features/analytics/actions";
import { AnalyticsDateRange } from "@/features/analytics/calculations";
import { AccessibleBarChart } from "./accessible-bar-chart";

interface AnalyticsDashboardProps {
  initialData: EventAnalyticsData;
}

export function AnalyticsDashboard({ initialData }: AnalyticsDashboardProps) {
  const [data, setData] = useState<EventAnalyticsData>(initialData);
  const [range, setRange] = useState<AnalyticsDateRange>(initialData.range);
  const [loading, setLoading] = useState<boolean>(false);

  async function handleRangeChange(newRange: AnalyticsDateRange) {
    if (newRange === range) return;
    setRange(newRange);
    setLoading(true);
    try {
      const res = await getEventAnalyticsAction(data.eventId, newRange);
      if (res) {
        setData(res);
      }
    } catch {
      // Silently catch
    } finally {
      setLoading(false);
    }
  }

  const { registrations, tickets, forms, tasks, vendorsBudget } = data;

  return (
    <div className="space-y-6">
      {/* Top Header Controls: Range Picker & Timezone */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card border border-border p-4 rounded-xl shadow-xs">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">Event Insights</span>
          <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded font-mono">
            Timezone: {data.timeZoneLabel}
          </span>
        </div>

        {/* Range Buttons */}
        <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1 self-start sm:self-auto">
          <button
            type="button"
            disabled={loading}
            onClick={() => handleRangeChange("7d")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              range === "7d"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Last 7 days
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleRangeChange("30d")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              range === "30d"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Last 30 days
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleRangeChange("all")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              range === "all"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            All time
          </button>
        </div>
      </div>

      {loading && (
        <div className="text-center py-2 text-xs text-muted-foreground animate-pulse">
          Refreshing analytics metrics...
        </div>
      )}

      {/* Grid of Modular Sections */}
      <div className="space-y-6">
        {/* SECTION 1: REGISTRATIONS */}
        {registrations && (
          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                    <Users className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Registrations & Headcount</CardTitle>
                    <CardDescription className="text-xs">
                      Confirmed guest registrations and door attendee volume
                    </CardDescription>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xl font-bold text-foreground">
                    {registrations.totalHeadcount}
                  </span>
                  <p className="text-[11px] text-muted-foreground">Total Headcount</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Capacity Progress Bar if configured */}
              {registrations.maxCapacity ? (
                <div className="space-y-1.5 bg-muted/30 p-3.5 rounded-xl border border-border">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-muted-foreground">Capacity Utilization</span>
                    <span className="text-foreground">
                      {registrations.totalHeadcount} / {registrations.maxCapacity} (
                      {registrations.capacityPercentage}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                    <div
                      style={{ width: `${Math.min(100, registrations.capacityPercentage || 0)}%` }}
                      className={`h-full transition-all duration-500 ${
                        (registrations.capacityPercentage || 0) >= 90
                          ? "bg-amber-500"
                          : "bg-primary"
                      }`}
                    />
                  </div>
                </div>
              ) : null}

              {/* Headcount Daily Chart */}
              <div>
                <p className="text-xs font-semibold text-foreground mb-2">
                  Headcount Trend Over Time
                </p>
                <AccessibleBarChart
                  data={registrations.headcountDaily}
                  title="Guest Registrations"
                  metricLabel="attendees"
                  color="bg-blue-600 dark:bg-blue-500"
                />
              </div>

              {/* Status Breakdown Table */}
              <div className="border border-border rounded-xl overflow-hidden">
                <div className="bg-muted/40 px-4 py-2 text-xs font-semibold text-foreground border-b border-border">
                  Guests by Status
                </div>
                <div className="divide-y divide-border text-xs">
                  {registrations.statusCounts.map((sc) => (
                    <div key={sc.status} className="flex items-center justify-between px-4 py-2.5">
                      <span className="font-medium text-foreground">{sc.status}</span>
                      <div className="flex items-center gap-4 text-muted-foreground">
                        <span>{sc.count} guests</span>
                        <span className="font-semibold text-foreground">
                          {sc.headcount} headcount
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* SECTION 2: TICKETS & CHECK-IN */}
        {tickets && (
          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <Ticket className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Tickets & Check-in</CardTitle>
                    <CardDescription className="text-xs">
                      Tier velocity, orders per day, and door check-in rates
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-right">
                  <div>
                    <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                      {tickets.checkInRatePercent}%
                    </span>
                    <p className="text-[11px] text-muted-foreground">Check-in Rate</p>
                  </div>
                  {tickets.noShowCount !== null && (
                    <div>
                      <span className="text-xl font-bold text-amber-600 dark:text-amber-400">
                        {tickets.noShowCount}
                      </span>
                      <p className="text-[11px] text-muted-foreground">No-shows</p>
                    </div>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Tiers Sold Summary */}
              {tickets.tiers.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {tickets.tiers.map((tier) => (
                    <div
                      key={tier.id}
                      className="p-3.5 rounded-xl border border-border bg-card/60 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-foreground truncate">
                          {tier.name}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {tier.soldCount} / {tier.capacity} sold
                        </Badge>
                      </div>
                      <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                        <div
                          style={{
                            width: `${Math.min(100, Math.round((tier.soldCount / tier.capacity) * 100))}%`,
                          }}
                          className="h-full bg-emerald-500 rounded-full"
                        />
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {tier.remaining} remaining
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Orders Per Day Chart */}
              <div>
                <p className="text-xs font-semibold text-foreground mb-2">Orders Per Day</p>
                <AccessibleBarChart
                  data={tickets.ordersDaily}
                  title="Ticket Orders"
                  metricLabel="orders"
                  color="bg-emerald-600 dark:bg-emerald-500"
                />
              </div>

              {/* Check-in Summary stats */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-muted/30 border border-border text-xs">
                <div>
                  <span className="text-muted-foreground">Checked in: </span>
                  <span className="font-semibold text-foreground">
                    {tickets.checkedInCount} of {tickets.validTicketsCount} valid tickets
                  </span>
                </div>
                {tickets.isEventEnded && (
                  <span className="text-muted-foreground italic">
                    Event completed • No-show tracking finalized
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* SECTION 3: FORMS */}
        {forms && (
          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base">Custom Forms & Feedback</CardTitle>
                  <CardDescription className="text-xs">
                    Response submissions velocity and form counts
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Form counts */}
              {forms.forms.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {forms.forms.map((f) => (
                    <div
                      key={f.id}
                      className="p-3 rounded-xl border border-border bg-card flex items-center justify-between"
                    >
                      <span className="text-xs font-medium text-foreground truncate mr-2">
                        {f.title}
                      </span>
                      <Badge variant="secondary" className="text-xs shrink-0">
                        {f.responsesCount} responses
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground italic">
                  No custom forms published yet.
                </p>
              )}

              {/* Responses Daily Chart */}
              <div>
                <p className="text-xs font-semibold text-foreground mb-2">
                  Form Submissions Over Time
                </p>
                <AccessibleBarChart
                  data={forms.responsesDaily}
                  title="Form Submissions"
                  metricLabel="responses"
                  color="bg-indigo-600 dark:bg-indigo-500"
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* SECTION 4: TASKS */}
        {tasks && (
          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Task Status Snapshot</CardTitle>
                    <CardDescription className="text-xs">
                      Operational pipeline health and overdue task metrics
                    </CardDescription>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xl font-bold text-foreground">{tasks.totalTasks}</span>
                  <p className="text-[11px] text-muted-foreground">Total Tasks</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl border border-border bg-card">
                  <span className="text-xs text-muted-foreground block">To Do</span>
                  <span className="text-lg font-bold text-foreground">
                    {tasks.statusCounts.TODO || 0}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-border bg-card">
                  <span className="text-xs text-muted-foreground block">In Progress</span>
                  <span className="text-lg font-bold text-blue-600 dark:text-blue-400">
                    {tasks.statusCounts.IN_PROGRESS || 0}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-border bg-card">
                  <span className="text-xs text-muted-foreground block">Blocked</span>
                  <span className="text-lg font-bold text-rose-600 dark:text-rose-400">
                    {tasks.statusCounts.BLOCKED || 0}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-border bg-card">
                  <span className="text-xs text-muted-foreground block">Completed</span>
                  <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    {tasks.statusCounts.COMPLETED || 0}
                  </span>
                </div>
              </div>

              {tasks.overdueCount > 0 && (
                <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 flex items-center justify-between text-xs text-destructive">
                  <span className="font-semibold flex items-center gap-1.5">
                    <Clock className="h-4 w-4" />
                    {tasks.overdueCount} task{tasks.overdueCount === 1 ? "" : "s"} past deadline
                  </span>
                  <span>Requires team attention</span>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* SECTION 5: VENDORS & BUDGET */}
        {vendorsBudget && (
          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                  <Wallet className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base">Vendors & Budget Allocation</CardTitle>
                  <CardDescription className="text-xs">
                    Financial breakdown: planned vs spent vs committed
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Financial Summary KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl border border-border bg-card">
                  <span className="text-xs text-muted-foreground block">Total Budget</span>
                  <span className="text-base font-bold text-foreground">
                    ₹{vendorsBudget.budgetSummary.totalBudgetRupees.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-border bg-card">
                  <span className="text-xs text-muted-foreground block">Spent</span>
                  <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                    ₹{vendorsBudget.budgetSummary.spentRupees.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-border bg-card">
                  <span className="text-xs text-muted-foreground block">Committed</span>
                  <span className="text-base font-bold text-amber-600 dark:text-amber-400">
                    ₹{vendorsBudget.budgetSummary.committedRupees.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-border bg-card">
                  <span className="text-xs text-muted-foreground block">Remaining</span>
                  <span className="text-base font-bold text-foreground">
                    ₹{vendorsBudget.budgetSummary.remainingRupees.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              {/* Vendor pipeline badges */}
              <div className="flex flex-wrap items-center gap-2">
                {Object.entries(vendorsBudget.vendorStatusCounts).map(([st, cnt]) => (
                  <Badge key={st} variant="outline" className="text-xs py-1 px-2.5">
                    {st}: {cnt}
                  </Badge>
                ))}
              </div>

              {/* Category Breakdown Table */}
              {vendorsBudget.categories.length > 0 && (
                <div className="border border-border rounded-xl overflow-hidden">
                  <div className="bg-muted/40 px-4 py-2 text-xs font-semibold text-foreground border-b border-border">
                    Category Allocation Breakdown
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-muted/20 border-b border-border text-muted-foreground">
                        <tr>
                          <th className="p-3">Category</th>
                          <th className="p-3 text-right">Planned</th>
                          <th className="p-3 text-right">Spent</th>
                          <th className="p-3 text-right">Committed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {vendorsBudget.categories.map((c) => (
                          <tr key={c.category} className="hover:bg-muted/30">
                            <td className="p-3 font-medium text-foreground">{c.category}</td>
                            <td className="p-3 text-right">
                              ₹{c.plannedRupees.toLocaleString("en-IN")}
                            </td>
                            <td className="p-3 text-right text-emerald-600 dark:text-emerald-400 font-medium">
                              ₹{c.spentRupees.toLocaleString("en-IN")}
                            </td>
                            <td className="p-3 text-right text-amber-600 dark:text-amber-400">
                              ₹{c.committedRupees.toLocaleString("en-IN")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* SECTION 6: REVENUE (Postponed to Phase 6B) */}
        <Card className="border-border bg-muted/20 border-dashed">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-muted text-muted-foreground flex items-center justify-center">
                <CreditCard className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-base text-muted-foreground">Revenue & Payouts</CardTitle>
                <CardDescription className="text-xs">
                  Financial transactions, processing fees, and net settlements
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="p-4 rounded-xl bg-card border border-border flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium text-foreground flex items-center gap-2">
                <Lock className="h-4 w-4 text-muted-foreground" />
                Online payments are not enabled yet
              </span>
              <span>Enabled with Phase 6B payment gateway integration</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
