"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Award,
  Bookmark,
  CheckCircle2,
  Clock,
  Flag,
  Flame,
  FlaskConical,
  Gift,
  Layers,
  Newspaper,
  Pencil,
  Pin,
  Trash2,
  Users,
} from "lucide-react";
import { MathContent } from "@/components/MathContent";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { FEATURE_FLAGS } from "@/lib/feature-flags";
import { formatDateTimeVN, formatRemainingTime } from "@/lib/format";
import type {
  ThreadDetail,
  ThreadDiscussionSnapshot,
  UserProfile,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import type { ThreadReplyFeedback } from "./reply-types";

const ThreadEditForm = dynamic(
  () =>
    import("@/app/threads/[id]/_components/ThreadEditForm").then(
      (m) => m.ThreadEditForm
    ),
  {
    loading: () => <Skeleton className="h-40 w-full rounded-lg" />,
  }
);

interface ThreadArticleCardProps {
  thread: ThreadDetail;
  viewCount: number;
  discussion: ThreadDiscussionSnapshot;
  viewer: UserProfile | null;
  isThreadOwner: boolean;
  isArticleThread: boolean;
  isChallengeThread: boolean;
  isBlindChallenge: boolean;
  canEditThread: boolean;
  canDeleteOwnThread: boolean;
  isThreadEdited: boolean;
  isEditingThread: boolean;
  bookmarked: boolean;
  bookmarkBusy: boolean;
  deletingThread: boolean;
  clientNowMs: number | null;
  onToggleBookmark: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSavedEdit: () => Promise<void> | void;
  onRequestDelete: () => void;
  onRequestReport: () => void;
  onFeedback: (feedback: ThreadReplyFeedback | null) => void;
}

export function ThreadArticleCard({
  thread,
  viewCount,
  discussion,
  viewer,
  isThreadOwner,
  isArticleThread,
  isChallengeThread,
  isBlindChallenge,
  canEditThread,
  canDeleteOwnThread,
  isThreadEdited,
  isEditingThread,
  bookmarked,
  bookmarkBusy,
  deletingThread,
  clientNowMs,
  onToggleBookmark,
  onStartEdit,
  onCancelEdit,
  onSavedEdit,
  onRequestDelete,
  onRequestReport,
  onFeedback,
}: ThreadArticleCardProps) {
  return (
    <Card className="p-5 sm:p-8">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {discussion.isPinned && (
              <Badge variant="destructive">
                <Pin className="h-3 w-3" />
                Đã ghim
              </Badge>
            )}
            {isChallengeThread && (
              <Badge variant="bounty">
                <Flame className="h-3 w-3 text-bounty" />
                Thử thách Tuần
              </Badge>
            )}
            {discussion.threadType === "news" && (
              <Badge variant="default">
                <Newspaper className="h-3 w-3" />
                News
              </Badge>
            )}
            {discussion.threadType === "research" && (
              <Badge variant="default">
                <FlaskConical className="h-3 w-3" />
                Research
              </Badge>
            )}
            <Badge variant="subtle">{thread.category.name}</Badge>
            <Badge variant="outline">{thread.gradeTag}</Badge>
            {FEATURE_FLAGS.studyGroups && thread.group && (
              <Link
                href={`/groups/${thread.group.slug}`}
                prefetch={false}
                className="inline-flex items-center gap-1 rounded border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary transition-colors hover:bg-primary/15"
              >
                <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
                {thread.group.name}
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {discussion.authorRewardPoints > 0 && (
              <Badge variant="bounty">
                <Gift className="h-3.5 w-3.5 text-bounty" />
                Admin thưởng tác giả +{discussion.authorRewardPoints}đ
              </Badge>
            )}
            {isChallengeThread && discussion.challengeEndsAt && (
              <Badge variant={isBlindChallenge ? "bounty" : "outline"}>
                <Clock className="h-3 w-3" />
                {isBlindChallenge
                  ? clientNowMs !== null
                    ? formatRemainingTime(
                        discussion.challengeEndsAt,
                        clientNowMs
                      )
                    : `Hạn nộp: ${formatDateTimeVN(discussion.challengeEndsAt)}`
                  : `Đã công bố (${formatDateTimeVN(discussion.challengeEndsAt)})`}
              </Badge>
            )}
            {discussion.status === "closed" ? (
              <Badge variant="secondary">Chủ đề đã đóng</Badge>
            ) : isChallengeThread ? (
              <Badge variant="bounty">
                <Award className="h-3.5 w-3.5 text-bounty" />+
                {discussion.bountyPoints}đ / mỗi lời giải đúng
              </Badge>
            ) : isArticleThread ? null : discussion.status === "solved" ? (
              <Badge variant="successSolid">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Đã giải quyết (+{discussion.bountyPoints} điểm đã trao)
              </Badge>
            ) : (
              <Badge variant="bounty">
                <Award className="h-3.5 w-3.5 text-bounty" />
                Treo thưởng +{discussion.bountyPoints} điểm
              </Badge>
            )}
          </div>
        </div>

        {thread.collections.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <Layers className="h-3.5 w-3.5" />
              Thuộc chuyên đề:
            </span>
            {thread.collections.map((col) => (
              <Link
                key={col.id}
                href={`/collections/${col.slug}`}
                prefetch={false}
                className="rounded border border-primary/25 bg-primary/5 px-2 py-0.5 text-[11px] font-medium text-primary transition-colors hover:bg-primary/15"
              >
                {col.title}
              </Link>
            ))}
          </div>
        )}

        {isEditingThread ? (
          <ThreadEditForm
            threadId={thread.id}
            initialTitle={thread.title}
            initialGradeTag={thread.gradeTag}
            initialContent={thread.content}
            initialImageUrls={thread.imageUrls}
            onSaved={async () => {
              await onSavedEdit();
            }}
            onCancel={onCancelEdit}
            onError={(msg) => onFeedback({ type: "error", text: msg })}
          />
        ) : (
          <>
            <h1 className="heading-1">{thread.title}</h1>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Avatar className="h-6 w-6">
                  <AvatarImage
                    src={thread.author.avatarUrl ?? undefined}
                    alt={thread.author.displayName}
                  />
                  <AvatarFallback className="text-[11px]">
                    {thread.author.displayName.slice(0, 1).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <Link
                  href={`/members/${thread.author.id}`}
                  prefetch={false}
                  className="text-xs font-semibold text-foreground hover:text-primary"
                >
                  {thread.author.displayName}
                  {thread.author.nickname ? (
                    <span className="ml-1 font-normal text-muted-foreground">
                      ({thread.author.nickname})
                    </span>
                  ) : null}
                </Link>
                <span className="text-xs tabular-nums text-muted-foreground">
                  ({thread.author.gradeLevel}) •{" "}
                  {formatDateTimeVN(thread.createdAt)}
                  {isThreadEdited && (
                    <span className="ml-1 italic">(đã chỉnh sửa)</span>
                  )}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="text-xs tabular-nums text-muted-foreground">
                  {viewCount} lượt xem
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant={bookmarked ? "secondary" : "ghost"}
                  disabled={bookmarkBusy}
                  aria-pressed={bookmarked}
                  onClick={onToggleBookmark}
                  className={cn(
                    "h-7 px-2 text-xs",
                    bookmarked
                      ? "font-semibold text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  title={bookmarked ? "Bỏ khỏi Sổ tay" : "Lưu vào Sổ tay"}
                >
                  <Bookmark
                    aria-hidden="true"
                    className={cn("size-3.5", bookmarked && "fill-current")}
                  />
                  {bookmarked ? "Đã lưu" : "Lưu sổ tay"}
                </Button>
                {canEditThread && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={onStartEdit}
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Sửa bài
                  </Button>
                )}
                {canDeleteOwnThread && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={deletingThread}
                    onClick={onRequestDelete}
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa bài
                  </Button>
                )}
                {FEATURE_FLAGS.communitySafety && viewer && !isThreadOwner && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={onRequestReport}
                    aria-label={`Báo cáo bài viết ${thread.title}`}
                    title="Báo cáo bài viết vi phạm"
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Báo cáo</span>
                  </Button>
                )}
              </div>
            </div>

            <Separator />

            <MathContent content={thread.content} imageUrls={thread.imageUrls} />
          </>
        )}
      </div>
    </Card>
  );
}
