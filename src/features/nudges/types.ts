export type NudgePriority = "HIGH" | "MEDIUM" | "LOW";

export interface SmartNudge {
  key: string;
  message: string;
  linkPath: string;
  priority: NudgePriority;
  category: "timeline" | "readiness" | "celebration";
}
