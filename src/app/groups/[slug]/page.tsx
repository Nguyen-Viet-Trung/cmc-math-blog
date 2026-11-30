import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isFeatureEnabled } from "@/lib/feature-flags";
import {
  getCurrentUserId,
  getCurrentUserProfile,
} from "@/lib/forum-service";
import { getViewerBlockedUserIds } from "@/lib/safety-service";
import {
  getStudyGroupDetailBySlug,
  getStudyGroupSeoMeta,
  listViewerJoinedGroupIds,
} from "@/lib/study-group-service";
import { StudyGroupHeader } from "./_components/StudyGroupHeader";
import { StudyGroupMembersCard } from "./_components/StudyGroupMembersCard";
import { StudyGroupThreadList } from "./_components/StudyGroupThreadList";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  if (!isFeatureEnabled("studyGroups")) {
    return { title: "Không tìm thấy nhóm học tập" };
  }
  const { slug } = await params;
  const meta = await getStudyGroupSeoMeta(slug);
  if (!meta) {
    return { title: "Không tìm thấy nhóm học tập" };
  }
  return {
    title: meta.name,
    description:
      meta.description ||
      `Nhóm học tập "${meta.name}" với ${meta.memberCount} thành viên và ${meta.threadCount} bài thảo luận Toán học trên CMC.`,
  };
}

export default async function StudyGroupDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; pageSize?: string }>;
}) {
  if (!isFeatureEnabled("studyGroups")) {
    notFound();
  }

  const safetyEnabled = isFeatureEnabled("communitySafety");
  const viewerIdPromise = getCurrentUserId();

  const [{ slug }, sp, viewerId, viewer, joinedIds, blockedAuthorIds] =
    await Promise.all([
      params,
      searchParams,
      viewerIdPromise,
      viewerIdPromise.then((uid) =>
        uid ? getCurrentUserProfile() : Promise.resolve(null)
      ),
      viewerIdPromise.then((uid) =>
        uid ? listViewerJoinedGroupIds(uid) : Promise.resolve<string[]>([])
      ),
      viewerIdPromise.then((uid) =>
        uid && safetyEnabled
          ? getViewerBlockedUserIds(uid).then((set) => Array.from(set))
          : Promise.resolve<string[]>([])
      ),
    ]);

  const page = Number(sp.page || "1");
  const pageSize = Number(sp.pageSize || "15");
  const isAdmin = viewer?.role === "admin" && !viewer.isBanned;

  const detail = await getStudyGroupDetailBySlug(slug, page, pageSize, {
    includeHidden: isAdmin,
    viewerId,
    excludeAuthorIds: blockedAuthorIds,
  });

  if (!detail) {
    notFound();
  }

  const viewerJoined = joinedIds.includes(detail.group.id);
  const canPostInGroup = !detail.group.isArchived && (viewerJoined || isAdmin);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground"
        >
          <Link href="/groups" prefetch={false}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Tất cả Nhóm học tập
          </Link>
        </Button>
      </div>

      <StudyGroupHeader
        group={detail.group}
        viewerJoined={viewerJoined}
        isLoggedIn={Boolean(viewerId)}
        isAdmin={isAdmin}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="min-w-0 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="heading-3">Thảo luận trong nhóm</h2>
            <span className="text-xs tabular-nums text-muted-foreground">
              {detail.threads.totalCount} bài viết
            </span>
          </div>

          <StudyGroupThreadList
            groupSlug={detail.group.slug}
            threads={detail.threads}
            canPostInGroup={canPostInGroup}
          />
        </section>

        <StudyGroupMembersCard
          members={detail.members}
          topContributors={detail.topContributors}
          totalMemberCount={detail.group.memberCount}
        />
      </div>
    </div>
  );
}
