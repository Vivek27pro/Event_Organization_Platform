"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ClipboardCheck,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  ChevronDown,
  ChevronUp,
  History,
  Wrench,
  Calendar,
  ExternalLink,
  Check,
  RotateCcw,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  ReadinessFacts,
  ReadinessEvaluationResult,
  EvaluatedReadinessCheck,
} from "@/features/readiness/types";
import { TimelineResult, GeneratedMilestone } from "@/features/timeline/types";
import {
  calculateEventReadinessAction,
  generateFixItemsAction,
  generateTimelineMilestoneTasksAction,
  getReadinessHistoryAction,
} from "@/features/readiness/actions";
import { explainReadinessAction } from "@/features/readiness/explain";
import {
  acceptRecommendationItemAction,
  bulkAcceptRecommendationItemsAction,
} from "@/features/ai/actions";
import { TaskPriority } from "@prisma/client";

interface ReadinessHistoryItem {
  id: string;
  score: number | null;
  passedCount: number;
  applicableCount: number;
  createdAt: string;
  createdByName: string;
}

interface ReadinessWorkspaceProps {
  eventId: string;
  eventName: string;
  initialFacts: ReadinessFacts;
  initialResult: ReadinessEvaluationResult;
  initialTimeline: TimelineResult;
  initialLatestSnapshot: {
    id: string;
    score: number | null;
    passedCount: number;
    applicableCount: number;
    createdAt: string;
  } | null;
  initialScoreDiff: number | null;
  initialHistory: ReadinessHistoryItem[];
  isAIConfigured: boolean;
}

