"use client";

import { useMemo, useState } from "react";
import {
  Compass,
  EyeOff,
  MessageSquare,
  Radio,
  RefreshCw,
  Users,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import type {
  PendingReplyIds,
  RealtimeConnectionState,
} from "@/hooks/useThreadDiscussion";
import {
  collectDistinctApproaches,
  hasCollaborativeSortOptions,
  sanitizeApproachLabel,
  sortAndFilterRootReplies,
  type ReplySortMode,
} from "@/lib/collaborative-rules";
import { FEATURE_FLAGS } from "@/lib/feature-flags";
import { formatDateTimeVN } from "@/lib/format";
import type { ReplyItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ReplySortBar } from "./ReplySortBar";
import { ThreadReplyCard } from "./ThreadReplyCard";
import type { ThreadReplyActions, ThreadReplyContext } from "./reply-types";

interface ThreadReplyListProps {
  replies: ReplyItem[];
  hiddenRepliesCount: number;
  challengeEndsAt: string | null;
  isBlindChallenge: boolean;
  context: ThreadReplyContext;
  realtimeState: RealtimeConnectionState;
  onlineCount: number;
  isFetching: boolean;
  pendingReplyIds: PendingReplyIds;
  onRefresh: () => void;
  onUpvote: (replyId: string) => void;
  onToggleExplanationVote: (replyId: string) => void;
  onMarkBestExplanation: (replyId: string, value: boolean) => void;
  onSaveTeacherNote: (replyId: string, note: string) => Promise<boolean>;
  onAccept: (replyId: string) => Promise<void> | void;
  onAwardChallenge: (replyId: string) => Promise<void> | void;
  onReplyTo: (reply: ReplyItem) => void;
  onQuote: (reply: ReplyItem) => void;
  onRequestReport: (reply: ReplyItem) => void;
  onFeedback: ThreadReplyActions["onFeedback"];
}

export function ThreadReplyList({
  replies,
  hiddenRepliesCount,
  challengeEndsAt,
  isBlindChallenge,
  context,
  realtimeState,
  onlineCount,
  isFetching,
  pendingReplyIds,
  onRefresh,
  onUpvote,
  onToggleExplanationVote,
  onMarkBestExplanation,
  onSaveTeacherNote,
  onAccept,
  onAwardChallenge,
  onReplyTo,
  onQuote,
  onRequestReport,
  onFeedback,
}: ThreadReplyListProps) {
  const [acceptTarget, setAcceptTarget] = useState<ReplyItem | null>(null);
  const [challengeTarget, setChallengeTarget] = useState<ReplyItem | null>(
    null
  );
  const [sortMode, setSortMode] = useState<ReplySortMode>("default");
  const [selectedApproach, setSelectedApproach] = useState<string | null>(null);

  const {
    bountyPoints,
    status,
    isArticleThread,
    isChallengeThread,
    isThreadOwner,
    isAdmin,
  } = context;

  const grouped = useMemo(() => {
    const idSet = new Set(replies.map((r) => r.id));
    const roots: ReplyItem[] = [];
    const childrenMap = new Map<string, ReplyItem[]>();
    for (const r of replies) {
      if (r.parentReplyId && idSet.has(r.parentReplyId)) {
        const list = childrenMap.get(r.parentReplyId) ?? [];
        list.push(r);
        childrenMap.set(r.parentReplyId, list);
      } else {
        roots.push(r);
      }
    }
    return { roots, childrenMap };
  }, [replies]);

  const distinctApproaches = useMemo(
    () => collectDistinctApproaches(grouped.roots),
    [grouped.roots]
  );

  const showSortBar =
    FEATURE_FLAGS.collaborativeSolving &&
    !isArticleThread &&
    hasCollaborativeSortOptions(grouped.roots);

  const effectiveSelectedApproach =
    selectedApproach &&
    distinctApproaches.some((a) => a.label === selectedApproach)
      ? selectedApproach
      : null;

  const displayedRoots = useMemo(
    () =>
      showSortBar
        ? sortAndFilterRootReplies(
            grouped.roots,
            sortMode,
            effectiveSelectedApproach
          )
        : grouped.roots,
    [showSortBar, grouped.roots, sortMode, effectiveSelectedApproach]
  );

  const compareGroups = useMemo(() => {
    if (!showSortBar || sortMode !== "compare_approaches") return null;
    const sections: Array<{ label: string; items: ReplyItem[] }> = [];
    for (const root of displayedRoots) {
      const normalized = sanitizeApproachLabel(root.approachLabel);
      const groupLabel = normalized || "Chưa gắn hướng tiếp cận";
      const last = sections[sections.length - 1];
      if (last && last.label === groupLabel) {
        last.items.push(root);
      } else {
        sections.push({ label: groupLabel, items: [root] });
      }
    }
    return sections;
  }, [showSortBar, sortMode, displayedRoots]);

  const replyActions = useMemo<ThreadReplyActions>(
    () => ({
      onRefresh,
      onUpvote,
      onToggleExplanationVote,
      onMarkBestExplanation,
      onSaveTeacherNote,
      onRequestAccept: setAcceptTarget,
      onRequestAwardChallenge: setChallengeTarget,
      onReplyTo,
      onQuote,
      onRequestReport,
      onFeedback,
    }),
    [
      onRefresh,
      onUpvote,
      onToggleExplanationVote,
      onMarkBestExplanation,
      onSaveTeacherNote,
      onReplyTo,
      onQuote,
      onRequestReport,
      onFeedback,
    ]
  );

  const totalCountDisplay = replies.length + hiddenRepliesCount;

  function renderReplyCard(reply: ReplyItem, isNested: boolean) {
    return (
      <ThreadReplyCard
        key={reply.id}
        reply={reply}
        isNested={isNested}
        context={context}
        actions={replyActions}
        isUpvoting={pendingReplyIds.upvoting === reply.id}
        isAccepting={pendingReplyIds.accepting === reply.id}
        isAwardingChallenge={pendingReplyIds.awardingChallenge === reply.id}
        isVotingExplanation={pendingReplyIds.votingExplanation === reply.id}
        isMarkingBestExplanation={
          pendingReplyIds.markingBestExplanation === reply.id
        }
        isSavingTeacherNote={pendingReplyIds.savingTeacherNote === reply.id}
      />
    );
  }

  function renderRootBranch(root: ReplyItem) {
    const children = grouped.childrenMap.get(root.id) ?? [];
    return (
      <div
        key={root.id}
        className="space-y-2.5 [content-visibility:auto] [contain-intrinsic-size:auto_220px]"
      >
        {renderReplyCard(root, false)}
        {children.length > 0 && (
          <div className="ml-3 space-y-2.5 border-l-2 border-border pl-3.5 sm:ml-7 sm:pl-4">
            {children.map((child) => renderReplyCard(child, true))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="heading-2 tabular-nums">
            {totalCountDisplay}{" "}
            {isChallengeThread
              ? "Bài nộp & Thảo luận"
              : isArticleThread
                ? "Bình luận & Thảo luận"
                : "Lời giải & Thảo luận"}
          </h2>

          <Badge variant={realtimeState === "live" ? "success" : "outline"}>
            <Radio className="h-3 w-3" aria-hidden="true" />
            {realtimeState === "live"
              ? "Trực tuyến tự động"
              : realtimeState === "connecting"
                ? "Đang kết nối..."
                : "Đồng bộ tự động"}
          </Badge>

          {realtimeState === "live" && (
            <Badge variant="outline" className="tabular-nums">
              <Users className="h-3 w-3" aria-hidden="true" />
              {onlineCount} đang xem
            </Badge>
          )}

          <Button
            size="sm"
            variant="ghost"
            disabled={isFetching}
            aria-busy={isFetching}
            onClick={onRefresh}
          >
            <RefreshCw
              aria-hidden="true"
              className={cn("h-3.5 w-3.5", isFetching && "animate-spin")}
            />
            Làm mới
          </Button>
        </div>

        {!isArticleThread && !isChallengeThread && isThreadOwner && status === "open" && (
          <p className="text-xs font-bold text-primary">
            Bạn là tác giả đề bài — hãy chọn lời giải đúng nhất để trao +
            {bountyPoints} điểm!
          </p>
        )}
      </div>

      {isBlindChallenge && (
        <Alert variant="info" className="text-xs">
          <div className="flex items-start gap-2">
            <EyeOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                Chế độ Thi Ẩn Bài (Blind Submission) đang bật
                {hiddenRepliesCount > 0
                  ? ` — Hiện có ${hiddenRepliesCount} bài nộp của các bạn khác đang chờ công bố.`
                  : "."}
              </p>
              <p className="opacity-90">
                {isAdmin || isThreadOwner
                  ? "Bạn đang xem toàn bộ bài nộp với quyền Ban Tổ Chức / Admin."
                  : "Để đảm bảo công bằng, bạn chỉ nhìn thấy bài nộp của chính mình cho tới khi hết hạn."}
                {challengeEndsAt
                  ? ` Toàn bộ bài nộp sẽ tự động công khai vào lúc ${formatDateTimeVN(challengeEndsAt)}.`
                  : ""}
              </p>
            </div>
          </div>
        </Alert>
      )}

      {showSortBar && (
        <ReplySortBar
          sortMode={sortMode}
          onChangeSortMode={setSortMode}
          approaches={distinctApproaches}
          selectedApproach={effectiveSelectedApproach}
          onSelectApproach={setSelectedApproach}
        />
      )}

      {showSortBar && effectiveSelectedApproach && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/25 bg-primary/5 px-3 py-1.5 text-xs">
          <span className="tabular-nums text-foreground">
            Đang hiển thị{" "}
            <strong>
              {displayedRoots.length}/{grouped.roots.length}
            </strong>{" "}
            lời giải theo hướng{" "}
            <strong className="text-primary">{effectiveSelectedApproach}</strong>
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setSelectedApproach(null)}
            className="h-6 px-2 text-xs text-primary hover:bg-primary/10 hover:text-primary"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            Xóa bộ lọc
          </Button>
        </div>
      )}

      {grouped.roots.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MessageSquare aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              {isChallengeThread
                ? hiddenRepliesCount > 0
                  ? `Đang có ${hiddenRepliesCount} bài nộp ẩn`
                  : "Chưa có bài nộp nào"
                : isArticleThread
                  ? "Chưa có bình luận nào"
                  : "Chưa có lời giải nào"}
            </EmptyTitle>
            <EmptyDescription>
              {isChallengeThread ? (
                <>
                  Hãy gửi lời giải của bạn cho Thử thách Tuần để giành{" "}
                  <strong className="text-bounty">+{bountyPoints} điểm</strong>!
                </>
              ) : isArticleThread ? (
                "Hãy chia sẻ góc nhìn hoặc câu hỏi của bạn về bài viết này!"
              ) : (
                <>
                  Hãy gửi lời giải đầu tiên để nhận{" "}
                  <strong className="text-bounty">+{bountyPoints} điểm</strong>!
                </>
              )}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : displayedRoots.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Compass aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>Không có lời giải phù hợp bộ lọc</EmptyTitle>
            <EmptyDescription>
              Hãy xóa bộ lọc hướng tiếp cận để xem lại toàn bộ{" "}
              {grouped.roots.length} lời giải của bài toán này.
            </EmptyDescription>
          </EmptyHeader>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setSelectedApproach(null)}
          >
            Hiển thị tất cả lời giải
          </Button>
        </Empty>
      ) : compareGroups ? (
        <div className="space-y-6">
          {compareGroups.map((group) => (
            <section key={group.label} className="space-y-3">
              <div className="flex items-center gap-2 border-b border-border/80 pb-1.5">
                <Compass
                  className="h-3.5 w-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                  {group.label}
                </h3>
                <span className="text-xs tabular-nums text-muted-foreground">
                  ({group.items.length} lời giải)
                </span>
              </div>
              <div className="space-y-4">
                {group.items.map(renderRootBranch)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {displayedRoots.map(renderRootBranch)}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(acceptTarget)}
        onOpenChange={(open) => {
          if (!open) setAcceptTarget(null);
        }}
        title="Xác nhận chọn lời giải đúng?"
        description={
          acceptTarget
            ? `Hệ thống sẽ tự động cộng +${bountyPoints} điểm cho ${acceptTarget.author.displayName} và đánh dấu bài toán là "Đã giải quyết". Thao tác này không thể tự hoàn tác.`
            : ""
        }
        confirmLabel={`Xác nhận & trao +${bountyPoints} điểm`}
        confirmVariant="success"
        isLoading={Boolean(pendingReplyIds.accepting)}
        onConfirm={async () => {
          if (!acceptTarget) return;
          const targetId = acceptTarget.id;
          setAcceptTarget(null);
          await onAccept(targetId);
        }}
      />

      <ConfirmDialog
        open={Boolean(challengeTarget)}
        onOpenChange={(open) => {
          if (!open) setChallengeTarget(null);
        }}
        title="Chấm đúng bài nộp Thử thách Tuần?"
        description={
          challengeTarget
            ? `Hệ thống sẽ cộng +${bountyPoints} điểm cho ${challengeTarget.author.displayName}. Bạn vẫn có thể chấm đúng cho các học sinh khác có lời giải đạt yêu cầu.`
            : ""
        }
        confirmLabel={`Chấm đúng & trao +${bountyPoints}đ`}
        confirmVariant="success"
        isLoading={Boolean(pendingReplyIds.awardingChallenge)}
        onConfirm={async () => {
          if (!challengeTarget) return;
          const targetId = challengeTarget.id;
          setChallengeTarget(null);
          await onAwardChallenge(targetId);
        }}
      />
    </div>
  );
}
