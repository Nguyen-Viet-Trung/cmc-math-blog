export type AdminTabId =
  | "overview"
  | "rewards"
  | "redemptions"
  | "students"
  | "threads"
  | "collections"
  | "campaigns"
  | "groups"
  | "replies"
  | "reports"
  | "feedbacks"
  | "rules"
  | "settings";

const VALID_ADMIN_TABS = new Set<AdminTabId>([
  "overview",
  "rewards",
  "redemptions",
  "students",
  "threads",
  "collections",
  "campaigns",
  "groups",
  "replies",
  "reports",
  "feedbacks",
  "rules",
  "settings",
]);

export function normalizeAdminTab(raw?: string | null): AdminTabId {
  if (raw && VALID_ADMIN_TABS.has(raw as AdminTabId)) {
    return raw as AdminTabId;
  }
  return "overview";
}
