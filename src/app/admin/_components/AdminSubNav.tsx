"use client";

import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import type { AdminNavGroup } from "./admin-nav-config";
import type { AdminTabId } from "./admin-tabs";

export {
  buildAdminNavGroups,
  type AdminNavGroup,
  type AdminNavItem,
} from "./admin-nav-config";
export type { AdminTabId } from "./admin-tabs";

export function AdminSubNav({
  groups,
  activeTab,
  onSelect,
}: {
  groups: AdminNavGroup[];
  activeTab: AdminTabId;
  onSelect: (tab: AdminTabId) => void;
}) {
  return (
    <>
      {/* Mobile / Tablet: Compact dropdown switcher */}
      <div className="lg:hidden">
        <NativeSelect
          aria-label="Chọn mục quản trị"
          value={activeTab}
          onChange={(e) => onSelect(e.target.value as AdminTabId)}
          className="h-10 font-medium"
        >
          {groups.map((group) => (
            <optgroup key={group.heading} label={group.heading}>
              {group.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                  {item.badgeText ? ` (${item.badgeText})` : ""}
                </option>
              ))}
            </optgroup>
          ))}
        </NativeSelect>
      </div>

      {/* Desktop: Sticky grouped vertical sub-sidebar (216px) */}
      <aside aria-label="Phân mục Admin Portal" className="hidden lg:block">
        <div className="sticky top-[68px] space-y-5 rounded-lg border border-border bg-card p-3">
          {groups.map((group) => (
            <div key={group.heading} className="space-y-1">
              <p className="section-label px-2 pb-1">{group.heading}</p>
              <nav className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelect(item.id)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors",
                        active
                          ? "bg-muted font-semibold text-foreground"
                          : "font-normal text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                      )}
                    >
                      {active && (
                        <span className="absolute bottom-1.5 left-0 top-1.5 w-[2.5px] rounded-full bg-primary" />
                      )}
                      <span className="flex min-w-0 items-center gap-2">
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            active
                              ? "text-primary"
                              : "text-muted-foreground group-hover:text-foreground"
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badgeText && (
                        <span
                          className={cn(
                            "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                            item.badgeTone === "destructive"
                              ? "bg-destructive/15 text-destructive"
                              : item.badgeTone === "bounty"
                                ? "bg-bounty-surface text-bounty-foreground"
                                : active
                                  ? "bg-background text-foreground"
                                  : "bg-muted text-muted-foreground"
                          )}
                        >
                          {item.badgeText}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>
      </aside>
    </>
  );
}
