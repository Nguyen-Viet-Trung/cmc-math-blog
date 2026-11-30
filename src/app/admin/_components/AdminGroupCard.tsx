"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Archive,
  ArchiveRestore,
  Crown,
  ExternalLink,
  Pencil,
  Trash2,
  Users,
} from "lucide-react";
import { ActionMenu } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getCoverAccentClass } from "@/lib/cover-accent";
import type {
  AdminStudyGroupItem,
  AdminStudyGroupMemberPreview,
  StudyGroupMemberRole,
} from "@/lib/types";
import { cn } from "@/lib/utils";

interface AdminGroupMembersResponse {
  members: AdminStudyGroupMemberPreview[];
}

export function AdminGroupCard({
  group,
  membersExpanded,
  busyKey,
  onToggleMembers,
  onEdit,
  onToggleArchive,
  onDelete,
  onToggleMemberRole,
}: {
  group: AdminStudyGroupItem;
  membersExpanded: boolean;
  busyKey: string | null;
  onToggleMembers: () => void;
  onEdit: () => void;
  onToggleArchive: () => void;
  onDelete: () => void;
  onToggleMemberRole: (
    groupId: string,
    userId: string,
    currentRole: StudyGroupMemberRole
  ) => void;
}) {
  const accent = getCoverAccentClass(group.coverColor);
  const membersPanelId = `group-members-${group.id}`;

  const membersQuery = useQuery<AdminStudyGroupMemberPreview[]>({
    queryKey: ["admin-group-members", group.id],
    enabled: membersExpanded && group.memberCount > 0,
    staleTime: 20_000,
    queryFn: async () => {
      const res = await fetch(
        `/api/admin/list?resource=group_members&groupId=${encodeURIComponent(group.id)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        throw new Error("Không thể tải danh sách thành viên nhóm.");
      }
      const json = (await res.json()) as Partial<AdminGroupMembersResponse>;
      return json.members ?? [];
    },
  });

  const members = membersQuery.data ?? [];

  return (
    <Card className="overflow-hidden">
      <div className={cn("h-1 w-full", accent)} />
      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground sm:text-base">
                {group.name}
              </h3>
              <Badge
                variant={group.isPublic ? "success" : "outline"}
                className="text-[10px]"
              >
                {group.isPublic ? "Công khai" : "Riêng tư"}
              </Badge>
              {group.isArchived && (
                <Badge variant="secondary" className="text-[10px]">
                  Đã lưu trữ
                </Badge>
              )}
              {group.categoryName && (
                <Badge variant="subtle" className="text-[10px]">
                  {group.categoryName}
                </Badge>
              )}
              <Badge variant="subtle" className="text-[10px] tabular-nums">
                {group.memberCount} thành viên · {group.threadCount} bài
              </Badge>
            </div>
            <p className="truncate font-mono text-[11px] text-muted-foreground">
              /groups/{group.slug}
            </p>
            {group.description && (
              <p className="text-xs text-muted-foreground">
                {group.description}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {group.memberCount > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-expanded={membersExpanded}
                aria-controls={membersPanelId}
                onClick={onToggleMembers}
                className="h-7 px-2.5 text-xs"
              >
                <Users className="h-3 w-3" aria-hidden="true" />
                Thành viên
              </Button>
            )}
            <ActionMenu
              triggerLabel={`Thao tác cho ${group.name}`}
              items={[
                {
                  id: "view",
                  label: "Xem trang nhóm",
                  icon: <ExternalLink className="h-3.5 w-3.5" />,
                  onSelect: () => {
                    window.open(`/groups/${group.slug}`, "_blank");
                  },
                },
                {
                  id: "edit",
                  label: "Chỉnh sửa thông tin",
                  icon: <Pencil className="h-3.5 w-3.5" />,
                  onSelect: onEdit,
                },
                {
                  id: "archive",
                  label: group.isArchived ? "Khôi phục nhóm" : "Lưu trữ nhóm",
                  icon: group.isArchived ? (
                    <ArchiveRestore className="h-3.5 w-3.5" />
                  ) : (
                    <Archive className="h-3.5 w-3.5" />
                  ),
                  onSelect: onToggleArchive,
                },
                {
                  id: "delete",
                  label: "Xóa nhóm",
                  icon: <Trash2 className="h-3.5 w-3.5" />,
                  variant: "destructive",
                  separatorBefore: true,
                  onSelect: onDelete,
                },
              ]}
            />
          </div>
        </div>

        {membersExpanded && group.memberCount > 0 && (
          <div id={membersPanelId} className="space-y-2">
            {membersQuery.isLoading ? (
              <div className="space-y-2 rounded-md border border-border bg-muted/20 p-3">
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
              </div>
            ) : membersQuery.isError ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/20 px-3 py-2.5 text-xs text-destructive">
                <span>Không thể tải danh sách thành viên.</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-xs"
                  onClick={() => void membersQuery.refetch()}
                >
                  Thử lại
                </Button>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-border rounded-md border border-border bg-muted/20">
                  {members.map((m) => {
                    const isLeader = m.role === "leader";
                    const rowBusy = busyKey === `role:${group.id}:${m.userId}`;
                    return (
                      <li
                        key={m.userId}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate font-medium text-foreground">
                              {m.displayName}
                            </span>
                            {isLeader && (
                              <Badge
                                variant="bounty"
                                className="gap-1 text-[10px]"
                              >
                                <Crown
                                  className="h-2.5 w-2.5"
                                  aria-hidden="true"
                                />
                                Nhóm trưởng
                              </Badge>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {m.gradeLevel} · {m.email}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={rowBusy}
                          onClick={() =>
                            onToggleMemberRole(group.id, m.userId, m.role)
                          }
                          className="h-7 shrink-0 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                        >
                          {isLeader ? "Hạ xuống Thành viên" : "Đặt Nhóm trưởng"}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
                {group.memberCount > members.length && (
                  <p className="text-[11px] tabular-nums text-muted-foreground">
                    Đang hiển thị {members.length}/{group.memberCount} thành
                    viên đầu tiên trong nhóm.
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
