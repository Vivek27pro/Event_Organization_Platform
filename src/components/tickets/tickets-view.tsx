"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  TicketTypeDialog,
  TicketTypeData,
} from "./ticket-type-dialog";
import { DeleteTicketTypeDialog } from "./delete-ticket-type-dialog";
import { formatTicketPrice, isSaleWindowOpen } from "@/features/tickets/validation";
import {
  Ticket,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  Users,
  ShoppingBag,
  Clock,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Filter,
} from "lucide-react";

export interface TicketTypeWithStats extends TicketTypeData {
  ordersCount: number;
  soldCount: number;
}

export interface OrderRowData {
  id: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string | null;
  status: string;
  totalPaise: number;
  createdAt: string | Date;
  ticketsCount: number;
  itemsSummary: string;
  ticketTypeIds: string[];
}

interface TicketsViewProps {
  eventId: string;
  eventName: string;
  paymentType: "FREE" | "PAID";
  maxCapacity: number | null;
  canManageTickets: boolean;
  ticketTypes: TicketTypeWithStats[];
  orders: OrderRowData[];
}

export function TicketsView({
  eventId,
  paymentType,
  maxCapacity,
  canManageTickets,
  ticketTypes,
  orders,
}: TicketsViewProps) {
  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTicketType, setEditingTicketType] = useState<TicketTypeWithStats | null>(null);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingTicketType, setDeletingTicketType] = useState<TicketTypeWithStats | null>(null);

  // Orders filters and pagination
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTicketTypeId, setSelectedTicketTypeId] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 50;

  // Capacity calculation
  const totalActiveQuantity = useMemo(() => {
    return ticketTypes
      .filter((t) => t.isActive)
      .reduce((sum, t) => sum + t.quantityTotal, 0);
  }, [ticketTypes]);

  const totalSold = useMemo(() => {
    return ticketTypes.reduce((sum, t) => sum + (t.soldCount || 0), 0);
  }, [ticketTypes]);

  const capacityWarning = Boolean(
    maxCapacity && maxCapacity > 0 && totalActiveQuantity > maxCapacity
  );

  // Filtered orders
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchesSearch =
        searchQuery.trim() === "" ||
        order.buyerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        order.buyerEmail.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesType =
        selectedTicketTypeId === "all" ||
        order.ticketTypeIds.includes(selectedTicketTypeId);

      return matchesSearch && matchesType;
    });
  }, [orders, searchQuery, selectedTicketTypeId]);

  const totalPages = Math.ceil(filteredOrders.length / pageSize) || 1;
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, currentPage, pageSize]);

  function handleOpenCreate() {
    setEditingTicketType(null);
    setDialogOpen(true);
  }

  function handleOpenEdit(tt: TicketTypeWithStats) {
    setEditingTicketType(tt);
    setDialogOpen(true);
  }

  function handleOpenDelete(tt: TicketTypeWithStats) {
    setDeletingTicketType(tt);
    setDeleteDialogOpen(true);
  }

  return (
    <div className="space-y-8">
      {/* Capacity warning banner */}
      {capacityWarning && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-200 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm">
            <p className="font-semibold">
              Total Active Ticket Quantity Exceeds Event Capacity
            </p>
            <p className="text-xs text-amber-800/90 dark:text-amber-300/90">
              Active ticket tiers offer <strong>{totalActiveQuantity} total tickets</strong>, but
              the event max capacity is set to <strong>{maxCapacity} attendees</strong>. You may
              want to adjust individual tier quantities or event capacity in Event Settings.
            </p>
          </div>
        </div>
      )}

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase flex items-center justify-between">
              <span>Tickets Sold</span>
              <Ticket className="h-4 w-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {totalSold}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Across {ticketTypes.length} ticket {ticketTypes.length === 1 ? "type" : "types"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase flex items-center justify-between">
              <span>Active Allocation</span>
              <Users className="h-4 w-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {totalActiveQuantity}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {maxCapacity ? `of ${maxCapacity} max capacity` : "No capacity ceiling set"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase flex items-center justify-between">
              <span>Total Orders</span>
              <ShoppingBag className="h-4 w-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {orders.length}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {orders.filter((o) => o.status === "COMPLETED").length} completed
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 bg-card/60 backdrop-blur-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase flex items-center justify-between">
              <span>Payment Type</span>
              <CheckCircle2 className="h-4 w-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {paymentType === "FREE" ? "Free Only" : "Paid Event"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {paymentType === "FREE" ? "All tickets are ₹0" : "Phase 6A Free tiers active"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Ticket Types Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Ticket Types
            </h2>
            <p className="text-xs text-muted-foreground">
              Manage ticket pricing, quantities, sale windows, and attendee benefits.
            </p>
          </div>

          {canManageTickets && (
            <Button onClick={handleOpenCreate} size="sm" className="gap-1.5 shadow-xs">
              <Plus className="h-4 w-4" />
              <span>Add Ticket Type</span>
            </Button>
          )}
        </div>

        {ticketTypes.length === 0 ? (
          <div className="text-center py-12 px-4 rounded-xl border border-dashed border-border bg-card/40 backdrop-blur-xs space-y-3">
            <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
              <Ticket className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-semibold text-foreground">No ticket types yet</p>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                Create free admission passes or tiered registrations so attendees can register on your public event page.
              </p>
            </div>
            {canManageTickets && (
              <Button onClick={handleOpenCreate} size="sm" className="gap-1.5">
                <Plus className="h-4 w-4" />
                <span>Create Ticket Type</span>
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ticketTypes.map((tt) => {
              const remaining = Math.max(0, tt.quantityTotal - (tt.soldCount || 0));
              const isSoldOut = remaining === 0;
              const windowCheck = isSaleWindowOpen({
                saleStartsAt: tt.saleStartsAt,
                saleEndsAt: tt.saleEndsAt,
              });

              const benefitsList = Array.isArray(tt.benefits)
                ? (tt.benefits as string[])
                : [];

              return (
                <Card
                  key={tt.id}
                  className={`border-border/80 bg-card/60 backdrop-blur-xs flex flex-col justify-between transition-all ${
                    !tt.isActive ? "opacity-60" : ""
                  }`}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <CardTitle className="text-base font-bold text-foreground">
                          {tt.name}
                        </CardTitle>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={tt.pricePaise === 0 ? "secondary" : "default"}
                            className="text-xs font-semibold"
                          >
                            {formatTicketPrice(tt.pricePaise)}
                          </Badge>
                          <Badge
                            variant={tt.isActive ? "outline" : "secondary"}
                            className="text-[10px]"
                          >
                            {tt.isActive ? "Active" : "Inactive"}
                          </Badge>
                          {isSoldOut ? (
                            <Badge variant="destructive" className="text-[10px]">
                              Sold Out
                            </Badge>
                          ) : null}
                        </div>
                      </div>

                      {canManageTickets && (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            onClick={() => handleOpenEdit(tt)}
                            title="Edit ticket type"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => handleOpenDelete(tt)}
                            title="Delete or deactivate"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>

                    {tt.description && (
                      <CardDescription className="text-xs line-clamp-2 pt-1">
                        {tt.description}
                      </CardDescription>
                    )}
                  </CardHeader>

                  <CardContent className="space-y-3 pt-0">
                    {/* Stock Progress */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          Sold: <strong className="text-foreground">{tt.soldCount || 0}</strong>
                        </span>
                        <span className="text-muted-foreground">
                          Remaining: <strong className="text-foreground">{remaining}</strong> / {tt.quantityTotal}
                        </span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isSoldOut ? "bg-destructive" : "bg-primary"
                          }`}
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(((tt.soldCount || 0) / tt.quantityTotal) * 100)
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Sale Window Indicator */}
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5 text-muted-foreground/80 shrink-0" />
                      {windowCheck.isOpen ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          Sales open
                        </span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">
                          {windowCheck.reason || "Sales closed"}
                        </span>
                      )}
                    </div>

                    {/* Benefits Preview */}
                    {benefitsList.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-border/50">
                        <p className="text-[10px] font-semibold text-muted-foreground uppercase">
                          Benefits
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {benefitsList.slice(0, 3).map((b, idx) => (
                            <span
                              key={idx}
                              className="inline-block px-1.5 py-0.5 rounded bg-muted/70 text-[10px] text-foreground"
                            >
                              ✓ {b}
                            </span>
                          ))}
                          {benefitsList.length > 3 && (
                            <span className="text-[10px] text-muted-foreground">
                              +{benefitsList.length - 3} more
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Orders List Section */}
      <div className="space-y-4 pt-6 border-t border-border">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Attendee Orders
            </h2>
            <p className="text-xs text-muted-foreground">
              Verified orders and tickets claimed by attendees.
            </p>
          </div>

          {/* Search & Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative min-w-[200px]">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by buyer name or email..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-8 text-xs h-9"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
              <select
                value={selectedTicketTypeId}
                onChange={(e) => {
                  setSelectedTicketTypeId(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 px-2.5 rounded-md border border-input bg-background text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
              >
                <option value="all">All Ticket Types</option>
                {ticketTypes.map((tt) => (
                  <option key={tt.id} value={tt.id}>
                    {tt.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="text-center py-10 px-4 rounded-xl border border-dashed border-border bg-card/40 backdrop-blur-xs space-y-2">
            <ShoppingBag className="h-8 w-8 text-muted-foreground mx-auto" />
            <p className="text-sm font-semibold text-foreground">
              {searchQuery || selectedTicketTypeId !== "all"
                ? "No orders match your filter criteria"
                : "No orders placed yet"}
            </p>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              {searchQuery || selectedTicketTypeId !== "all"
                ? "Try clearing search filters."
                : "Attendee registrations made on your public event page will appear here."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl border border-border bg-card/60 backdrop-blur-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/50 border-b border-border text-muted-foreground uppercase font-semibold text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Buyer Name</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Tickets & Tiers</th>
                      <th className="px-4 py-3">Total</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3 font-semibold text-foreground whitespace-nowrap">
                          {order.buyerName}
                        </td>
                        <td className="px-4 py-3 font-mono text-muted-foreground whitespace-nowrap">
                          {order.buyerEmail}
                        </td>
                        <td className="px-4 py-3 text-foreground whitespace-nowrap">
                          <span className="font-medium">{order.itemsSummary}</span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-foreground whitespace-nowrap">
                          {formatTicketPrice(order.totalPaise)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Badge
                            variant={
                              order.status === "COMPLETED"
                                ? "outline"
                                : "secondary"
                            }
                            className={
                              order.status === "COMPLETED"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[10px]"
                                : "text-[10px]"
                            }
                          >
                            {order.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                          {new Date(order.createdAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between text-xs text-muted-foreground pt-2">
                <span>
                  Showing {(currentPage - 1) * pageSize + 1} to{" "}
                  {Math.min(currentPage * pageSize, filteredOrders.length)} of{" "}
                  {filteredOrders.length} orders
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="h-8 px-2.5"
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Previous
                  </Button>
                  <span className="px-2 font-medium text-foreground">
                    Page {currentPage} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="h-8 px-2.5"
                  >
                    Next
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Dialogs */}
      <TicketTypeDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        eventId={eventId}
        paymentType={paymentType}
        ticketType={editingTicketType}
      />

      {deletingTicketType && (
        <DeleteTicketTypeDialog
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          ticketTypeId={deletingTicketType.id}
          ticketTypeName={deletingTicketType.name}
          eventId={eventId}
          ordersCount={deletingTicketType.ordersCount}
          isActive={deletingTicketType.isActive}
        />
      )}
    </div>
  );
}
