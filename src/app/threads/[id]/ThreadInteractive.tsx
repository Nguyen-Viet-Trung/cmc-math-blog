"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Zap } from "lucide-react";
import { toggleBookmarkAction } from "@/app/actions/collections";
import { deleteOwnThreadAction } from "@/app/actions/forum";
import { ThreadArticleCard } from "@/app/threads/[id]/_components/ThreadArticleCard";
import { ThreadReplyComposer } from "@/app/threads/[id]/_components/ThreadReplyComposer";
import { ThreadReplyList } from "@/app/threads/[id]/_components/ThreadReplyList";
import type {
  ThreadReplyContext,
  ThreadReplyFeedback,
} from "@/app/threads/[id]/_components/reply-types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { ReportTarget } from "@/components/ReportContentModal";
import { Alert } from "@/components/ui/alert";
import { useRefreshAppSession } from "@/hooks/useAppSession";
import { useThreadDiscussion } from "@/hooks/useThreadDiscussion";
import { isChallengeBlindActive } from "@/lib/rules";
import type { ReplyItem, ThreadDetail, UserProfile } from "@/lib/types";

const ThreadAdminBar = dynamic(
  () =>
    import("@/app/threads/[id]/_components/ThreadAdminBar").then(
      (m) => m.ThreadAdminBar
    ),
  { ssr: false }
);

const ReportContentModal = dynamic(
  () =>
    import("@/components/ReportContentModal").then(
      (m) => m.ReportContentModal
    ),
  { ssr: false }
);

