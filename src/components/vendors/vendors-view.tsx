"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Store,
  Plus,
  Search,
  Pencil,
  Trash2,
  Calendar,
  AlertTriangle,
  Phone,
  Mail,
  User,
  Files,
} from "lucide-react";
import {
  type VendorServiceType,
  type VendorStatus,
  type VendorPaymentStatus,
  formatINR,
  calculateVendorPaymentStatus,
  isVendorPaymentOverdue,
} from "@/features/vendors/schemas";
import { updateVendorStatusAction } from "@/features/vendors/actions";
import { VendorDialog, type VendorItem } from "./vendor-dialog";
import { VendorDeleteDialog } from "./vendor-delete-dialog";

interface VendorsViewProps {
  eventId: string;
  initialVendors: VendorItem[];
  canManage: boolean;
  canViewDocuments?: boolean;
}

const SERVICE_LABELS: Record<VendorServiceType, string> = {
  PHOTOGRAPHY: "Photography",
  CATERING: "Catering",
  DECORATION: "Decoration",
  VENUE: "Venue",
  DJ_MUSIC: "DJ & Music",
  SECURITY: "Security",
  TRANSPORT: "Transport",
  PRINTING: "Printing",
  EQUIPMENT: "Equipment",
  OTHER: "Other",
};

