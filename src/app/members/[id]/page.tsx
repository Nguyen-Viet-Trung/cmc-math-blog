import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  FileText,
  FlaskConical,
  MessageSquare,
  Newspaper,
  Sparkles,
  Trophy,
} from "lucide-react";
import {
  CampaignBadgePill,
  UserBadgesCabinet,
} from "@/components/CampaignBadgePill";
import {
  FollowStatsPills,
  MemberSafetyControls,
} from "@/components/MemberSafetyControls";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { UrlPaginationBar } from "@/components/UrlPaginationBar";
import { listUserEarnedBadges } from "@/lib/campaign-service";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { formatDateVN, formatRelativeDate, getThreadTypeLabel } from "@/lib/format";
import {
  getCurrentUserId,
  getMemberSeoMeta,
  getPublicMemberProfile,
} from "@/lib/forum-service";
import { normalizePagination } from "@/lib/pagination";
import { getViewerBlockModeForTarget } from "@/lib/safety-service";
import { getMemberFollowSummary } from "@/lib/social-service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const member = await getMemberSeoMeta(id);
  if (!member) {
    return { title: "Không tìm thấy thành viên" };
  }
  const label = member.nickname
    ? `${member.displayName} (${member.nickname})`
    : member.displayName;
  return {
    title: label,
    description: `Hồ sơ thành viên ${label} tại CMC — ${member.solvedCount} lời giải đúng, ${member.totalEarnedPoints} điểm cống hiến.`,
  };
}