export function ReadinessWorkspace(props: ReadinessWorkspaceProps) {
  const {
    eventId,
    eventName,
    initialResult,
    initialTimeline,
    initialScoreDiff,
    initialHistory,
    isAIConfigured,
  } = props;
  const [result, setResult] = useState<ReadinessEvaluationResult>(initialResult);
  const [timeline] = useState<TimelineResult>(initialTimeline);
  const [scoreDiff, setScoreDiff] = useState<number | null>(initialScoreDiff);
  const [history, setHistory] = useState<ReadinessHistoryItem[]>(initialHistory);
  const [showHistory, setShowHistory] = useState(false);
  const [showPassed, setShowPassed] = useState(false);

  const [isChecking, startChecking] = useTransition();
  const [isExplaining, startExplaining] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // AI Explain tips map: checkId -> tip
  const [aiTips, setAiTips] = useState<Record<string, string>>({});

  // Fix Review Modal State
  const [activeFixModal, setActiveFixModal] = useState<{
    checkId: string;
    actionLabel: string;
    recommendationId: string;
    items: Array<{
      id: string;
      kind: string;
      payload: Record<string, unknown>;
      selected: boolean;
      editedTitle: string;
      editedPriority: TaskPriority;
      isDuplicate: boolean;
      duplicateReason?: string;
      deadlineInPast?: boolean;
    }>;
  } | null>(null);

  const [fixPending, setFixPending] = useState(false);

  // Timeline Tasks Creation Modal State
  const [activeTimelineModal, setActiveTimelineModal] = useState<{
    milestoneTitle: string;
    recommendationId: string;
    items: Array<{
      id: string;
      title: string;
      priority: TaskPriority;
      deadline: string | null;
      selected: boolean;
      isDuplicate: boolean;
      duplicateReason?: string;
    }>;
  } | null>(null);

  const [timelinePending, setTimelinePending] = useState(false);

  // Confirmation Modal
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    onConfirm: () => void;
  } | null>(null);

  // 1. Calculate / Refresh Readiness
  function handleRunCheck() {
    setErrorMessage(null);
    setSuccessNotice(null);

    startChecking(async () => {
      try {
        const res = await calculateEventReadinessAction(eventId);
        if (res.success && res.result) {
          setResult(res.result);
          setScoreDiff(res.scoreDiff ?? null);
          setSuccessNotice("Readiness check completed successfully!");

          // Refresh history
          const histRes = await getReadinessHistoryAction(eventId);
          if (histRes.success && histRes.history) {
            setHistory(histRes.history);
          }
        } else {
          setErrorMessage(res.error || "Failed to calculate readiness.");
        }
      } catch {
        setErrorMessage("Network error while running readiness check.");
      }
    });
  }

  // 2. AI Explain Missing Items
  function handleExplain() {
    setErrorMessage(null);
    setSuccessNotice(null);

    if (result.missingChecks.length === 0) {
      setErrorMessage("All checks are passed! No missing items to explain.");
      return;
    }

    startExplaining(async () => {
      try {
        const res = await explainReadinessAction({
          eventId,
          failedChecks: result.missingChecks.map((c) => ({
            id: c.id,
            label: c.label,
          })),
        });

        if (res.success && res.tips) {
          setAiTips(res.tips);
          setSuccessNotice("AI suggestions loaded for missing items.");
        } else {
          setErrorMessage(res.error || "Failed to generate AI guidance.");
        }
      } catch {
        setErrorMessage("Error communicating with AI service.");
      }
    });
  }

  // 3. Initiate Fix Flow for a Check
  async function handleOpenFix(check: EvaluatedReadinessCheck) {
    setErrorMessage(null);
    setFixPending(true);

    try {
      const res = await generateFixItemsAction({
        eventId,
        checkId: check.id,
      });

      if (res.success && res.items && res.recommendationId) {
        setActiveFixModal({
          checkId: check.id,
          actionLabel: res.actionLabel || "Apply Fix",
          recommendationId: res.recommendationId,
          items: res.items.map((it) => {
            const payload = it.payload as Record<string, unknown>;
            return {
              id: it.id,
              kind: it.kind,
              payload,
              // If duplicate, uncheck by default
              selected: !it.isDuplicate,
              editedTitle: (payload.title as string) || "",
              editedPriority: (payload.priority as TaskPriority) || "MEDIUM",
              isDuplicate: it.isDuplicate,
              duplicateReason: it.duplicateReason,
              deadlineInPast: it.deadlineInPast,
            };
          }),
        });
      } else {
        setErrorMessage(res.error || "Failed to generate fix items.");
      }
    } catch {
      setErrorMessage("Error preparing fix suggestions.");
    } finally {
      setFixPending(false);
    }
  }

  // 4. Submit Selected Fix Items
  function handleConfirmCreateFixItems() {
    if (!activeFixModal) return;

    const selectedItems = activeFixModal.items.filter((it) => it.selected);
    if (selectedItems.length === 0) {
      setErrorMessage("Please select at least one item to create.");
      return;
    }

    if (selectedItems.length > 5) {
      setConfirmDialog({
        isOpen: true,
        title: `Create ${selectedItems.length} items?`,
        description: `This will create ${selectedItems.length} new items in your event workspace.`,
        onConfirm: () => {
          setConfirmDialog(null);
          executeCreateFixItems(selectedItems);
        },
      });
    } else {
      executeCreateFixItems(selectedItems);
    }
  }

  async function executeCreateFixItems(
    selectedItems: NonNullable<typeof activeFixModal>["items"]
  ) {
    if (!activeFixModal) return;
    setFixPending(true);
    setErrorMessage(null);

    let createdCount = 0;
    try {
      for (const it of selectedItems) {
        const res = await acceptRecommendationItemAction({
          itemId: it.id,
          editedTitle: it.kind === "TASK" ? it.editedTitle : undefined,
          editedPriority: it.kind === "TASK" ? it.editedPriority : undefined,
        });
        if (res.success) {
          createdCount++;
        }
      }

      setSuccessNotice(`Successfully created ${createdCount} item(s)!`);
      setActiveFixModal(null);
      // Re-run readiness check to show updated score
      handleRunCheck();
    } catch {
      setErrorMessage("Failed to create selected items.");
    } finally {
      setFixPending(false);
    }
  }

  // 5. Initiate Timeline Task Creation Modal
  async function handleOpenTimelineMilestone(milestone: GeneratedMilestone) {
    setErrorMessage(null);
    setTimelinePending(true);

    try {
      const res = await generateTimelineMilestoneTasksAction({
        eventId,
        milestoneDaysBefore: milestone.daysBefore,
      });

      if (res.success && res.items && res.recommendationId) {
        setActiveTimelineModal({
          milestoneTitle: milestone.title,
          recommendationId: res.recommendationId,
          items: res.items.map((it) => {
            const payload = it.payload as Record<string, unknown>;
            return {
              id: it.id,
              title: (payload.title as string) || "",
              priority: (payload.priority as TaskPriority) || "MEDIUM",
              deadline: (payload.deadline as string) || null,
              selected: !it.isDuplicate,
              isDuplicate: it.isDuplicate,
              duplicateReason: it.duplicateReason,
            };
          }),
        });
      } else {
        setErrorMessage(res.error || "No tasks available to create.");
      }
    } catch {
      setErrorMessage("Failed to prepare milestone tasks.");
    } finally {
      setTimelinePending(false);
    }
  }

  // 6. Submit Selected Timeline Tasks
  function handleConfirmCreateTimelineTasks() {
    if (!activeTimelineModal) return;

    const selected = activeTimelineModal.items.filter((i) => i.selected);
    if (selected.length === 0) {
      setErrorMessage("Please select at least one task to create.");
      return;
    }

    if (selected.length > 5) {
      setConfirmDialog({
        isOpen: true,
        title: `Create ${selected.length} milestone tasks?`,
        description: `This will create ${selected.length} tasks scheduled with milestone deadlines.`,
        onConfirm: () => {
          setConfirmDialog(null);
          executeCreateTimelineTasks(selected);
        },
      });
    } else {
      executeCreateTimelineTasks(selected);
    }
  }

  async function executeCreateTimelineTasks(
    selected: NonNullable<typeof activeTimelineModal>["items"]
  ) {
    if (!activeTimelineModal) return;
    setTimelinePending(true);
    setErrorMessage(null);

    let createdCount = 0;
    try {
      for (const it of selected) {
        const res = await acceptRecommendationItemAction({
          itemId: it.id,
        });
        if (res.success) {
          createdCount++;
        }
      }

      setSuccessNotice(`Successfully created ${createdCount} milestone task(s)!`);
      setActiveTimelineModal(null);
      handleRunCheck();
    } catch {
      setErrorMessage("Failed to create timeline tasks.");
    } finally {
      setTimelinePending(false);
    }
  }

  // 7. Create All Future Timeline Tasks
  function handleCreateAllRemainingTimelineTasks() {
    const unpassedMilestones = timeline.milestones.filter((m) => !m.isPassed);
    const totalTasks = unpassedMilestones.reduce((acc, m) => acc + m.tasks.length, 0);

    if (totalTasks === 0) {
      setErrorMessage("No upcoming milestone tasks to create.");
      return;
    }

    setConfirmDialog({
      isOpen: true,
      title: `Create all ${totalTasks} upcoming milestone tasks?`,
      description: "This will schedule tasks across all future milestones up to event day.",
      onConfirm: async () => {
        setConfirmDialog(null);
        setTimelinePending(true);
        setErrorMessage(null);
        try {
          const res = await generateTimelineMilestoneTasksAction({ eventId });
          if (res.success && res.recommendationId) {
            const bulkRes = await bulkAcceptRecommendationItemsAction({
              recommendationId: res.recommendationId,
              kind: "TASK",
            });
            if (bulkRes.success) {
              setSuccessNotice(`Created ${bulkRes.acceptedCount} milestone tasks!`);
              handleRunCheck();
            } else {
              setErrorMessage(bulkRes.error || "Failed to bulk accept tasks.");
            }
          } else {
            setErrorMessage(res.error || "Failed to generate timeline tasks.");
          }
        } catch {
          setErrorMessage("Error bulk creating timeline tasks.");
        } finally {
          setTimelinePending(false);
        }
      },
    });
  }

  const score = result.score;
  const scoreLabel = result.scoreLabel;

  // Score Bar Color
  let scoreBadgeColor = "bg-muted text-muted-foreground border-border";
  let scoreBarColor = "bg-muted-foreground";

  if (score !== null) {
    if (score >= 90) {
      scoreBadgeColor = "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20";
      scoreBarColor = "bg-emerald-500";
    } else if (score >= 70) {
      scoreBadgeColor = "bg-primary/10 text-primary border-primary/20";
      scoreBarColor = "bg-primary";
    } else if (score >= 40) {
      scoreBadgeColor = "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20";
      scoreBarColor = "bg-amber-500";
    } else {
      scoreBadgeColor = "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20";
      scoreBarColor = "bg-rose-500";
    }
  }

  return (
    <div className="space-y-8 max-w-5xl">
      {/* 1. Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <ClipboardCheck className="h-6 w-6 text-primary" />
              Check My Event & Timeline
            </h1>
            <Badge variant="outline" className="text-xs font-mono">
              Co-Pilot Guide
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Rule-based audit evaluating event preparation for <span className="font-medium text-foreground">{eventName}</span>.
          </p>
          <p className="text-xs text-muted-foreground mt-0.5 italic">
            This is a checklist guide, not a guarantee.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {history.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowHistory(!showHistory)}
              className="gap-2"
            >
              <History className="h-4 w-4" />
              <span>History ({history.length})</span>
              {showHistory ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </Button>
          )}

          <Button
            size="sm"
            onClick={handleRunCheck}
            disabled={isChecking}
            className="gap-2 font-medium"
          >
            <RotateCcw className={`h-4 w-4 ${isChecking ? "animate-spin" : ""}`} />
            <span>{isChecking ? "Checking..." : "Check My Event"}</span>
          </Button>
        </div>
      </div>

      {/* Notifications */}
      {errorMessage && (
        <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive text-sm flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="flex-1">{errorMessage}</div>
        </div>
      )}

      {successNotice && (
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 text-sm flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="flex-1">{successNotice}</div>
        </div>
      )}

      {/* History Drawer */}
      {showHistory && (
        <Card className="border-border/60 bg-card/60 backdrop-blur-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center justify-between">
              <span>Readiness Snapshot History</span>
              <span className="text-xs text-muted-foreground font-normal">Last {history.length} snapshots</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 max-h-60 overflow-y-auto text-xs">
            {history.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between p-2.5 rounded-lg border border-border/40 bg-muted/20"
              >
                <div>
                  <span className="font-semibold text-foreground">
                    {h.score !== null ? `${h.score}%` : "N/A"}
                  </span>
                  <span className="text-muted-foreground ml-2">
                    ({h.passedCount}/{h.applicableCount} passed)
                  </span>
                </div>
                <div className="text-muted-foreground">
                  {new Date(h.createdAt).toLocaleDateString()} by {h.createdByName}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* 2. Score Hero Card */}
      <Card className="border-border bg-card shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Overall Readiness Score
              </div>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="text-4xl font-extrabold tracking-tight text-foreground">
                  {score !== null ? `${score}%` : "Not Applicable"}
                </span>
                <Badge className={`text-xs px-2.5 py-0.5 font-semibold ${scoreBadgeColor}`}>
                  {scoreLabel}
                </Badge>
                {scoreDiff !== null && (
                  <span
                    className={`text-xs font-medium ${
                      scoreDiff > 0
                        ? "text-emerald-700 dark:text-emerald-400 font-semibold"
                        : scoreDiff < 0
                        ? "text-rose-700 dark:text-rose-400 font-semibold"
                        : "text-muted-foreground"
                    }`}
                  >
                    {scoreDiff > 0 ? `+${scoreDiff}%` : scoreDiff < 0 ? `${scoreDiff}%` : "No change"} vs last check
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {result.passedCount} passed · {result.missingChecks.length} missing · {result.applicableCount} applicable checks
              </p>
            </div>

            {isAIConfigured && result.missingChecks.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleExplain}
                disabled={isExplaining}
                className="gap-2 self-start sm:self-auto border-primary/30 hover:bg-primary/5 text-primary"
              >
                <Sparkles className={`h-4 w-4 text-primary ${isExplaining ? "animate-pulse" : ""}`} />
                <span>{isExplaining ? "Analyzing..." : "Explain What To Do"}</span>
              </Button>
            )}
          </div>

          {/* Progress Bar */}
          {score !== null && (
            <div className="mt-5 w-full bg-muted rounded-full h-2.5 overflow-hidden">
              <div
                className={`h-2.5 rounded-full transition-all duration-500 ${scoreBarColor}`}
                style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. Missing Items Checklist (Priority Ordered) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-amber-500" />
            <span>Missing Requirements ({result.missingChecks.length})</span>
          </h2>
          <span className="text-xs text-muted-foreground">Prioritized by severity</span>
        </div>

        {result.missingChecks.length === 0 ? (
          <Card className="border-emerald-500/20 bg-emerald-500/5">
            <CardContent className="p-6 text-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
              <h3 className="text-base font-semibold text-foreground">Nothing missing!</h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
                All applicable readiness checks have passed. Your event foundation is ready for execution.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3">
            {result.missingChecks.map((check) => {
              const tip = aiTips[check.id];
              const targetPath =
                check.targetTab === "readiness"
                  ? `/dashboard/events/${eventId}/readiness`
                  : check.targetTab === "edit"
                  ? `/dashboard/events/${eventId}/edit`
                  : `/dashboard/events/${eventId}/${check.targetTab}`;

              return (
                <div
                  key={check.id}
                  className="p-4 rounded-xl border border-border bg-card shadow-sm hover:border-border/80 transition-all space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant="outline"
                          className={`text-xs uppercase font-semibold ${
                            check.severity === "CRITICAL"
                              ? "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30"
                              : check.severity === "IMPORTANT"
                              ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
                              : "bg-slate-500/10 text-slate-700 dark:text-slate-400 border-slate-500/30"
                          }`}
                        >
                          {check.severity}
                        </Badge>
                        <Badge variant="secondary" className="text-xs font-mono lowercase">
                          {check.module}
                        </Badge>
                        <h3 className="text-sm font-bold text-foreground">{check.label}</h3>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {check.whyItMatters}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                      {check.fixDefinition ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenFix(check)}
                          disabled={fixPending}
                          className="gap-1.5 text-xs font-medium border-primary/30 hover:bg-primary/5 text-primary"
                        >
                          <Wrench className="h-3.5 w-3.5 text-primary" />
                          <span>Fix</span>
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" asChild className="gap-1 text-xs">
                          <Link href={targetPath}>
                            <span>Go to tab</span>
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* AI Explain Tip if available */}
                  {tip && (
                    <div className="p-3 rounded-lg border border-primary/20 bg-primary/5 text-xs text-foreground flex items-start gap-2">
                      <Sparkles className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-primary mr-1">Co-Pilot Suggestion:</span>
                        <span>{tip}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Passed Items Collapsible */}
      {result.passedChecks.length > 0 && (
        <div className="space-y-3 pt-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowPassed(!showPassed)}
            className="text-xs font-medium text-muted-foreground hover:text-foreground gap-2 -ml-2"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            <span>Passed Requirements ({result.passedChecks.length})</span>
            {showPassed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </Button>

          {showPassed && (
            <div className="grid gap-2 border-t border-border pt-3">
              {result.passedChecks.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-border/40 bg-muted/10 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span className="font-medium text-foreground">{c.label}</span>
                    <Badge variant="outline" className="text-[10px] text-muted-foreground font-mono">
                      {c.module}
                    </Badge>
                  </div>
                  <span className="text-muted-foreground text-[11px] hidden sm:inline">Passed</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. Timeline Section */}
      <div className="space-y-4 pt-6 border-t border-border">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              <span>Planning Timeline & Milestones</span>
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Structured countdown schedule turning your event date into actionable milestones.
            </p>
          </div>

          {!timeline.isFinished && timeline.milestones.some((m) => !m.isPassed) && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleCreateAllRemainingTimelineTasks}
              disabled={timelinePending}
              className="gap-2 text-xs self-start sm:self-auto font-medium"
            >
              <Plus className="h-3.5 w-3.5 text-primary" />
              <span>Create All Remaining Tasks</span>
            </Button>
          )}
        </div>

        {/* Compressed notice banner */}
        {timeline.isCompressed && (
          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{timeline.summaryMessage}</span>
          </div>
        )}

        {timeline.isFinished && (
          <div className="p-4 rounded-xl border border-muted bg-muted/20 text-muted-foreground text-xs text-center">
            {timeline.summaryMessage}
          </div>
        )}

        {/* Milestones list */}
        <div className="space-y-4">
          {timeline.milestones.map((ms, idx) => (
            <div
              key={`${ms.daysBefore}-${idx}`}
              className={`p-4 rounded-xl border transition-all ${
                ms.isPassed
                  ? "border-border/40 bg-muted/10 opacity-70"
                  : ms.isToday
                  ? "border-primary/40 bg-primary/5 shadow-sm"
                  : "border-border bg-card shadow-sm"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3 border-b border-border/40">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-semibold text-primary">
                      {ms.dateFormatted}
                    </span>
                    {ms.isPassed ? (
                      <Badge variant="outline" className="text-[10px] text-muted-foreground">
                        Passed
                      </Badge>
                    ) : ms.isToday ? (
                      <Badge className="text-[10px] bg-primary text-primary-foreground font-semibold">
                        Today / Active
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[10px]">
                        {ms.daysBefore > 0 ? `${ms.daysBefore} days before` : "Wrap-up"}
                      </Badge>
                    )}
                    <h3 className="text-sm font-bold text-foreground">{ms.title}</h3>
                  </div>
                  <p className="text-xs text-muted-foreground">{ms.description}</p>
                </div>

                {!ms.isPassed && ms.tasks.length > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleOpenTimelineMilestone(ms)}
                    disabled={timelinePending}
                    className="gap-1.5 text-xs shrink-0 self-start sm:self-auto font-medium"
                  >
                    <Plus className="h-3.5 w-3.5 text-primary" />
                    <span>Create Tasks ({ms.tasks.length})</span>
                  </Button>
                )}
              </div>

              {/* Tasks for milestone */}
              <div className="pt-3 space-y-1.5">
                {ms.tasks.map((task, tIdx) => (
                  <div
                    key={tIdx}
                    className="flex items-center justify-between text-xs py-1 px-2 rounded hover:bg-muted/30"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">•</span>
                      <span className={ms.isPassed ? "line-through text-muted-foreground" : "text-foreground"}>
                        {task.title}
                      </span>
                    </div>
                    <Badge
                      variant="outline"
                      className={`text-[10px] ${
                        task.priority === "HIGH"
                          ? "border-rose-500/30 text-rose-700 dark:text-rose-400"
                          : task.priority === "MEDIUM"
                          ? "border-amber-500/30 text-amber-700 dark:text-amber-400"
                          : "border-slate-500/30 text-slate-700 dark:text-slate-400"
                      }`}
                    >
                      {task.priority}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 6. Fix Review Dialog */}
      {activeFixModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  {activeFixModal.actionLabel}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Review proposed items before creating them in your event workspace.
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setActiveFixModal(null)}
                className="text-xs"
              >
                Cancel
              </Button>
            </div>

            <div className="space-y-3">
              {activeFixModal.items.map((item, idx) => (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                    item.isDuplicate
                      ? "border-amber-500/30 bg-amber-500/5"
                      : "border-border bg-muted/10"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      id={`fix-item-${item.id}`}
                      checked={item.selected}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setActiveFixModal({
                          ...activeFixModal,
                          items: activeFixModal.items.map((it, i) =>
                            i === idx ? { ...it, selected: checked } : it
                          ),
                        });
                      }}
                      className="mt-0.5 rounded border-border"
                    />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <Badge variant="outline" className="text-[10px] uppercase font-mono">
                          {item.kind}
                        </Badge>
                        {item.isDuplicate && (
                          <Badge variant="secondary" className="text-[10px] text-amber-700 dark:text-amber-400">
                            Already Exists
                          </Badge>
                        )}
                      </div>

                      {item.kind === "TASK" ? (
                        <div className="space-y-2 pt-1">
                          <Input
                            value={item.editedTitle}
                            onChange={(e) => {
                              const val = e.target.value;
                              setActiveFixModal({
                                ...activeFixModal,
                                items: activeFixModal.items.map((it, i) =>
                                  i === idx ? { ...it, editedTitle: val } : it
                                ),
                              });
                            }}
                            className="text-xs h-8"
                            placeholder="Task title"
                          />
                          {item.deadlineInPast && (
                            <p className="text-[10px] text-muted-foreground italic">
                              * Scheduled deadline is in the past; will be created with no deadline.
                            </p>
                          )}
                        </div>
                      ) : item.kind === "VENDOR" ? (
                        <div>
                          <span className="font-semibold text-foreground">
                            {(item.payload.suggestedName as string) || "Vendor Placeholder"}
                          </span>
                          <p className="text-muted-foreground mt-0.5">
                            {(item.payload.reason as string) || ""}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <span className="font-semibold text-foreground">
                            Draft Form Template: {String(item.payload.templateId)}
                          </span>
                          <p className="text-muted-foreground mt-0.5">
                            {(item.payload.reason as string) || ""}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveFixModal(null)}
                disabled={fixPending}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmCreateFixItems}
                disabled={fixPending || activeFixModal.items.filter((i) => i.selected).length === 0}
              >
                {fixPending
                  ? "Creating..."
                  : `Create Selected (${activeFixModal.items.filter((i) => i.selected).length})`}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Timeline Milestone Task Creation Dialog */}
      {activeTimelineModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  {activeTimelineModal.milestoneTitle}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Select which milestone tasks to schedule for this phase.
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setActiveTimelineModal(null)}
                className="text-xs"
              >
                Cancel
              </Button>
            </div>

            <div className="space-y-2.5">
              {activeTimelineModal.items.map((item, idx) => (
                <div
                  key={item.id}
                  className={`p-3 rounded-lg border text-xs flex items-center gap-3 ${
                    item.isDuplicate
                      ? "border-amber-500/30 bg-amber-500/5"
                      : "border-border bg-muted/10"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={item.selected}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setActiveTimelineModal({
                        ...activeTimelineModal,
                        items: activeTimelineModal.items.map((it, i) =>
                          i === idx ? { ...it, selected: checked } : it
                        ),
                      });
                    }}
                    className="rounded border-border"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-foreground">{item.title}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {item.priority}
                      </Badge>
                    </div>
                    {item.isDuplicate && (
                      <span className="text-[10px] text-amber-700 dark:text-amber-400 block mt-0.5">
                        Similar task already exists
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveTimelineModal(null)}
                disabled={timelinePending}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmCreateTimelineTasks}
                disabled={
                  timelinePending ||
                  activeTimelineModal.items.filter((i) => i.selected).length === 0
                }
              >
                {timelinePending
                  ? "Creating..."
                  : `Schedule Selected (${activeTimelineModal.items.filter((i) => i.selected).length})`}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Confirmation Alert Dialog */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-foreground">{confirmDialog.title}</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {confirmDialog.description}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmDialog(null)}
              >
                Cancel
              </Button>
              <Button size="sm" onClick={confirmDialog.onConfirm}>
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
