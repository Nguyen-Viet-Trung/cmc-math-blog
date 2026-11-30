"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Users } from "lucide-react";
import {
  deleteStudyGroupAction,
  setStudyGroupMemberRoleAction,
  toggleArchiveStudyGroupAction,
} from "@/app/actions/study-groups";
import { PaginationBar } from "@/components/PaginationBar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  AdminStudyGroupItem,
  Category,
  StudyGroupMemberRole,
} from "@/lib/types";
import { AdminGroupCard } from "./AdminGroupCard";
import type { AdminNotice } from "./AdminRewardsTab";

const StudyGroupFormDrawer = dynamic(
  () =>
    import("./modals/StudyGroupFormDrawer").then(
      (m) => m.StudyGroupFormDrawer
    ),
  { ssr: false }
);

const ConfirmDialog = dynamic(
  () => import("@/components/ConfirmDialog").then((m) => m.ConfirmDialog),
  { ssr: false }
);

interface AdminGroupsResponse {
  groups: AdminStudyGroupItem[];
  categories: Category[];
}

export function AdminGroupsTab({
  onNotice,
  autoOpenCreate = false,
  onConsumedAutoOpen,
}: {
  onNotice: (notice: AdminNotice | null) => void;
  autoOpenCreate?: boolean;
  onConsumedAutoOpen?: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<AdminStudyGroupItem | null>(
    null
  );
  const [expandedMembersGroupId, setExpandedMembersGroupId] = useState<
    string | null
  >(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminStudyGroupItem | null>(
    null
  );
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    if (!autoOpenCreate) return;
    setEditingGroup(null);
    setFormOpen(true);
    onConsumedAutoOpen?.();
  }, [autoOpenCreate, onConsumedAutoOpen]);

  const groupsQuery = useQuery<AdminGroupsResponse>({
    queryKey: ["admin-list", "groups"],
    staleTime: 20_000,
    queryFn: async () => {
      const res = await fetch("/api/admin/list?resource=groups", {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error("Không thể tải danh sách nhóm học tập.");
      }
      const json = (await res.json()) as Partial<AdminGroupsResponse>;
      return {
        groups: json.groups ?? [],
        categories: json.categories ?? [],
      };
    },
  });

  const groups = groupsQuery.data?.groups ?? [];
  const categories = groupsQuery.data?.categories ?? [];
  const loading = groupsQuery.isLoading && !groupsQuery.data;

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.slug.toLowerCase().includes(q) ||
        (g.categoryName ?? "").toLowerCase().includes(q)
    );
  }, [groups, search]);

  const totalCount = filteredGroups.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedGroups = filteredGroups.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const refreshGroups = useCallback(
    async (refreshCounts = false) => {
      await queryClient.invalidateQueries({
        queryKey: ["admin-list", "groups"],
      });
      if (refreshCounts) {
        router.refresh();
      }
    },
    [queryClient, router]
  );

  async function handleToggleArchive(group: AdminStudyGroupItem) {
    setBusyKey(`archive:${group.id}`);
    onNotice(null);
    try {
      const res = await toggleArchiveStudyGroupAction(group.id);
      if (!res.ok) {
        onNotice({
          type: "error",
          text: res.error || "Không thể thay đổi trạng thái lưu trữ.",
        });
        return;
      }
      onNotice({
        type: "success",
        text: res.isArchived
          ? `Đã lưu trữ nhóm "${group.name}".`
          : `Đã khôi phục hoạt động nhóm "${group.name}".`,
      });
      await refreshGroups(false);
    } catch {
      onNotice({
        type: "error",
        text: "Không thể kết nối máy chủ khi cập nhật trạng thái nhóm.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteConfirmed() {
    if (!deleteTarget) return;
    setBusyKey(`delete:${deleteTarget.id}`);
    try {
      const res = await deleteStudyGroupAction(deleteTarget.id);
      if (!res.ok) {
        onNotice({
          type: "error",
          text: res.error || "Không thể xóa nhóm học tập.",
        });
        return;
      }
      setDeleteTarget(null);
      onNotice({ type: "success", text: "Đã xóa nhóm học tập." });
      await refreshGroups(true);
    } catch {
      onNotice({
        type: "error",
        text: "Không thể kết nối máy chủ khi xóa nhóm học tập.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggleMemberRole(
    groupId: string,
    userId: string,
    currentRole: StudyGroupMemberRole
  ) {
    const nextRole: StudyGroupMemberRole =
      currentRole === "leader" ? "member" : "leader";
    setBusyKey(`role:${groupId}:${userId}`);
    onNotice(null);
    try {
      const res = await setStudyGroupMemberRoleAction({
        groupId,
        userId,
        role: nextRole,
      });
      if (!res.ok) {
        onNotice({
          type: "error",
          text: res.error || "Không thể cập nhật vai trò thành viên.",
        });
        return;
      }
      onNotice({
        type: "success",
        text:
          nextRole === "leader"
            ? "Đã bổ nhiệm Nhóm trưởng."
            : "Đã chuyển vai trò về Thành viên.",
      });
      await queryClient.invalidateQueries({
        queryKey: ["admin-group-members", groupId],
      });
    } catch {
      onNotice({
        type: "error",
        text: "Không thể kết nối máy chủ khi đổi vai trò thành viên.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm tên nhóm, slug, chuyên mục..."
              aria-label="Tìm kiếm nhóm học tập"
              className="h-8 pl-8 text-xs"
            />
          </div>
          <span className="text-xs tabular-nums text-muted-foreground">
            {filteredGroups.length} nhóm học tập
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setEditingGroup(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Tạo nhóm học tập
        </Button>
      </div>

      {loading ? (
        <Card className="space-y-3 p-5">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </Card>
      ) : groupsQuery.isError ? (
        <Card className="space-y-3 p-6 text-sm text-destructive">
          <p>Không thể tải danh sách Nhóm học tập. Vui lòng thử lại.</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void groupsQuery.refetch()}
          >
            Thử tải lại
          </Button>
        </Card>
      ) : filteredGroups.length === 0 ? (
        <Empty className="py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              {search.trim()
                ? "Không tìm thấy nhóm học tập phù hợp"
                : "Chưa có nhóm học tập nào"}
            </EmptyTitle>
            <EmptyDescription>
              {search.trim()
                ? "Thử thay đổi từ khóa tìm kiếm hoặc xóa bộ lọc hiện tại."
                : "Tạo nhóm học tập đầu tiên theo chủ đề Toán học hoặc lớp ôn luyện để học sinh cùng tham gia thảo luận."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            {search.trim() ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setSearch("")}
              >
                Xóa bộ lọc
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setEditingGroup(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Tạo nhóm đầu tiên
              </Button>
            )}
          </EmptyContent>
        </Empty>
      ) : (
        <div className="space-y-3">
          {pagedGroups.map((group) => (
            <AdminGroupCard
              key={group.id}
              group={group}
              membersExpanded={expandedMembersGroupId === group.id}
              busyKey={busyKey}
              onToggleMembers={() =>
                setExpandedMembersGroupId((prev) =>
                  prev === group.id ? null : group.id
                )
              }
              onEdit={() => {
                setEditingGroup(group);
                setFormOpen(true);
                onNotice(null);
              }}
              onToggleArchive={() => void handleToggleArchive(group)}
              onDelete={() => setDeleteTarget(group)}
              onToggleMemberRole={(gid, uid, role) =>
                void handleToggleMemberRole(gid, uid, role)
              }
            />
          ))}

          <PaginationBar
            page={safePage}
            totalPages={totalPages}
            totalCount={totalCount}
            itemLabel="nhóm học tập"
            onPageChange={setPage}
            pageSize={pageSize}
            pageSizeOptions={[10, 20, 50]}
            onPageSizeChange={(next) => {
              setPageSize(next);
              setPage(1);
            }}
          />
        </div>
      )}

      {formOpen && (
        <StudyGroupFormDrawer
          key={editingGroup?.id ?? "new"}
          open={formOpen}
          editingGroup={editingGroup}
          categories={categories}
          onOpenChange={setFormOpen}
          onSaved={refreshGroups}
          onNotice={onNotice}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null);
          }}
          title="Xóa Nhóm học tập?"
          description="Nhóm học tập và danh sách thành viên sẽ bị xóa. Các bài viết đã đăng trong nhóm vẫn được giữ nguyên trên diễn đàn."
          confirmLabel="Xóa nhóm"
          confirmVariant="destructive"
          isLoading={Boolean(busyKey)}
          onConfirm={handleDeleteConfirmed}
        />
      )}
    </div>
  );
}
