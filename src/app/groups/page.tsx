import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { getCurrentUserId } from "@/lib/forum-service";
import { normalizePagination } from "@/lib/pagination";
import { MAX_JOINED_STUDY_GROUPS } from "@/lib/study-group-rules";
import {
  listPublicStudyGroups,
  listViewerJoinedStudyGroups,
} from "@/lib/study-group-service";
import { StudyGroupsAdminAction } from "./_components/StudyGroupsAdminAction";
import { StudyGroupsListSection } from "./_components/StudyGroupsListSection";

export const metadata: Metadata = {
  title: "Nhóm học tập",
  description:
    "Tham gia các nhóm học tập Toán học theo chuyên đề và khối lớp cùng cộng đồng học sinh CMC.",
};

export default async function StudyGroupsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; page?: string; pageSize?: string }>;
}) {
  if (!isFeatureEnabled("studyGroups")) {
    notFound();
  }

  const viewerIdPromise = getCurrentUserId();
  const [sp, publicGroups, viewerId, joinedGroups] = await Promise.all([
    searchParams,
    listPublicStudyGroups(),
    viewerIdPromise,
    viewerIdPromise.then((uid) => listViewerJoinedStudyGroups(uid)),
  ]);

  const joinedSet = new Set(joinedGroups.map((g) => g.id));
  const activeTab = sp.tab === "joined" ? "joined" : "all";
  const sourceGroups = activeTab === "joined" ? joinedGroups : publicGroups;

  const { page, pageSize } = normalizePagination(sp.page, sp.pageSize, 12, 48);
  const totalCount = sourceGroups.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const pagedGroups = sourceGroups.slice(start, start + pageSize);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1">
          <h1 className="heading-1">Nhóm học tập</h1>
          <p className="text-sm text-muted-foreground">
            Cùng thảo luận, trao đổi phương pháp và giải toán theo nhóm chuyên
            đề (tối đa {MAX_JOINED_STUDY_GROUPS} nhóm/học sinh).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-medium tabular-nums text-muted-foreground">
            {publicGroups.length} nhóm công khai
          </span>
          <StudyGroupsAdminAction label="Quản lý Nhóm" />
        </div>
      </header>

      <StudyGroupsListSection
        activeTab={activeTab}
        publicCount={publicGroups.length}
        joinedCount={joinedGroups.length}
        viewerId={viewerId}
        joinedSet={joinedSet}
        items={pagedGroups}
        page={safePage}
        totalPages={totalPages}
        totalCount={totalCount}
        pageSize={pageSize}
      />
    </div>
  );
}