export function ThreadInteractive({
  thread,
  viewer,
}: {
  thread: ThreadDetail;
  viewer: UserProfile | null;
}) {
  const router = useRouter();
  const refreshSession = useRefreshAppSession();
  const [isEditingThread, setIsEditingThread] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingThread, setDeletingThread] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [bookmarked, setBookmarked] = useState(thread.viewerBookmarked);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [replyTarget, setReplyTarget] = useState<ReplyItem | null>(null);
  const [quoteSnippet, setQuoteSnippet] = useState<{
    text: string;
    seq: number;
  } | null>(null);
  const [clientNowMs, setClientNowMs] = useState<number | null>(null);
  const [viewCount, setViewCount] = useState(thread.viewCount);
  const [feedback, setFeedback] = useState<ThreadReplyFeedback | null>(null);

  useEffect(() => {
    setViewCount(thread.viewCount);
  }, [thread.id, thread.viewCount]);

  useEffect(() => {
    setClientNowMs(Date.now());
  }, []);

  const viewTrackedRef = useRef<string | null>(null);
  useEffect(() => {
    if (viewTrackedRef.current === thread.id) return;
    viewTrackedRef.current = thread.id;
    let active = true;
    void fetch(`/api/threads/${thread.id}/view`, {
      method: "POST",
      keepalive: true,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { viewCount?: unknown } | null) => {
        if (
          active &&
          data &&
          typeof data.viewCount === "number" &&
          Number.isFinite(data.viewCount)
        ) {
          setViewCount(data.viewCount);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [thread.id]);

  const {
    discussion,
    isFetching,
    realtimeState,
    onlineCount,
    liveToast,
    broadcastUpdate,
    invalidateDiscussion,
    pendingReplyIds,
    postReplyMutation,
    toggleUpvoteMutation,
    acceptReplyMutation,
    awardChallengeMutation,
    toggleBestExplanationVoteMutation,
    markBestExplanationMutation,
    saveTeacherNoteMutation,
  } = useThreadDiscussion({
    threadId: thread.id,
    initialSnapshot: {
      status: thread.status,
      threadType: thread.threadType,
      challengeEndsAt: thread.challengeEndsAt,
      acceptedReplyId: thread.acceptedReplyId,
      bountyPoints: thread.bountyPoints,
      authorRewardPoints: thread.authorRewardPoints,
      isPinned: thread.isPinned,
      replyCount: thread.replyCount,
      hiddenRepliesCount: thread.hiddenRepliesCount,
      replies: thread.replies,
    },
    viewer,
  });

  const isThreadOwner = viewer?.id === thread.author.id;
  const isAdmin = viewer?.role === "admin";
  const isArticleThread =
    discussion.threadType === "news" || discussion.threadType === "research";
  const isChallengeThread = discussion.threadType === "challenge";
  const isBlindChallenge = isChallengeBlindActive(
    discussion.threadType,
    discussion.status,
    discussion.challengeEndsAt
  );
  const canEditThread =
    (isThreadOwner && discussion.status !== "closed") || isAdmin;
  const canDeleteOwnThread =
    isThreadOwner &&
    !isAdmin &&
    discussion.status === "open" &&
    discussion.acceptedReplyId === null;
  const canChooseAccepted =
    !isArticleThread &&
    !isChallengeThread &&
    discussion.status === "open" &&
    discussion.acceptedReplyId === null &&
    (isThreadOwner || isAdmin);
  const canAwardChallenge = isChallengeThread && isAdmin;
  const isThreadEdited = Boolean(
    thread.updatedAt &&
      new Date(thread.updatedAt).getTime() -
        new Date(thread.createdAt).getTime() >
        5000
  );

  const replyContext = useMemo<ThreadReplyContext>(
    () => ({
      threadId: thread.id,
      threadAuthorId: thread.author.id,
      viewerId: viewer?.id ?? null,
      isThreadOwner,
      isAdmin,
      bountyPoints: discussion.bountyPoints,
      status: discussion.status,
      isArticleThread,
      isChallengeThread,
      canChooseAccepted,
      canAwardChallenge,
    }),
    [
      thread.id,
      thread.author.id,
      viewer?.id,
      isThreadOwner,
      isAdmin,
      discussion.bountyPoints,
      discussion.status,
      isArticleThread,
      isChallengeThread,
      canChooseAccepted,
      canAwardChallenge,
    ]
  );

  const handleToggleBookmark = useCallback(async () => {
    if (!viewer) {
      setFeedback({
        type: "error",
        text: "Vui lòng đăng nhập để lưu bài toán vào Sổ tay cá nhân.",
      });
      return;
    }
    if (bookmarkBusy) return;
    const prev = bookmarked;
    setBookmarked(!prev);
    setBookmarkBusy(true);
    try {
      const res = await toggleBookmarkAction(thread.id);
      if (!res.ok) {
        setBookmarked(prev);
        setFeedback({ type: "error", text: res.error || "Không thể cập nhật sổ tay." });
        return;
      }
      setBookmarked(Boolean(res.bookmarked));
    } catch {
      setBookmarked(prev);
      setFeedback({ type: "error", text: "Lỗi mạng khi cập nhật sổ tay." });
    } finally {
      setBookmarkBusy(false);
    }
  }, [viewer, bookmarkBusy, bookmarked, thread.id]);

  const acceptMutate = acceptReplyMutation.mutateAsync;
  const awardMutate = awardChallengeMutation.mutateAsync;
  const upvoteMutate = toggleUpvoteMutation.mutateAsync;
  const postReplyMutate = postReplyMutation.mutateAsync;
  const explanationVoteMutate = toggleBestExplanationVoteMutation.mutateAsync;
  const markBestMutate = markBestExplanationMutation.mutateAsync;
  const saveNoteMutate = saveTeacherNoteMutation.mutateAsync;

  const handleAccept = useCallback(
    async (replyId: string) => {
      setFeedback(null);
      try {
        const res = await acceptMutate(replyId);
        setFeedback({
          type: "success",
          text: res.message || "Đã cộng điểm cho lời giải đúng!",
        });
        await refreshSession();
      } catch (err) {
        setFeedback({
          type: "error",
          text: err instanceof Error ? err.message : "Không thể xác nhận lời giải đúng.",
        });
      }
    },
    [acceptMutate, refreshSession]
  );

  const handleAwardChallenge = useCallback(
    async (replyId: string) => {
      setFeedback(null);
      try {
        const res = await awardMutate(replyId);
        setFeedback({
          type: "success",
          text: res.message || "Đã chấm đúng và trao điểm Thử thách Tuần!",
        });
        await refreshSession();
      } catch (err) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Không thể chấm thưởng bài nộp thử thách.",
        });
      }
    },
    [awardMutate, refreshSession]
  );

  const handleUpvote = useCallback(
    async (replyId: string) => {
      if (!viewer) {
        setFeedback({
          type: "error",
          text: "Vui lòng đăng nhập để bấm cảm ơn lời giải.",
        });
        return;
      }
      try {
        await upvoteMutate(replyId);
      } catch (err) {
        setFeedback({
          type: "error",
          text: err instanceof Error ? err.message : "Không thể cập nhật lượt cảm ơn.",
        });
      }
    },
    [viewer, upvoteMutate]
  );

  const handleToggleExplanationVote = useCallback(
    async (replyId: string) => {
      if (!viewer) {
        setFeedback({
          type: "error",
          text: "Vui lòng đăng nhập để bình chọn Lời giải dễ hiểu.",
        });
        return;
      }
      try {
        await explanationVoteMutate(replyId);
      } catch (err) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Không thể cập nhật bình chọn Lời giải dễ hiểu.",
        });
      }
    },
    [viewer, explanationVoteMutate]
  );

  const handleMarkBestExplanation = useCallback(
    async (replyId: string, value: boolean) => {
      setFeedback(null);
      try {
        await markBestMutate({ replyId, value });
        setFeedback({
          type: "success",
          text: value
            ? "Đã đánh dấu Lời giải dễ hiểu nhất!"
            : "Đã gỡ đánh dấu Lời giải dễ hiểu nhất.",
        });
      } catch (err) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Không thể cập nhật Lời giải dễ hiểu nhất.",
        });
      }
    },
    [markBestMutate]
  );

  const handleSaveTeacherNote = useCallback(
    async (replyId: string, note: string): Promise<boolean> => {
      setFeedback(null);
      try {
        const res = await saveNoteMutate({ replyId, note });
        setFeedback({
          type: "success",
          text: res.teacherNote
            ? "Đã lưu nhận xét của Giáo viên!"
            : "Đã xóa nhận xét của Giáo viên.",
        });
        return true;
      } catch (err) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Không thể lưu nhận xét của Giáo viên.",
        });
        return false;
      }
    },
    [saveNoteMutate]
  );

  const handlePostReply = useCallback(
    async (input: {
      content: string;
      imageUrls: string[];
      parentReplyId?: string | null;
      approachLabel?: string;
    }) => {
      setFeedback(null);
      await postReplyMutate(input);
    },
    [postReplyMutate]
  );

  const handleQuote = useCallback((reply: ReplyItem) => {
    const excerpt = reply.content
      .replace(/\r\n/g, "\n")
      .split("\n")
      .slice(0, 3)
      .map((line) => `> ${line}`)
      .join("\n");
    const quoted = `> **${reply.author.displayName}** viết:\n${excerpt}`;
    setQuoteSnippet((prev) => ({ text: quoted, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const handleRequestReportReply = useCallback((reply: ReplyItem) => {
    setReportTarget({
      targetType: "reply",
      targetId: reply.id,
      targetTitle: `Bình luận của ${reply.author.displayName}`,
    });
  }, []);

  const handleRefresh = useCallback(() => {
    void invalidateDiscussion();
  }, [invalidateDiscussion]);

  async function handleDeleteOwnThread() {
    setDeletingThread(true);
    try {
      const res = await deleteOwnThreadAction(thread.id);
      if (!res.ok) {
        setConfirmDeleteOpen(false);
        setFeedback({ type: "error", text: res.error || "Không thể xóa bài viết." });
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setConfirmDeleteOpen(false);
      setFeedback({
        type: "error",
        text: "Không thể kết nối máy chủ khi xóa bài viết.",
      });
    } finally {
      setDeletingThread(false);
    }
  }

  async function handleModerated(refreshSessionAlso = false) {
    await broadcastUpdate("moderated");
    await invalidateDiscussion();
    if (refreshSessionAlso) await refreshSession();
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <ThreadArticleCard
        thread={thread}
        viewCount={viewCount}
        discussion={discussion}
        viewer={viewer}
        isThreadOwner={isThreadOwner}
        isArticleThread={isArticleThread}
        isChallengeThread={isChallengeThread}
        isBlindChallenge={isBlindChallenge}
        canEditThread={canEditThread}
        canDeleteOwnThread={canDeleteOwnThread}
        isThreadEdited={isThreadEdited}
        isEditingThread={isEditingThread}
        bookmarked={bookmarked}
        bookmarkBusy={bookmarkBusy}
        deletingThread={deletingThread}
        clientNowMs={clientNowMs}
        onToggleBookmark={() => void handleToggleBookmark()}
        onStartEdit={() => {
          setFeedback(null);
          setIsEditingThread(true);
        }}
        onCancelEdit={() => setIsEditingThread(false)}
        onSavedEdit={() => {
          setIsEditingThread(false);
          setFeedback({ type: "success", text: "Đã lưu chỉnh sửa bài viết!" });
          router.refresh();
        }}
        onRequestDelete={() => setConfirmDeleteOpen(true)}
        onRequestReport={() =>
          setReportTarget({
            targetType: "thread",
            targetId: thread.id,
            targetTitle: thread.title,
          })
        }
        onFeedback={setFeedback}
      />

      {isAdmin && (
        <ThreadAdminBar
          threadId={thread.id}
          authorDisplayName={thread.author.displayName}
          status={discussion.status}
          threadType={discussion.threadType}
          challengeEndsAt={discussion.challengeEndsAt}
          isPinned={discussion.isPinned}
          bountyPoints={discussion.bountyPoints}
          isArticleThread={isArticleThread}
          onModerated={handleModerated}
          onFeedback={setFeedback}
        />
      )}

      <div aria-live="polite" className="flex flex-col gap-3 empty:hidden">
        {liveToast && (
          <Alert variant="info" className="flex items-center gap-2">
            <Zap className="size-4 shrink-0" aria-hidden="true" />
            <span>{liveToast}</span>
          </Alert>
        )}
        {feedback && (
          <Alert variant={feedback.type === "success" ? "success" : "destructive"}>
            {feedback.text}
          </Alert>
        )}
      </div>

      <ThreadReplyList
        replies={discussion.replies}
        hiddenRepliesCount={discussion.hiddenRepliesCount}
        challengeEndsAt={discussion.challengeEndsAt}
        isBlindChallenge={isBlindChallenge}
        context={replyContext}
        realtimeState={realtimeState}
        onlineCount={onlineCount}
        isFetching={isFetching}
        pendingReplyIds={pendingReplyIds}
        onRefresh={handleRefresh}
        onUpvote={handleUpvote}
        onToggleExplanationVote={handleToggleExplanationVote}
        onMarkBestExplanation={handleMarkBestExplanation}
        onSaveTeacherNote={handleSaveTeacherNote}
        onAccept={handleAccept}
        onAwardChallenge={handleAwardChallenge}
        onReplyTo={setReplyTarget}
        onQuote={handleQuote}
        onRequestReport={handleRequestReportReply}
        onFeedback={setFeedback}
      />

      <ThreadReplyComposer
        threadId={thread.id}
        status={discussion.status}
        viewer={viewer}
        isArticleThread={isArticleThread}
        isChallengeThread={isChallengeThread}
        isBlindChallenge={isBlindChallenge}
        bountyPoints={discussion.bountyPoints}
        replyTarget={replyTarget}
        quoteSnippet={quoteSnippet}
        isSubmitting={postReplyMutation.isPending}
        onClearReplyTarget={() => setReplyTarget(null)}
        onSubmit={handlePostReply}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Xóa bài viết vĩnh viễn?"
        description="Bài viết cùng toàn bộ hình ảnh đính kèm sẽ bị xóa và không thể khôi phục."
        confirmLabel="Xóa bài viết"
        confirmVariant="destructive"
        isLoading={deletingThread}
        onConfirm={handleDeleteOwnThread}
      />

      {reportTarget && (
        <ReportContentModal
          key={`${reportTarget.targetType}-${reportTarget.targetId}`}
          open={Boolean(reportTarget)}
          target={reportTarget}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setReportTarget(null);
          }}
        />
      )}
    </div>
  );
}