export default async function MemberProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string; pageSize?: string }>;
}) {
  const [{ id }, sp, viewerId] = await Promise.all([
    params,
    searchParams,
    getCurrentUserId(),
  ]);
  const { page, pageSize } = normalizePagination(sp.page, sp.pageSize, 10, 50);
  const [member, badges, followSummary, blockMode] = await Promise.all([
    getPublicMemberProfile(id, page, pageSize),
    listUserEarnedBadges(id),
    getMemberFollowSummary(id, viewerId),
    getViewerBlockModeForTarget(viewerId, id),
  ]);
  if (!member) {
    notFound();
  }
  const canInteractWithMember = Boolean(viewerId && viewerId !== member.id);
  const totalContributions = member.threadsCount + member.repliesCount;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground"
        >
          <Link href="/leaderboard">
            <ArrowLeft className="h-4 w-4" />
            Quay lại Bảng vàng
          </Link>
        </Button>
      </div>

      <Card className="p-6 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <Avatar className="h-16 w-16 shrink-0 border border-border">
            <AvatarImage
              src={member.avatarUrl ?? undefined}
              alt={member.displayName}
            />
            <AvatarFallback className="text-lg font-bold">
              {member.displayName.slice(0, 1).toUpperCase()}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="heading-1">{member.displayName}</h1>
              {member.role === "admin" && (
                <Badge variant="subtle">Quản trị viên</Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {member.nickname && (
                <span className="inline-flex items-center gap-1 font-medium text-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-bounty" />
                  {member.nickname}
                </span>
              )}
              <span>{member.gradeLevel}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Calendar className="h-3.5 w-3.5" />
                Gia nhập CLB: {formatDateVN(member.joinedAt)}
              </span>
            </div>

            {member.bio && (
              <p className="text-sm leading-relaxed text-muted-foreground">
                {member.bio}
              </p>
            )}

            {canInteractWithMember ? (
              <MemberSafetyControls
                memberId={member.id}
                memberDisplayName={member.displayName}
                initialFollowing={followSummary.viewerIsFollowing}
                initialFollowersCount={followSummary.followersCount}
                initialFollowingCount={followSummary.followingCount}
                initialBlockMode={blockMode}
                canInteract
              />
            ) : isFeatureEnabled("followSystem") ? (
              <div className="pt-1.5">
                <FollowStatsPills
                  followersCount={followSummary.followersCount}
                  followingCount={followSummary.followingCount}
                />
              </div>
            ) : null}

            {badges.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {badges.slice(0, 3).map((badge) => (
                  <CampaignBadgePill
                    key={`hero-${badge.id}`}
                    name={badge.badgeName}
                    icon={badge.badgeIcon}
                    color={badge.badgeColor}
                    size="sm"
                    title={`${badge.awardTitle} · ${badge.campaignTitle}`}
                  />
                ))}
                {badges.length > 3 && (
                  <a
                    href="#badges"
                    className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    +{badges.length - 3} huy hiệu
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 border-t border-border pt-5 tabular-nums">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div className="col-span-2 flex items-center gap-3 rounded-lg border border-border/80 bg-muted/30 px-3.5 py-3 sm:col-span-1">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Trophy className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium text-muted-foreground">
                  Điểm cống hiến
                </p>
                <p className="mt-0.5 text-lg font-bold leading-tight text-foreground sm:text-xl">
                  {member.totalEarnedPoints.toLocaleString("vi-VN")}đ
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-lg border border-border/80 bg-muted/30 px-3.5 py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-success-border/60 bg-success-surface text-success">
                <CheckCircle2 className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium text-muted-foreground">
                  Lời giải đúng
                </p>
                <p className="mt-0.5 text-lg font-bold leading-tight text-success sm:text-xl">
                  {member.solvedCount.toLocaleString("vi-VN")}
                </p>
              </div>
            </div>

            <a
              href="#badges"
              className="group flex items-center gap-3 rounded-lg border border-border/80 bg-muted/30 px-3.5 py-3 transition-colors hover:border-bounty-border hover:bg-muted/55"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-bounty-border/60 bg-bounty-surface text-bounty">
                <Award className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium text-muted-foreground transition-colors group-hover:text-foreground">
                  Huy hiệu &amp; Giải
                </p>
                <p className="mt-0.5 text-lg font-bold leading-tight text-bounty sm:text-xl">
                  {badges.length.toLocaleString("vi-VN")}
                </p>
              </div>
            </a>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-border/60 bg-background/60 px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <a
                href="#member-threads"
                className="inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
              >
                <FileText className="h-3.5 w-3.5 text-primary/80" />
                <strong className="font-semibold text-foreground">
                  {member.threadsCount.toLocaleString("vi-VN")}
                </strong>
                <span>bài đăng</span>
              </a>
              <span
                aria-hidden="true"
                className="hidden h-3.5 w-px bg-border sm:inline-block"
              />
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <MessageSquare className="h-3.5 w-3.5 text-muted-foreground/90" />
                <strong className="font-semibold text-foreground">
                  {member.repliesCount.toLocaleString("vi-VN")}
                </strong>
                <span>bình luận</span>
              </span>
            </div>
            <span className="text-[11px] text-muted-foreground">
              Tổng{" "}
              <strong className="font-semibold text-foreground">
                {totalContributions.toLocaleString("vi-VN")}
              </strong>{" "}
              đóng góp
            </span>
          </div>
        </div>
      </Card>

      <UserBadgesCabinet
        id="badges"
        badges={badges}
        ownerName={member.displayName}
      />

      <section id="member-threads" className="scroll-mt-16 space-y-3">
        <h2 className="heading-2">
          Bài viết đã đóng góp ({member.threadsCount})
        </h2>

        {member.recentThreads.length === 0 ? (
          <Card className="border-dashed p-8 text-center text-sm text-muted-foreground">
            Thành viên này chưa đăng bài viết nào.
          </Card>
        ) : (
          <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
            {member.recentThreads.map((t) => (
              <Link
                key={t.id}
                href={`/threads/${t.id}`}
                prefetch={false}
                className="group flex items-start justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-muted/35"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {t.threadType === "news" && (
                      <Badge variant="subtle" className="text-[10px]">
                        <Newspaper className="h-3 w-3" />
                        News
                      </Badge>
                    )}
                    {t.threadType === "research" && (
                      <Badge variant="subtle" className="text-[10px]">
                        <FlaskConical className="h-3 w-3" />
                        Research
                      </Badge>
                    )}
                    <h3 className="text-sm font-semibold text-foreground group-hover:text-primary">
                      {t.title}
                    </h3>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <span>{t.category.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getThreadTypeLabel(t.threadType)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeDate(t.createdAt)}</span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1 text-xs tabular-nums text-muted-foreground">
                  {t.status === "solved" && (
                    <span className="inline-flex items-center gap-1 font-medium text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Đã giải
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="h-3.5 w-3.5" />
                    {t.replyCount}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}

        <UrlPaginationBar
          ariaLabel="Phân trang bài viết thành viên"
          basePath={`/members/${member.id}`}
          page={member.threadsPage}
          totalPages={member.threadsTotalPages}
          totalCount={member.threadsCount}
          pageSize={pageSize}
          defaultPageSize={10}
          pageSizeOptions={[5, 10, 20, 30]}
          itemLabel="bài viết"
        />
      </section>
    </div>
  );
}
