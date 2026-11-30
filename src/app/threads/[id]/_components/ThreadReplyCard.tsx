"use client";

import { memo, useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Compass,
  CornerDownRight,
  Flag,
  Flame,
  Loader2,
  Pencil,
  Quote,
  Sparkles,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { deleteOwnReplyAction } from "@/app/actions/forum";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { MathContent } from "@/components/MathContent";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { FEATURE_FLAGS } from "@/lib/feature-flags";
import { formatDateTimeVN } from "@/lib/format";
import type { ReplyItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ReplyCollaborativeBar } from "./ReplyCollaborativeBar";
import { ReplyEditForm } from "./ReplyEditForm";
import { TeacherNoteEditor } from "./TeacherNoteEditor";
import type { ThreadReplyActions, ThreadReplyContext } from "./reply-types";

function isEdited(createdAt: string, updatedAt?: string): boolean {
  if (!updatedAt) return false;
  return new Date(updatedAt).getTime() - new Date(createdAt).getTime() > 5000;
}

export interface ThreadReplyCardProps {
  reply: ReplyItem;
  isNested?: boolean;
  context: ThreadReplyContext;
  actions: ThreadReplyActions;
  isUpvoting: boolean;
  isAccepting: boolean;
  isAwardingChallenge: boolean;
  isVotingExplanation: boolean;
  isMarkingBestExplanation: boolean;
  isSavingTeacherNote: boolean;
}

export const ThreadReplyCard = memo(function ThreadReplyCard({
  reply: r,
  isNested = false,
  context,
  actions,
  isUpvoting,
  isAccepting,
  isAwardingChallenge,
  isVotingExplanation,
  isMarkingBestExplanation,
  isSavingTeacherNote,
}: ThreadReplyCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [guestHint, setGuestHint] = useState<"upvote" | "explanation" | null>(
    null
  );
  const [teacherEditorOpen, setTeacherEditorOpen] = useState(false);
  const [teacherEditorEpoch, setTeacherEditorEpoch] = useState(0);

  const collaborativeEnabled = FEATURE_FLAGS.collaborativeSolving;
  const {
    threadId,
    threadAuthorId,
    viewerId,
    isThreadOwner,
    isAdmin,
    bountyPoints,
    status,
    isArticleThread,
    isChallengeThread,
    canChooseAccepted,
    canAwardChallenge,
  } = context;

  const isRootReply = !isNested && !r.parentReplyId;
  const isSelfReply = r.author.id === threadAuthorId;
  const isOptimistic = r.id.startsWith("optimistic-");
  const isOwner = viewerId === r.author.id;
  const showBestHighlight =
    collaborativeEnabled && !isArticleThread && r.isBestExplanation;
  const showTeacherBlock =
    collaborativeEnabled &&
    !isOptimistic &&
    !isEditing &&
    (Boolean(r.teacherNote.trim()) || (isAdmin && teacherEditorOpen));
  const canMutateReply =
    !isOptimistic &&
    !r.isAccepted &&
    ((isOwner && status !== "closed") || isAdmin);
  const canReplyOrQuote =
    !isOptimistic && Boolean(viewerId) && status !== "closed";
  const canReportReply =
    FEATURE_FLAGS.communitySafety &&
    Boolean(viewerId) &&
    !isOwner &&
    !isOptimistic;
  const hasSecondaryActions =
    canReplyOrQuote || canMutateReply || canReportReply;

  function openTeacherEditor() {
    setTeacherEditorEpoch((prev) => prev + 1);
    setTeacherEditorOpen(true);
  }

  function toggleTeacherEditor() {
    if (teacherEditorOpen) {
      setTeacherEditorOpen(false);
    } else {
      openTeacherEditor();
    }
  }

  async function handleDeleteReply() {
    setIsDeleting(true);
    try {
      const res = await deleteOwnReplyAction(r.id);
      if (!res.ok) {
        actions.onFeedback({
          type: "error",
          text: res.error || "Không thể xóa bình luận.",
        });
        return;
      }
      setConfirmDeleteOpen(false);
      actions.onFeedback({ type: "success", text: "Đã xóa bình luận." });
      actions.onRefresh();
    } catch {
      actions.onFeedback({
        type: "error",
        text: "Không thể kết nối máy chủ khi xóa bình luận.",
      });
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <Card
        id={`reply-${r.id}`}
        className={cn(
          "scroll-mt-20",
          isNested ? "bg-muted/25 p-4 sm:p-5" : "p-5 sm:p-6",
          r.isAccepted
            ? "border-2 border-success bg-success-surface/50"
            : showBestHighlight
              ? "border-primary/50 bg-primary/[0.06] dark:border-primary/60 dark:bg-primary/[0.12]"
              : "",
          isOptimistic && "opacity-80"
        )}
      >
        <div className="space-y-3.5">
          {(r.isAccepted || showBestHighlight) && (
            <div className="flex flex-wrap items-center gap-2">
              {r.isAccepted && (
                <Badge variant="successSolid">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {isChallengeThread
                    ? `Bài nộp Thử thách đạt đúng (+${bountyPoints} điểm)`
                    : `Lời giải đúng được chọn (+${bountyPoints} điểm)`}
                </Badge>
              )}
              {showBestHighlight && (
                <Badge
                  variant="subtle"
                  className="border-primary/35 bg-primary/15 font-semibold text-primary dark:border-primary/45 dark:bg-primary/20"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Dễ hiểu nhất
                </Badge>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Avatar className={isNested ? "h-5 w-5" : "h-6 w-6"}>
                <AvatarImage
                  src={r.author.avatarUrl ?? undefined}
                  alt={r.author.displayName}
                />
                <AvatarFallback className="text-[11px]">
                  {r.author.displayName.slice(0, 1).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <Link
                href={`/members/${r.author.id}`}
                prefetch={false}
                className="text-xs font-semibold text-foreground hover:text-primary"
              >
                {r.author.displayName}
                {r.author.nickname ? (
                  <span className="ml-1 font-normal text-muted-foreground">
                    ({r.author.nickname})
                  </span>
                ) : null}
              </Link>
              <Badge variant="outline">{r.author.gradeLevel}</Badge>
              <span className="text-xs font-bold tabular-nums text-success">
                • {r.author.solvedCount} bài đã giải
              </span>
              {isSelfReply && (
                <Badge variant="subtle">
                  {isArticleThread
                    ? "Tác giả bài viết"
                    : isChallengeThread
                      ? "Ban Tổ Chức"
                      : "Tác giả đề bài"}
                </Badge>
              )}
              {collaborativeEnabled && !isArticleThread && r.approachLabel && (
                <Badge
                  variant="subtle"
                  title={r.approachLabel}
                  className="max-w-full min-w-0 border-primary/25 bg-primary/10 text-primary"
                >
                  <Compass className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{r.approachLabel}</span>
                </Badge>
              )}
            </div>

            <span className="text-xs tabular-nums text-muted-foreground">
              {isOptimistic ? "Đang gửi..." : formatDateTimeVN(r.createdAt)}
              {!isOptimistic && isEdited(r.createdAt, r.updatedAt) && (
                <span className="ml-1 italic">(đã chỉnh sửa)</span>
              )}
            </span>
          </div>

          <Separator />

          {isEditing ? (
            <ReplyEditForm
              replyId={r.id}
              initialContent={r.content}
              initialImageUrls={r.imageUrls}
              onSaved={() => {
                setIsEditing(false);
                actions.onRefresh();
              }}
              onCancel={() => setIsEditing(false)}
              onFeedback={actions.onFeedback}
            />
          ) : (
            <MathContent content={r.content} imageUrls={r.imageUrls} />
          )}

          {showTeacherBlock && (
            <TeacherNoteEditor
              replyId={r.id}
              teacherNote={r.teacherNote}
              teacherNoteByName={r.teacherNoteByName}
              teacherNoteAt={r.teacherNoteAt}
              isAdmin={isAdmin}
              isOpen={teacherEditorOpen}
              editorEpoch={teacherEditorEpoch}
              isSaving={isSavingTeacherNote}
              onOpenEditor={openTeacherEditor}
              onCloseEditor={() => setTeacherEditorOpen(false)}
              onSave={actions.onSaveTeacherNote}
            />
          )}

          {!isOptimistic && !isEditing && (
            <>
              <Separator />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <Button
                    size="sm"
                    variant={r.viewerHasUpvoted ? "default" : "outline"}
                    disabled={isUpvoting}
                    aria-pressed={r.viewerHasUpvoted}
                    className="tabular-nums"
                    onClick={() => {
                      if (!viewerId) {
                        setGuestHint("upvote");
                        return;
                      }
                      actions.onUpvote(r.id);
                    }}
                  >
                    <ThumbsUp className="size-3.5" aria-hidden="true" />
                    {isArticleThread ? "Hữu ích" : "Lời giải hay"} (
                    {r.upvotesCount})
                  </Button>

                  {collaborativeEnabled && (
                    <ReplyCollaborativeBar
                      reply={r}
                      isNested={isNested}
                      isArticleThread={isArticleThread}
                      viewerId={viewerId}
                      isOwner={isOwner}
                      isThreadOwner={isThreadOwner}
                      isAdmin={isAdmin}
                      status={status}
                      isVotingExplanation={isVotingExplanation}
                      isMarkingBestExplanation={isMarkingBestExplanation}
                      teacherEditorOpen={teacherEditorOpen}
                      onRequireLogin={() => setGuestHint("explanation")}
                      onToggleExplanationVote={actions.onToggleExplanationVote}
                      onMarkBestExplanation={actions.onMarkBestExplanation}
                      onToggleTeacherEditor={toggleTeacherEditor}
                    />
                  )}

                  {hasSecondaryActions && (
                    <span
                      aria-hidden="true"
                      className="hidden h-4 w-px bg-border sm:inline-block"
                    />
                  )}

                  {canReplyOrQuote && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => actions.onReplyTo(r)}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        <CornerDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                        Trả lời
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => actions.onQuote(r)}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                        Trích dẫn
                      </Button>
                    </>
                  )}

                  {canMutateReply && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isDeleting}
                        onClick={() => {
                          actions.onFeedback(null);
                          setIsEditing(true);
                        }}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Sửa
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteOpen(true)}
                        className="text-xs text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Xóa
                      </Button>
                    </>
                  )}

                  {canReportReply && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => actions.onRequestReport(r)}
                      aria-label={`Báo cáo bình luận của ${r.author.displayName}`}
                      title="Báo cáo bình luận vi phạm"
                      className="text-xs text-muted-foreground hover:text-destructive"
                    >
                      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Báo cáo</span>
                    </Button>
                  )}
                </div>

                {canChooseAccepted && !isSelfReply && isRootReply && (
                  <Button
                    size="sm"
                    variant="success"
                    disabled={isAccepting}
                    onClick={() => actions.onRequestAccept(r)}
                  >
                    {isAccepting ? (
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Award className="size-4" aria-hidden="true" />
                    )}
                    Chọn làm lời giải đúng (+{bountyPoints} điểm)
                  </Button>
                )}

                {canAwardChallenge && !r.isAccepted && !isSelfReply && isRootReply && (
                  <Button
                    size="sm"
                    variant="bounty"
                    disabled={isAwardingChallenge}
                    onClick={() => actions.onRequestAwardChallenge(r)}
                  >
                    {isAwardingChallenge ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Chấm đúng Thử thách (+{bountyPoints}đ)
                  </Button>
                )}

                {canChooseAccepted && isSelfReply && isRootReply && (
                  <span className="text-xs italic text-muted-foreground">
                    (Không thể tự chọn lời giải của chính người đăng đề để cộng
                    điểm)
                  </span>
                )}
              </div>

              {guestHint && !viewerId && (
                <p className="text-xs text-muted-foreground">
                  Vui lòng{" "}
                  <Link
                    href={`/login?next=${encodeURIComponent(`/threads/${threadId}`)}`}
                    className="font-semibold text-primary hover:underline"
                  >
                    đăng nhập
                  </Link>{" "}
                  {guestHint === "explanation"
                    ? "để bình chọn lời giải dễ hiểu."
                    : "để bấm cảm ơn lời giải này."}
                </p>
              )}
            </>
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Xóa bình luận này?"
        description="Bình luận cùng các trả lời con và ảnh đính kèm (nếu có) sẽ bị xóa vĩnh viễn."
        confirmLabel="Xóa bình luận"
        confirmVariant="destructive"
        isLoading={isDeleting}
        onConfirm={handleDeleteReply}
      />
    </>
  );
});
