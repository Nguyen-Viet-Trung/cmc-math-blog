"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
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
  collapsed = false,
  onToggleCollapse,
}: {
  groups: AdminNavGroup[];
  activeTab: AdminTabId;
  onSelect: (tab: AdminTabId) => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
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

      {/* Desktop: Sticky grouped vertical sub-sidebar (216px mở rộng / 56px thu gọn) */}
      <aside aria-label="Phân mục Admin Portal" className="hidden lg:block">
        <div className="sticky top-[68px] rounded-lg border border-border bg-card">
          {onToggleCollapse && (
            <div
              className={cn(
                "flex items-center border-b border-border/70",
                collapsed ? "justify-center p-1.5" : "justify-between px-3 py-2"
              )}
            >
              {!collapsed && (
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Phân mục
                </span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onToggleCollapse}
                aria-expanded={!collapsed}
                aria-label={
                  collapsed
                    ? "Mở rộng menu quản trị"
                    : "Thu gọn menu quản trị"
                }
                title={
                  collapsed
                    ? "Mở rộng menu quản trị"
                    : "Thu gọn menu quản trị"
                }
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </Button>
            </div>
          )}

          <div
            className={cn(
              "max-h-[calc(100vh-132px)] overflow-y-auto",
              collapsed ? "space-y-2 p-1.5" : "space-y-4 p-2.5"
            )}
          >
            {groups.map((group, groupIdx) => (
              <div
                key={group.heading}
                className={cn(
                  collapsed
                    ? groupIdx > 0 && "border-t border-border/70 pt-2"
                    : "space-y-1"
                )}
              >
                {!collapsed && (
                  <p className="section-label px-2 pb-1">{group.heading}</p>
                )}
                <nav className="flex flex-col gap-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    const tooltipText = item.badgeText
                      ? `${group.heading}: ${item.label} (${item.badgeText})`
                      : `${group.heading}: ${item.label}`;
                    const showAlertDot =
                      collapsed &&
                      Boolean(item.badgeText) &&
                      item.badgeText !== "0" &&
                      (item.badgeTone === "destructive" ||
                        item.badgeTone === "bounty");

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelect(item.id)}
                        aria-current={active ? "page" : undefined}
                        aria-label={collapsed ? item.label : undefined}
                        title={collapsed ? tooltipText : undefined}
                        className={cn(
                          "group relative flex items-center rounded-md text-left text-[13px] transition-colors",
                          collapsed
                            ? "mx-auto h-9 w-9 justify-center p-0"
                            : "w-full justify-between gap-2 px-2.5 py-2",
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
                          {!collapsed && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </span>
                        {showAlertDot && (
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full",
                              item.badgeTone === "destructive"
                                ? "bg-destructive"
                                : "bg-bounty"
                            )}
                          />
                        )}
                        {!collapsed && item.badgeText && (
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
        </div>
      </aside>
    </>
  );
}
