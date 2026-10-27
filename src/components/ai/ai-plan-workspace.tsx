"use client";

import { useState, useTransition } from "react";
import {
  Sparkles,
  Bot,
  AlertCircle,
  CheckCircle2,
  XCircle,
  CheckCheck,
  Clock,
  Briefcase,
  Wallet,
  FileText,
  Shield,
  Edit2,
  Archive,
  History,
  Check,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  generateAIPlanAction,
  getAIRecommendationAction,
  acceptRecommendationItemAction,
  rejectRecommendationItemAction,
  bulkAcceptRecommendationItemsAction,
  bulkRejectRecommendationItemsAction,
  getRecommendationHistoryAction,
  archiveRecommendationAction,
  RecommendationItemDTO,
} from "@/features/ai/actions";
import { TaskPriority, AIRecommendationItemKind } from "@prisma/client";
import {
  AITaskSuggestion,
  AIVendorSuggestion,
  AIBudgetSuggestion,
  AIFormSuggestion,
} from "@/features/ai/schemas";

interface AIPlanWorkspaceProps {
  eventId: string;
  eventName: string;
  initialDescription: string;
  isLocalProvider: boolean;
  providerName: string;
  initialRecommendation?: ActiveRecommendationData | null;
  initialHistory?: HistoryItem[];
}

interface ActiveRecommendationData {
  id: string;
  eventId: string;
  type?: string;
  summary: string;
  provider: string;
  model: string;
  status: string;
  createdAt: string;
  totalBudgetPaise?: number | null;
  startsAt?: string | null;
  items: RecommendationItemDTO[];
}

interface HistoryItem {
  id: string;
  createdAt: string;
  createdByName: string;
  provider: string;
  model: string;
  status: string;
  totalItems: number;
  acceptedCount: number;
  rejectedCount: number;
  pendingCount: number;
}

const EXAMPLE_PROMPTS = [
  "Corporate tech summit with 200 developers, keynote stage, networking coffee breaks, and sponsor booths.",
  "Traditional wedding with 300 guests, evening reception banquet, stage florals, and professional photography.",
  "College cultural festival with inter-collegiate dance competitions, campus food stalls, and sound equipment.",
  "Birthday celebration with 50 guests, customized theme cake, party games, DJ sound, and catered dinner.",
];