export function VendorsView({
  eventId,
  initialVendors,
  canManage,
  canViewDocuments = false,
}: VendorsViewProps) {
  const [vendors] = useState<VendorItem[]>(initialVendors);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [serviceFilter, setServiceFilter] = useState<string>("ALL");
  const [paymentFilter, setPaymentFilter] = useState<string>("ALL");

  // Dialog states
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<VendorItem | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingVendor, setDeletingVendor] = useState<{ id: string; name: string } | null>(null);

  // Summary Metrics Bar
  const summary = useMemo(() => {
    let totalCostConfirmedCompleted = 0;
    let totalPaid = 0;
    let totalStillToPay = 0;

    const countsByStatus: Record<VendorStatus, number> = {
      POTENTIAL: 0,
      CONTACTED: 0,
      NEGOTIATING: 0,
      CONFIRMED: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };

    for (const v of vendors) {
      if (v.status in countsByStatus) {
        countsByStatus[v.status]++;
      }

      totalPaid += v.paidPaise;

      if (v.status === "CONFIRMED" || v.status === "COMPLETED") {
        totalCostConfirmedCompleted += v.costPaise;
        totalStillToPay += Math.max(0, v.costPaise - v.paidPaise);
      }
    }

    return {
      totalVendors: vendors.length,
      countsByStatus,
      totalCostConfirmedCompleted,
      totalPaid,
      totalStillToPay,
    };
  }, [vendors]);

  // Filtered list
  const filteredVendors = useMemo(() => {
    return vendors.filter((v) => {
      // Search
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchesName = v.name.toLowerCase().includes(q);
        const matchesContact = v.contactName?.toLowerCase().includes(q) || false;
        const matchesService = (v.customServiceLabel || SERVICE_LABELS[v.serviceType])
          .toLowerCase()
          .includes(q);
        if (!matchesName && !matchesContact && !matchesService) return false;
      }

      // Status
      if (statusFilter !== "ALL" && v.status !== statusFilter) {
        return false;
      }

      // Service
      if (serviceFilter !== "ALL" && v.serviceType !== serviceFilter) {
        return false;
      }

      // Payment Status
      if (paymentFilter !== "ALL") {
        const pStatus = calculateVendorPaymentStatus(v.costPaise, v.paidPaise);
        if (pStatus !== paymentFilter) return false;
      }

      return true;
    });
  }, [vendors, search, statusFilter, serviceFilter, paymentFilter]);

  async function handleStatusChange(vendorId: string, newStatus: VendorStatus) {
    if (!canManage) return;
    await updateVendorStatusAction(vendorId, eventId, newStatus);
  }

  function getStatusBadge(status: VendorStatus) {
    switch (status) {
      case "POTENTIAL":
        return <Badge variant="outline" className="text-muted-foreground border-muted-foreground/30">Potential</Badge>;
      case "CONTACTED":
        return <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/20">Contacted</Badge>;
      case "NEGOTIATING":
        return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/20">Negotiating</Badge>;
      case "CONFIRMED":
        return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20 font-semibold">Confirmed</Badge>;
      case "COMPLETED":
        return <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/20 font-semibold">Completed</Badge>;
      case "CANCELLED":
        return <Badge variant="secondary" className="text-muted-foreground line-through">Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  }

  function getPaymentBadge(status: VendorPaymentStatus) {
    switch (status) {
      case "NO_COST":
        return <Badge variant="outline" className="text-xs text-muted-foreground">No cost set</Badge>;
      case "UNPAID":
        return <Badge className="text-xs bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/20">Unpaid</Badge>;
      case "PARTIAL":
        return <Badge className="text-xs bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/20">Partial</Badge>;
      case "PAID":
        return <Badge className="text-xs bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 font-semibold">Fully Paid</Badge>;
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Header & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Store className="h-6 w-6 text-primary" />
            <span>Vendors & Partners</span>
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage event service providers, track negotiated pricing, and monitor payment schedules.
          </p>
        </div>

        {canManage && (
          <Button
            onClick={() => {
              setEditingVendor(null);
              setDialogOpen(true);
            }}
            className="shrink-0"
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Vendor
          </Button>
        )}
      </div>

      {/* Summary Metrics Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <p className="text-xs font-medium text-muted-foreground">Confirmed & Completed</p>
          <p className="text-xl sm:text-2xl font-bold text-foreground mt-1">
            {formatINR(summary.totalCostConfirmedCompleted)}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {summary.countsByStatus.CONFIRMED + summary.countsByStatus.COMPLETED} active vendors
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <p className="text-xs font-medium text-muted-foreground">Total Paid Out</p>
          <p className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {formatINR(summary.totalPaid)}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">Disbursed to date</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <p className="text-xs font-medium text-muted-foreground">Committed / Remaining</p>
          <p className="text-xl sm:text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
            {formatINR(summary.totalStillToPay)}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">Still to pay active vendors</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <p className="text-xs font-medium text-muted-foreground">Vendor Pipeline</p>
          <div className="flex items-center gap-1.5 flex-wrap mt-1">
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-muted">
              {summary.countsByStatus.POTENTIAL} pot.
            </span>
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300">
              {summary.countsByStatus.CONTACTED} cont.
            </span>
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
              {summary.countsByStatus.NEGOTIATING} neg.
            </span>
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              {summary.countsByStatus.CONFIRMED} conf.
            </span>
          </div>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vendors by name, contact, or service..."
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="ALL">All Status</option>
            <option value="POTENTIAL">Potential</option>
            <option value="CONTACTED">Contacted</option>
            <option value="NEGOTIATING">Negotiating</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          {/* Service Filter */}
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="ALL">All Services</option>
            <option value="PHOTOGRAPHY">Photography</option>
            <option value="CATERING">Catering</option>
            <option value="DECORATION">Decoration</option>
            <option value="VENUE">Venue</option>
            <option value="DJ_MUSIC">DJ & Music</option>
            <option value="SECURITY">Security</option>
            <option value="TRANSPORT">Transport</option>
            <option value="PRINTING">Printing</option>
            <option value="EQUIPMENT">Equipment</option>
            <option value="OTHER">Other</option>
          </select>

          {/* Payment Filter */}
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="ALL">All Payment</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PARTIAL">Partial</option>
            <option value="PAID">Fully Paid</option>
            <option value="NO_COST">No Cost Set</option>
          </select>
        </div>
      </div>

      {/* Vendors Table / Cards */}
      {filteredVendors.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center bg-card/40">
          <Store className="mx-auto h-12 w-12 text-muted-foreground/60" />
          <h3 className="mt-4 text-base font-semibold text-foreground">
            {vendors.length === 0 ? "No vendors yet" : "No vendors match your search"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground max-w-sm mx-auto">
            {vendors.length === 0
              ? "Start building your team by adding catering, photography, venues, and audio-visual suppliers."
              : "Try adjusting your filters or search keywords."}
          </p>
          {canManage && vendors.length === 0 && (
            <Button
              onClick={() => {
                setEditingVendor(null);
                setDialogOpen(true);
              }}
              className="mt-6"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add First Vendor
            </Button>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/40 text-xs font-semibold text-muted-foreground border-b border-border">
                <tr>
                  <th className="py-3 px-4">Vendor & Service</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Agreed Cost</th>
                  <th className="py-3 px-4">Amount Paid</th>
                  <th className="py-3 px-4">Payment Schedule</th>
                  {canViewDocuments && <th className="py-3 px-4">Documents</th>}
                  {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredVendors.map((vendor) => {
                  const paymentStatus = calculateVendorPaymentStatus(
                    vendor.costPaise,
                    vendor.paidPaise
                  );
                  const isOverdue = isVendorPaymentOverdue(vendor);

                  return (
                    <tr
                      key={vendor.id}
                      className="hover:bg-muted/20 transition-colors"
                    >
                      {/* Name & Service */}
                      <td className="py-3.5 px-4 font-medium text-foreground">
                        <div className="font-semibold text-foreground">{vendor.name}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {vendor.serviceType === "OTHER" && vendor.customServiceLabel
                            ? vendor.customServiceLabel
                            : SERVICE_LABELS[vendor.serviceType]}
                          {vendor.budgetCategory && (
                            <span className="ml-2 px-1.5 py-0.2 rounded bg-muted text-[10px] uppercase font-mono">
                              {vendor.budgetCategory}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="py-3.5 px-4 text-xs text-muted-foreground">
                        {vendor.contactName && (
                          <div className="flex items-center gap-1 font-medium text-foreground">
                            <User className="h-3 w-3 text-muted-foreground" />
                            <span>{vendor.contactName}</span>
                          </div>
                        )}
                        {vendor.phone && (
                          <div className="flex items-center gap-1 mt-0.5">
                            <Phone className="h-3 w-3 text-muted-foreground" />
                            <span>{vendor.phone}</span>
                          </div>
                        )}
                        {vendor.email && (
                          <div className="flex items-center gap-1 mt-0.5">
                            <Mail className="h-3 w-3 text-muted-foreground" />
                            <span>{vendor.email}</span>
                          </div>
                        )}
                        {!vendor.contactName && !vendor.phone && !vendor.email && (
                          <span className="text-muted-foreground/60">—</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        {canManage ? (
                          <select
                            value={vendor.status}
                            onChange={(e) =>
                              handleStatusChange(vendor.id, e.target.value as VendorStatus)
                            }
                            className="h-7 rounded-md border border-input bg-background px-2 text-xs font-medium shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          >
                            <option value="POTENTIAL">Potential</option>
                            <option value="CONTACTED">Contacted</option>
                            <option value="NEGOTIATING">Negotiating</option>
                            <option value="CONFIRMED">Confirmed</option>
                            <option value="COMPLETED">Completed</option>
                            <option value="CANCELLED">Cancelled</option>
                          </select>
                        ) : (
                          getStatusBadge(vendor.status)
                        )}
                      </td>

                      {/* Cost */}
                      <td className="py-3.5 px-4 font-semibold text-foreground">
                        {vendor.costPaise > 0 ? (
                          formatINR(vendor.costPaise)
                        ) : (
                          <span className="text-muted-foreground text-xs">₹0</span>
                        )}
                      </td>

                      {/* Paid & Status */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground">
                            {formatINR(vendor.paidPaise)}
                          </span>
                          {getPaymentBadge(paymentStatus)}
                        </div>
                      </td>

                      {/* Payment Schedule & Overdue */}
                      <td className="py-3.5 px-4 text-xs">
                        {vendor.paymentDueDate ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1 text-muted-foreground">
                              <Calendar className="h-3.5 w-3.5" />
                              <span>
                                {new Date(vendor.paymentDueDate).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </span>
                            </div>
                            {isOverdue && (
                              <Badge className="bg-destructive/15 text-destructive border-destructive/20 text-[10px] font-semibold flex items-center gap-1 w-fit">
                                <AlertTriangle className="h-2.5 w-2.5" />
                                Payment overdue
                              </Badge>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground/60">—</span>
                        )}
                      </td>

                      {/* Documents link */}
                      {canViewDocuments && (
                        <td className="py-3.5 px-4 text-xs">
                          <Link
                            href={`/dashboard/events/${eventId}/documents?vendorId=${vendor.id}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-muted/60 hover:bg-muted text-foreground font-medium transition-colors border border-border/50 hover:border-border"
                            title={`View documents for ${vendor.name}`}
                          >
                            <Files className="h-3.5 w-3.5 text-primary" />
                            <span>
                              {vendor._count?.documents ?? 0} file
                              {(vendor._count?.documents ?? 0) === 1 ? "" : "s"}
                            </span>
                          </Link>
                        </td>
                      )}

                      {/* Actions */}
                      {canManage && (
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              onClick={() => {
                                setEditingVendor(vendor);
                                setDialogOpen(true);
                              }}
                              title="Edit vendor"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={() => {
                                setDeletingVendor({ id: vendor.id, name: vendor.name });
                                setDeleteDialogOpen(true);
                              }}
                              title="Delete vendor"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dialogs */}
      <VendorDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        eventId={eventId}
        vendor={editingVendor}
      />

      <VendorDeleteDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        vendorId={deletingVendor?.id || null}
        vendorName={deletingVendor?.name || null}
        eventId={eventId}
      />
    </div>
  );
}
