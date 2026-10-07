"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  type VendorServiceType,
  type VendorStatus,
  type BudgetCategory,
  rupeesToPaise,
  paiseToRupees,
  MAX_AMOUNT_RUPEES,
} from "@/features/vendors/schemas";
import { createVendorAction, updateVendorAction } from "@/features/vendors/actions";
import { Loader2, AlertCircle, FileText } from "lucide-react";

export interface VendorItem {
  id: string;
  eventId: string;
  name: string;
  serviceType: VendorServiceType;
  customServiceLabel?: string | null;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  costPaise: number;
  paidPaise: number;
  paymentDueDate?: Date | string | null;
  status: VendorStatus;
  budgetCategory?: BudgetCategory | null;
  notes?: string | null;
}

interface VendorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  vendor?: VendorItem | null;
  onSuccess?: () => void;
}

export function VendorDialog({
  open,
  onOpenChange,
  eventId,
  vendor,
  onSuccess,
}: VendorDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        {open && (
          <VendorDialogForm
            key={vendor?.id || "new-vendor"}
            eventId={eventId}
            vendor={vendor}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function VendorDialogForm({
  eventId,
  vendor,
  onClose,
  onSuccess,
}: {
  eventId: string;
  vendor?: VendorItem | null;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const isEditing = Boolean(vendor);

  const [name, setName] = useState(vendor?.name || "");
  const [serviceType, setServiceType] = useState<VendorServiceType>(
    vendor?.serviceType || "PHOTOGRAPHY"
  );
  const [customServiceLabel, setCustomServiceLabel] = useState(
    vendor?.customServiceLabel || ""
  );
  const [contactName, setContactName] = useState(vendor?.contactName || "");
  const [email, setEmail] = useState(vendor?.email || "");
  const [phone, setPhone] = useState(vendor?.phone || "");
  const [costRupees, setCostRupees] = useState(
    vendor ? String(paiseToRupees(vendor.costPaise)) : "0"
  );
  const [paidRupees, setPaidRupees] = useState(
    vendor ? String(paiseToRupees(vendor.paidPaise)) : "0"
  );
  const [paymentDueDate, setPaymentDueDate] = useState(
    vendor?.paymentDueDate
      ? new Date(vendor.paymentDueDate).toISOString().slice(0, 10)
      : ""
  );
  const [status, setStatus] = useState<VendorStatus>(vendor?.status || "POTENTIAL");
  const [budgetCategory, setBudgetCategory] = useState<string>(
    vendor?.budgetCategory || "NONE"
  );
  const [notes, setNotes] = useState(vendor?.notes || "");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const costPaise = rupeesToPaise(costRupees);
    const paidPaise = rupeesToPaise(paidRupees);

    if (costPaise > MAX_AMOUNT_RUPEES * 100) {
      setError("Cost amount cannot exceed ₹1,00,00,000 (1 crore)");
      return;
    }
    if (paidPaise > MAX_AMOUNT_RUPEES * 100) {
      setError("Paid amount cannot exceed ₹1,00,00,000 (1 crore)");
      return;
    }
    if (paidPaise > costPaise) {
      setError("Paid amount cannot exceed total cost");
      return;
    }

    setLoading(true);

    try {
      const payload = {
        eventId,
        name: name.trim(),
        serviceType,
        customServiceLabel: serviceType === "OTHER" ? customServiceLabel.trim() : null,
        contactName: contactName.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        costPaise,
        paidPaise,
        paymentDueDate: paymentDueDate ? new Date(paymentDueDate).toISOString() : null,
        status,
        budgetCategory: budgetCategory !== "NONE" ? (budgetCategory as BudgetCategory) : null,
        notes: notes.trim() || null,
      };

      if (isEditing && vendor) {
        const res = await updateVendorAction({
          ...payload,
          id: vendor.id,
        });
        if (!res.success) {
          setError(res.error || "Failed to update vendor");
          setLoading(false);
          return;
        }
      } else {
        const res = await createVendorAction(payload);
        if (!res.success) {
          setError(res.error || "Failed to create vendor");
          setLoading(false);
          return;
        }
      }

      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{isEditing ? "Edit Vendor" : "Add New Vendor"}</DialogTitle>
        <DialogDescription>
          {isEditing
            ? "Update vendor details, negotiated pricing, and payment records."
            : "Add a service vendor, set costs, track payments, and assign budget categories."}
        </DialogDescription>
      </DialogHeader>

      {error && (
        <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Name */}
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="vendor-name">Vendor Name *</Label>
          <Input
            id="vendor-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Royal Catering & Decor"
            required
            maxLength={100}
          />
        </div>

        {/* Service Type */}
        <div className="space-y-1.5">
          <Label htmlFor="service-type">Service Type *</Label>
          <select
            id="service-type"
            value={serviceType}
            onChange={(e) => setServiceType(e.target.value as VendorServiceType)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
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
        </div>

        {/* Custom Service Label */}
        {serviceType === "OTHER" ? (
          <div className="space-y-1.5">
            <Label htmlFor="custom-label">Specify Service *</Label>
            <Input
              id="custom-label"
              value={customServiceLabel}
              onChange={(e) => setCustomServiceLabel(e.target.value)}
              placeholder="e.g. Floral Stylist"
              required
              maxLength={50}
            />
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="budget-category">Budget Category</Label>
            <select
              id="budget-category"
              value={budgetCategory}
              onChange={(e) => setBudgetCategory(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="NONE">None (Defaults to Other)</option>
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
        )}

        {/* Contact Name */}
        <div className="space-y-1.5">
          <Label htmlFor="contact-name">Contact Person</Label>
          <Input
            id="contact-name"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="e.g. Rahul Sharma"
            maxLength={100}
          />
        </div>

        {/* Status */}
        <div className="space-y-1.5">
          <Label htmlFor="vendor-status">Vendor Status</Label>
          <select
            id="vendor-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as VendorStatus)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="POTENTIAL">Potential</option>
            <option value="CONTACTED">Contacted</option>
            <option value="NEGOTIATING">Negotiating</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        {/* Phone */}
        <div className="space-y-1.5">
          <Label htmlFor="vendor-phone">Phone</Label>
          <Input
            id="vendor-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            maxLength={30}
          />
        </div>

        {/* Email */}
        <div className="space-y-1.5">
          <Label htmlFor="vendor-email">Email</Label>
          <Input
            id="vendor-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="vendor@example.com"
          />
        </div>

        {/* Cost Rupees */}
        <div className="space-y-1.5">
          <Label htmlFor="cost-rupees">Agreed Cost (₹)</Label>
          <Input
            id="cost-rupees"
            type="number"
            min="0"
            step="any"
            value={costRupees}
            onChange={(e) => setCostRupees(e.target.value)}
            placeholder="0"
          />
          <p className="text-[11px] text-muted-foreground">Max ₹1,00,00,000 (1 crore)</p>
        </div>

        {/* Paid Rupees */}
        <div className="space-y-1.5">
          <Label htmlFor="paid-rupees">Amount Paid (₹)</Label>
          <Input
            id="paid-rupees"
            type="number"
            min="0"
            step="any"
            value={paidRupees}
            onChange={(e) => setPaidRupees(e.target.value)}
            placeholder="0"
          />
          <p className="text-[11px] text-muted-foreground">Cannot exceed agreed cost</p>
        </div>

        {/* Payment Due Date */}
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="due-date">Payment Due Date</Label>
          <Input
            id="due-date"
            type="date"
            value={paymentDueDate}
            onChange={(e) => setPaymentDueDate(e.target.value)}
          />
        </div>

        {/* Notes */}
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="vendor-notes">Notes & Scope</Label>
          <Textarea
            id="vendor-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Deliverables, advance payment terms, arrival time..."
            rows={2}
            maxLength={1000}
          />
        </div>

        {/* Phase 5 Notice */}
        <div className="sm:col-span-2 rounded-lg border border-dashed border-border p-3 bg-muted/30 flex items-center gap-2 text-xs text-muted-foreground">
          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span>
            {/* TODO: Contract files and attachments will be added in Phase 5 (Documents) */}
            Quote PDFs and contract file attachments will be enabled in Phase 5 (Documents).
          </span>
        </div>
      </div>

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isEditing ? "Save Changes" : "Add Vendor"}
        </Button>
      </DialogFooter>
    </form>
  );
}