export function AIPlanWorkspace({
  eventId,
  eventName,
  initialDescription,
  isLocalProvider,
  providerName,
  initialRecommendation,
  initialHistory,
}: AIPlanWorkspaceProps) {
  const [description, setDescription] = useState(initialDescription || "");
  const [isGenerating, startGenerating] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // Active Recommendation
  const [recommendation, setRecommendation] = useState<ActiveRecommendationData | null>(
    initialRecommendation || null
  );
  const [loadingRecommendation, setLoadingRecommendation] = useState(false);

  // History
  const [history, setHistory] = useState<HistoryItem[]>(initialHistory || []);
  const [showHistory, setShowHistory] = useState(false);

  // Editing Task item state
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editedTitle, setEditedTitle] = useState("");
  const [editedPriority, setEditedPriority] = useState<TaskPriority>("MEDIUM");

  // Confirmation modal state for bulk actions (>5 items) or budget overwrite
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    onConfirm: () => void;
  } | null>(null);

  // Action pending state
  const [itemActionPending, setItemActionPending] = useState<string | null>(null);

  async function loadRecommendation(id: string) {
    setLoadingRecommendation(true);
    setErrorMessage(null);
    try {
      const res = await getAIRecommendationAction(id);
      if (res.success && res.recommendation) {
        setRecommendation(res.recommendation as ActiveRecommendationData);
      } else {
        setErrorMessage(res.error || "Failed to load plan.");
      }
    } catch {
      setErrorMessage("Network error while loading plan.");
    } finally {
      setLoadingRecommendation(false);
    }
  }

  async function loadHistory() {
    try {
      const res = await getRecommendationHistoryAction(eventId);
      if (res.success && res.history) {
        setHistory(res.history);
      }
    } catch {
      // Ignore background history error
    }
  }

  function handleGenerate() {
    setErrorMessage(null);
    setSuccessNotice(null);

    const trimmed = description.trim();
    if (trimmed.length < 20) {
      setErrorMessage(
        "Please provide at least 20 characters describing your event to generate a tailored plan."
      );
      return;
    }

    startGenerating(async () => {
      try {
        const res = await generateAIPlanAction({
          eventId,
          description: trimmed,
        });

        if (res.success && res.recommendationId) {
          setSuccessNotice("AI plan generated successfully! Review the proposed items below.");
          await loadRecommendation(res.recommendationId);
          await loadHistory();
        } else {
          setErrorMessage(res.error || "Failed to generate plan.");
        }
      } catch {
        setErrorMessage("An unexpected error occurred during generation.");
      }
    });
  }

  // Accept Item
  async function handleAcceptItem(
    item: RecommendationItemDTO,
    overwriteBudgetConfirm: boolean = false
  ) {
    setItemActionPending(item.id);
    setErrorMessage(null);

    try {
      const res = await acceptRecommendationItemAction({
        itemId: item.id,
        editedTitle: editingTaskId === item.id ? editedTitle : undefined,
        editedPriority: editingTaskId === item.id ? editedPriority : undefined,
        overwriteBudgetConfirm,
      });

      if (res.success) {
        // Update local item status
        if (recommendation) {
          setRecommendation({
            ...recommendation,
            items: recommendation.items.map((it) =>
              it.id === item.id ? { ...it, status: "ACCEPTED" as const } : it
            ),
          });
        }
        setEditingTaskId(null);
        await loadHistory();
      } else if (res.requiresConfirmation) {
        // Open confirmation modal for budget overwrite
        setConfirmDialog({
          isOpen: true,
          title: "Overwrite Existing Budget Plan?",
          description:
            res.message || "A budget plan already exists for this category. Overwrite existing plan?",
          onConfirm: () => {
            setConfirmDialog(null);
            handleAcceptItem(item, true);
          },
        });
      } else {
        setErrorMessage(res.error || "Failed to accept item.");
      }
    } catch {
      setErrorMessage("Network error while accepting item.");
    } finally {
      setItemActionPending(null);
    }
  }

  // Reject Item
  async function handleRejectItem(itemId: string) {
    setItemActionPending(itemId);
    setErrorMessage(null);

    try {
      const res = await rejectRecommendationItemAction(itemId);
      if (res.success) {
        if (recommendation) {
          setRecommendation({
            ...recommendation,
            items: recommendation.items.map((it) =>
              it.id === itemId ? { ...it, status: "REJECTED" as const } : it
            ),
          });
        }
        await loadHistory();
      } else {
        setErrorMessage(res.error || "Failed to reject item.");
      }
    } catch {
      setErrorMessage("Network error while rejecting item.");
    } finally {
      setItemActionPending(null);
    }
  }

  // Bulk Actions
  function triggerBulkAccept(kind: AIRecommendationItemKind, count: number) {
    if (count > 5) {
      setConfirmDialog({
        isOpen: true,
        title: `Accept all ${count} ${kind.toLowerCase()} suggestions?`,
        description: `This will create ${count} new ${kind.toLowerCase()} items in your event workspace immediately.`,
        onConfirm: () => {
          setConfirmDialog(null);
          executeBulkAccept(kind);
        },
      });
    } else {
      executeBulkAccept(kind);
    }
  }

  async function executeBulkAccept(kind: AIRecommendationItemKind) {
    if (!recommendation) return;
    setItemActionPending(`bulk-accept-${kind}`);
    try {
      const res = await bulkAcceptRecommendationItemsAction({
        recommendationId: recommendation.id,
        kind,
      });
      if (res.success) {
        await loadRecommendation(recommendation.id);
        await loadHistory();
      } else {
        setErrorMessage(res.error || "Failed to bulk accept items.");
      }
    } catch {
      setErrorMessage("Error during bulk accept.");
    } finally {
      setItemActionPending(null);
    }
  }

  function triggerBulkReject(kind: AIRecommendationItemKind, count: number) {
    if (count > 5) {
      setConfirmDialog({
        isOpen: true,
        title: `Reject all ${count} ${kind.toLowerCase()} suggestions?`,
        description: `This will mark all remaining pending ${kind.toLowerCase()} suggestions as rejected.`,
        onConfirm: () => {
          setConfirmDialog(null);
          executeBulkReject(kind);
        },
      });
    } else {
      executeBulkReject(kind);
    }
  }

  async function executeBulkReject(kind: AIRecommendationItemKind) {
    if (!recommendation) return;
    setItemActionPending(`bulk-reject-${kind}`);
    try {
      const res = await bulkRejectRecommendationItemsAction({
        recommendationId: recommendation.id,
        kind,
      });
      if (res.success) {
        await loadRecommendation(recommendation.id);
        await loadHistory();
      } else {
        setErrorMessage(res.error || "Failed to bulk reject items.");
      }
    } catch {
      setErrorMessage("Error during bulk reject.");
    } finally {
      setItemActionPending(null);
    }
  }

  async function handleArchiveRecommendation(id: string) {
    try {
      const res = await archiveRecommendationAction(id);
      if (res.success) {
        if (recommendation?.id === id) {
          setRecommendation(null);
        }
        await loadHistory();
      }
    } catch {
      // Ignore
    }
  }

  // Filter items by kind
  const taskItems = recommendation?.items.filter((it) => it.kind === "TASK") || [];
  const vendorItems = recommendation?.items.filter((it) => it.kind === "VENDOR") || [];
  const budgetItems = recommendation?.items.filter((it) => it.kind === "BUDGET") || [];
  const formItems = recommendation?.items.filter((it) => it.kind === "FORM") || [];
  const scheduleItems = recommendation?.items.filter((it) => it.kind === "SCHEDULE") || [];

  const pendingTasksCount = taskItems.filter((i) => i.status === "SUGGESTED").length;
  const pendingVendorsCount = vendorItems.filter((i) => i.status === "SUGGESTED").length;
  const pendingBudgetCount = budgetItems.filter((i) => i.status === "SUGGESTED").length;
  const pendingFormsCount = formItems.filter((i) => i.status === "SUGGESTED").length;
  const pendingScheduleCount = scheduleItems.filter((i) => i.status === "SUGGESTED").length;

  return (
    <div className="space-y-8 max-w-5xl">
      {/* 1. Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <Sparkles className="h-6 w-6 text-primary animate-pulse" />
              AI Event Co-Pilot
            </h1>
            <Badge variant="outline" className="text-xs font-mono">
              {providerName === "mock" ? "Mock Provider (Local)" : isLocalProvider ? "Local Ollama" : "Hosted AI"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Describe your event vision for <span className="font-medium text-foreground">{eventName}</span> to automatically generate actionable tasks, vendor categories, budget allocations, and forms.
          </p>
        </div>

        {history.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowHistory(!showHistory)}
            className="self-start sm:self-auto gap-2"
          >
            <History className="h-4 w-4" />
            <span>Plan History ({history.length})</span>
            {showHistory ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </Button>
        )}
      </div>

      {/* 2. Privacy Notice Banner */}
      <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 flex items-start gap-3 text-xs text-foreground">
        <Shield className="h-5 w-5 text-primary shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-primary">Privacy & Data Protection Notice</p>
          <p className="text-muted-foreground leading-relaxed">
            Your event description is sent strictly to the configured AI provider ({isLocalProvider ? "local on-device model" : "external AI service"}).
            Personal attendee data, emails, phone numbers, and payment details are strictly excluded by platform policy. Do not input personal data in descriptions.
          </p>
        </div>
      </div>

      {/* 3. Generation Input Card */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Bot className="h-5 w-5 text-primary" />
            Tell me about your event
          </CardTitle>
          <CardDescription>
            Provide your event vision, guest expectations, timeline, and vibe to generate a cohesive plan.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <textarea
              id="ai-event-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. A 2-day tech summit with 200 software developers, featuring morning keynotes, afternoon technical workshops, sponsor booths, and an evening networking buffet..."
              rows={4}
              maxLength={4000}
              disabled={isGenerating}
              className="w-full rounded-xl border border-input bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 resize-y"
            />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Minimum 20 characters required.</span>
              <span>{description.length} / 4000 characters</span>
            </div>
          </div>

          {/* Prompt Chips */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-muted-foreground block">Example ideas:</span>
            <div className="flex flex-wrap gap-2">
              {EXAMPLE_PROMPTS.map((prompt, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setDescription(prompt)}
                  disabled={isGenerating}
                  className="text-left text-xs px-2.5 py-1.5 rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors text-muted-foreground hover:text-foreground disabled:opacity-50"
                >
                  &ldquo;{prompt.slice(0, 50)}...&rdquo;
                </button>
              ))}
            </div>
          </div>

          {/* Status Alerts */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successNotice && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successNotice}</span>
            </div>
          )}

          <div className="pt-2 flex items-center gap-3">
            <Button
              id="ai-generate-plan-btn"
              onClick={handleGenerate}
              disabled={isGenerating || description.trim().length < 20}
              className="gap-2"
            >
              <Sparkles className="h-4 w-4" />
              {isGenerating ? "Analyzing event facts & generating plan..." : "Generate plan"}
            </Button>

            {isGenerating && (
              <span className="text-xs text-muted-foreground animate-pulse">
                Consulting AI co-pilot (max 30s)...
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 4. Plan History Drawer (if opened) */}
      {showHistory && (
        <Card className="border-border bg-card/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <History className="h-4 w-4 text-primary" />
              Previous AI Recommendations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {history.map((hist) => (
              <div
                key={hist.id}
                className="p-3 rounded-xl border border-border bg-background flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-foreground">
                    Plan from {new Date(hist.createdAt).toLocaleDateString()} at{" "}
                    {new Date(hist.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <div className="flex items-center gap-2 mt-1 text-muted-foreground">
                    <span>By {hist.createdByName}</span>
                    <span>•</span>
                    <Badge variant="outline" className="text-[10px] py-0">
                      {hist.status}
                    </Badge>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right text-[11px] text-muted-foreground">
                    <span className="text-emerald-600 font-semibold">{hist.acceptedCount} accepted</span>,{" "}
                    <span className="text-muted-foreground">{hist.pendingCount} pending</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => loadRecommendation(hist.id)}
                      disabled={loadingRecommendation}
                      className="h-7 text-xs px-2.5"
                    >
                      Inspect
                    </Button>
                    {hist.status !== "ARCHIVED" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleArchiveRecommendation(hist.id)}
                        className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* 5. Loading State for Recommendation */}
      {loadingRecommendation && (
        <div className="p-8 text-center text-sm text-muted-foreground">
          Loading AI recommendation items...
        </div>
      )}

      {/* 6. Active Plan Reviewable Groups */}
      {recommendation && !loadingRecommendation && (
        <div className="space-y-6">
          {/* Template Plan Banner */}
          {recommendation.type === "TEMPLATE" && (
            <div className="p-4 sm:p-5 rounded-xl border border-primary/30 bg-primary/10 flex items-start gap-3">
              <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm sm:text-base font-semibold text-foreground">
                  Apply the template plan: review suggested tasks, vendors, budget and forms
                </h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  These items were generated from your chosen event template. Review each item, edit titles or priority, and click Accept to add them to your event.
                </p>
              </div>
            </div>
          )}

          {/* Strategy Summary Card */}
          <div className="p-4 rounded-xl border border-border bg-card flex items-start gap-3">
            <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-foreground">AI Strategy Summary</h2>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                {recommendation.summary}
              </p>
            </div>
          </div>

          {/* GROUP 1: TASKS */}
          <Card className="border-border">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Clock className="h-4 w-4 text-blue-500" />
                  Proposed Tasks ({taskItems.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  Review timeline milestones and approve items to add them to your task board.
                </CardDescription>
              </div>

              {pendingTasksCount > 0 && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => triggerBulkAccept("TASK", pendingTasksCount)}
                    disabled={itemActionPending !== null}
                    className="h-8 text-xs gap-1"
                  >
                    <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Accept all ({pendingTasksCount})
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => triggerBulkReject("TASK", pendingTasksCount)}
                    disabled={itemActionPending !== null}
                    className="h-8 text-xs text-muted-foreground"
                  >
                    Reject all
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {taskItems.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">No task suggestions in this plan.</p>
              ) : (
                taskItems.map((item) => {
                  const payload = item.payload as unknown as AITaskSuggestion;
                  const isDecided = item.status !== "SUGGESTED";
                  const isEditing = editingTaskId === item.id;

                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border transition-all ${
                        item.status === "ACCEPTED"
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : item.status === "REJECTED"
                          ? "border-border/40 bg-muted/20 opacity-60"
                          : "border-border bg-card"
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1.5 flex-1">
                          {isEditing ? (
                            <div className="space-y-2">
                              <Input
                                value={editedTitle}
                                onChange={(e) => setEditedTitle(e.target.value)}
                                className="h-8 text-xs"
                                maxLength={120}
                              />
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-muted-foreground">Priority:</span>
                                {(["LOW", "MEDIUM", "HIGH"] as TaskPriority[]).map((p) => (
                                  <button
                                    key={p}
                                    type="button"
                                    onClick={() => setEditedPriority(p)}
                                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                      editedPriority === p
                                        ? "bg-primary text-primary-foreground border-primary"
                                        : "border-border text-muted-foreground"
                                    }`}
                                  >
                                    {p}
                                  </button>
                                ))}
                                <Button
                                  size="sm"
                                  onClick={() => handleAcceptItem(item)}
                                  className="h-6 text-xs px-2 ml-auto"
                                >
                                  Save & Accept
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-semibold text-foreground">
                                  {payload.title}
                                </span>
                                <Badge
                                  variant="outline"
                                  className={`text-[10px] py-0 ${
                                    payload.priority === "HIGH"
                                      ? "border-destructive text-destructive"
                                      : payload.priority === "MEDIUM"
                                      ? "border-amber-500 text-amber-600"
                                      : "border-blue-500 text-blue-600"
                                  }`}
                                >
                                  {payload.priority}
                                </Badge>
                                {payload.daysBeforeEvent !== undefined && (
                                  <Badge variant="outline" className="text-[10px] py-0 text-muted-foreground">
                                    {payload.daysBeforeEvent}d before event
                                  </Badge>
                                )}
                                {item.isDuplicate && (
                                  <Badge variant="outline" className="text-[10px] py-0 border-amber-500 text-amber-600">
                                    Similar task exists
                                  </Badge>
                                )}
                              </div>
                              {payload.description && (
                                <p className="text-xs text-muted-foreground">{payload.description}</p>
                              )}
                              {item.deadlineInPast && (
                                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                                  Note: Calculated deadline is in the past; task will be created without deadline.
                                </p>
                              )}
                            </>
                          )}
                        </div>

                        {/* Status / Buttons */}
                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                          {isDecided ? (
                            <Badge
                              variant="outline"
                              className={`text-xs py-1 ${
                                item.status === "ACCEPTED"
                                  ? "border-emerald-500 text-emerald-600"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {item.status === "ACCEPTED" ? (
                                <span className="flex items-center gap-1">
                                  <Check className="h-3 w-3" /> Accepted
                                </span>
                              ) : (
                                "Rejected"
                              )}
                            </Badge>
                          ) : (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setEditingTaskId(item.id);
                                  setEditedTitle(payload.title);
                                  setEditedPriority(payload.priority || "MEDIUM");
                                }}
                                disabled={itemActionPending === item.id}
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleAcceptItem(item)}
                                disabled={itemActionPending === item.id}
                                className="h-7 text-xs px-2.5 text-emerald-600 hover:text-emerald-700"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                Accept
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleRejectItem(item.id)}
                                disabled={itemActionPending === item.id}
                                className="h-7 text-xs px-2 text-muted-foreground hover:text-destructive"
                              >
                                <XCircle className="h-3.5 w-3.5 mr-1" />
                                Reject
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* GROUP 2: VENDORS */}
          <Card className="border-border">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-purple-500" />
                  Recommended Vendor Categories ({vendorItems.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  Creates a POTENTIAL placeholder vendor entry with cost 0 for each accepted category.
                </CardDescription>
              </div>

              {pendingVendorsCount > 0 && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => triggerBulkAccept("VENDOR", pendingVendorsCount)}
                    disabled={itemActionPending !== null}
                    className="h-8 text-xs gap-1"
                  >
                    <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Accept all ({pendingVendorsCount})
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => triggerBulkReject("VENDOR", pendingVendorsCount)}
                    disabled={itemActionPending !== null}
                    className="h-8 text-xs text-muted-foreground"
                  >
                    Reject all
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {vendorItems.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">No vendor suggestions in this plan.</p>
              ) : (
                vendorItems.map((item) => {
                  const payload = item.payload as unknown as AIVendorSuggestion;
                  const isDecided = item.status !== "SUGGESTED";

                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        item.status === "ACCEPTED"
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : item.status === "REJECTED"
                          ? "border-border/40 bg-muted/20 opacity-60"
                          : "border-border bg-card"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-foreground">
                            {payload.serviceType}
                          </span>
                          {item.isDuplicate && (
                            <Badge variant="outline" className="text-[10px] py-0 border-amber-500 text-amber-600">
                              Vendor type exists
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{payload.reason}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                        {isDecided ? (
                          <Badge
                            variant="outline"
                            className={`text-xs py-1 ${
                              item.status === "ACCEPTED"
                                ? "border-emerald-500 text-emerald-600"
                                : "text-muted-foreground"
                            }`}
                          >
                            {item.status === "ACCEPTED" ? "Accepted" : "Rejected"}
                          </Badge>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleAcceptItem(item)}
                              disabled={itemActionPending === item.id}
                              className="h-7 text-xs px-2.5 text-emerald-600 hover:text-emerald-700"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleRejectItem(item.id)}
                              disabled={itemActionPending === item.id}
                              className="h-7 text-xs px-2 text-muted-foreground hover:text-destructive"
                            >
                              <XCircle className="h-3.5 w-3.5 mr-1" />
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* GROUP 3: BUDGET */}
          <Card className="border-border">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-emerald-500" />
                  Budget Percentage Split ({budgetItems.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  Allocates percentage of the total budget to respective categories.
                </CardDescription>
              </div>

              {pendingBudgetCount > 0 && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => triggerBulkAccept("BUDGET", pendingBudgetCount)}
                    disabled={itemActionPending !== null || !recommendation.totalBudgetPaise}
                    className="h-8 text-xs gap-1"
                  >
                    <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Accept all ({pendingBudgetCount})
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => triggerBulkReject("BUDGET", pendingBudgetCount)}
                    disabled={itemActionPending !== null}
                    className="h-8 text-xs text-muted-foreground"
                  >
                    Reject all
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {!recommendation.totalBudgetPaise || recommendation.totalBudgetPaise <= 0 ? (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-600 dark:text-amber-400">
                  This event does not have a total budget configured. Set total budget in Event Settings before applying percentage allocations.
                </div>
              ) : null}

              {budgetItems.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">No budget suggestions in this plan.</p>
              ) : (
                budgetItems.map((item) => {
                  const payload = item.payload as unknown as AIBudgetSuggestion;
                  const isDecided = item.status !== "SUGGESTED";
                  const totalPaise = recommendation.totalBudgetPaise || 0;
                  const approxRupees = Math.round((totalPaise * payload.percent) / 100 / 100);

                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        item.status === "ACCEPTED"
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : item.status === "REJECTED"
                          ? "border-border/40 bg-muted/20 opacity-60"
                          : "border-border bg-card"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-foreground">
                            {payload.category}
                          </span>
                          <Badge variant="outline" className="text-[10px] py-0 font-bold">
                            {payload.percent}%
                          </Badge>
                          {totalPaise > 0 && (
                            <span className="text-xs text-muted-foreground font-mono">
                              (₹{approxRupees.toLocaleString("en-IN")})
                            </span>
                          )}
                          {item.isDuplicate && (
                            <Badge variant="outline" className="text-[10px] py-0 border-amber-500 text-amber-600">
                              Plan exists
                            </Badge>
                          )}
                        </div>
                        {item.duplicateReason && (
                          <p className="text-[11px] text-muted-foreground">{item.duplicateReason}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                        {isDecided ? (
                          <Badge
                            variant="outline"
                            className={`text-xs py-1 ${
                              item.status === "ACCEPTED"
                                ? "border-emerald-500 text-emerald-600"
                                : "text-muted-foreground"
                            }`}
                          >
                            {item.status === "ACCEPTED" ? "Accepted" : "Rejected"}
                          </Badge>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleAcceptItem(item)}
                              disabled={
                                itemActionPending === item.id ||
                                !recommendation.totalBudgetPaise ||
                                recommendation.totalBudgetPaise <= 0
                              }
                              className="h-7 text-xs px-2.5 text-emerald-600 hover:text-emerald-700"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleRejectItem(item.id)}
                              disabled={itemActionPending === item.id}
                              className="h-7 text-xs px-2 text-muted-foreground hover:text-destructive"
                            >
                              <XCircle className="h-3.5 w-3.5 mr-1" />
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* GROUP 4: FORMS */}
          <Card className="border-border">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-4 w-4 text-teal-500" />
                  Recommended Attendee Forms ({formItems.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  Creates a private DRAFT form from the template. Forms are never published automatically.
                </CardDescription>
              </div>

              {pendingFormsCount > 0 && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => triggerBulkAccept("FORM", pendingFormsCount)}
                    disabled={itemActionPending !== null}
                    className="h-8 text-xs gap-1"
                  >
                    <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Accept all ({pendingFormsCount})
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => triggerBulkReject("FORM", pendingFormsCount)}
                    disabled={itemActionPending !== null}
                    className="h-8 text-xs text-muted-foreground"
                  >
                    Reject all
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {formItems.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">No form suggestions in this plan.</p>
              ) : (
                formItems.map((item) => {
                  const payload = item.payload as unknown as AIFormSuggestion;
                  const isDecided = item.status !== "SUGGESTED";

                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        item.status === "ACCEPTED"
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : item.status === "REJECTED"
                          ? "border-border/40 bg-muted/20 opacity-60"
                          : "border-border bg-card"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-foreground">
                            Template: {payload.templateId.replace(/_/g, " ")}
                          </span>
                          <Badge variant="outline" className="text-[10px] py-0">
                            Draft only
                          </Badge>
                          {item.isDuplicate && (
                            <Badge variant="outline" className="text-[10px] py-0 border-amber-500 text-amber-600">
                              Form exists
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{payload.reason}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                        {isDecided ? (
                          <Badge
                            variant="outline"
                            className={`text-xs py-1 ${
                              item.status === "ACCEPTED"
                                ? "border-emerald-500 text-emerald-600"
                                : "text-muted-foreground"
                            }`}
                          >
                            {item.status === "ACCEPTED" ? "Accepted" : "Rejected"}
                          </Badge>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleAcceptItem(item)}
                              disabled={itemActionPending === item.id}
                              className="h-7 text-xs px-2.5 text-emerald-600 hover:text-emerald-700"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleRejectItem(item.id)}
                              disabled={itemActionPending === item.id}
                              className="h-7 text-xs px-2 text-muted-foreground hover:text-destructive"
                            >
                              <XCircle className="h-3.5 w-3.5 mr-1" />
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* GROUP 5: SCHEDULE SKELETON */}
          {scheduleItems.length > 0 && (
            <Card className="border-border">
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Clock className="h-4 w-4 text-purple-500" />
                    Sample Schedule Skeleton ({scheduleItems.length})
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Adds sample agenda milestones relative to your event start time. All session times remain fully editable.
                  </CardDescription>
                </div>

                {pendingScheduleCount > 0 && (
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => triggerBulkAccept("SCHEDULE", pendingScheduleCount)}
                      disabled={itemActionPending !== null}
                      className="h-8 text-xs gap-1"
                    >
                      <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                      Accept all ({pendingScheduleCount})
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => triggerBulkReject("SCHEDULE", pendingScheduleCount)}
                      disabled={itemActionPending !== null}
                      className="h-8 text-xs text-muted-foreground"
                    >
                      Reject all
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                {scheduleItems.map((item) => {
                  const payload = item.payload as Record<string, unknown>;
                  const isDecided = item.status !== "SUGGESTED";
                  const offset = Number(payload.startOffsetMinutes) || 0;
                  const duration = Number(payload.durationMinutes) || 60;

                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                        item.status === "ACCEPTED"
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : item.status === "REJECTED"
                          ? "border-border/40 bg-muted/20 opacity-60"
                          : "border-border bg-card"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-foreground">
                            {String(payload.title || "")}
                          </span>
                          <Badge variant="outline" className="text-[10px] py-0 font-mono">
                            +{offset}m ({duration}m)
                          </Badge>
                          {item.isDuplicate && (
                            <Badge variant="outline" className="text-[10px] py-0 border-amber-500 text-amber-600">
                              Already exists
                            </Badge>
                          )}
                        </div>
                        {payload.description ? (
                          <p className="text-xs text-muted-foreground">{String(payload.description)}</p>
                        ) : null}
                        {item.duplicateReason && (
                          <p className="text-[11px] text-muted-foreground">{item.duplicateReason}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                        {isDecided ? (
                          <Badge
                            variant="outline"
                            className={`text-xs py-1 ${
                              item.status === "ACCEPTED"
                                ? "border-emerald-500 text-emerald-600"
                                : "text-muted-foreground"
                            }`}
                          >
                            {item.status === "ACCEPTED" ? "Accepted" : "Rejected"}
                          </Badge>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleAcceptItem(item)}
                              disabled={itemActionPending === item.id}
                              className="h-7 text-xs px-2.5 text-emerald-600 hover:text-emerald-700"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleRejectItem(item.id)}
                              disabled={itemActionPending === item.id}
                              className="h-7 text-xs px-2 text-muted-foreground hover:text-destructive"
                            >
                              <XCircle className="h-3.5 w-3.5 mr-1" />
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* 7. Generic Confirmation Modal */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-foreground">{confirmDialog.title}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">{confirmDialog.description}</p>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmDialog(null)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={confirmDialog.onConfirm}
                className="text-xs"
              >
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
