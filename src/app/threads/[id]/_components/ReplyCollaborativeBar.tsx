"use client";

import { GraduationCap, Lightbulb, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ReplyItem, ThreadStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ReplyCollaborativeBarProps {
  reply: ReplyItem;
  isNested: boolean;
  isArticleThread: boolean;
  viewerId: string | null;
  isOwner: boolean;
  isThreadOwner: boolean;
  isAdmin: boolean;
  status: ThreadStatus;
  isVotingExplanation: boolean;
  isMarkingBestExplanation: boolean;
  teacherEditorOpen: boolean;
  onRequireLogin: () => void;
  onToggleExplanationVote: (replyId: string) => void;
  onMarkBestExplanation: (replyId: string, value: boolean) => void;
  onToggleTeacherEditor: () => void;
}

export function ReplyCollaborativeBar({
  reply: r,
  isNested,
  isArticleThread,
  viewerId,
  isOwner,
  isThreadOwner,
  isAdmin,
  status,
  isVotingExplanation,
  isMarkingBestExplanation,
  teacherEditorOpen,
  onRequireLogin,
  onToggleExplanationVote,
  onMarkBestExplanation,
  onToggleTeacherEditor,
}: ReplyCollaborativeBarProps) {
  const showSolvingControls = !isArticleThread;
  const canMarkBest =
    showSolvingControls &&
    !isNested &&
    !r.parentReplyId &&
    (isThreadOwner || isAdmin) &&
    (status !== "closed" || isAdmin) &&
    (!isOwner || isAdmin || r.isBestExplanation);

  return (
    <>
      {showSolvingControls && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isVotingExplanation || (Boolean(viewerId) && isOwner)}
          aria-pressed={r.viewerVotedBestExplanation}
          title={
            viewerId && isOwner
              ? "Bạn không thể tự bình chọn cho lời giải của chính mình"
              : "Bình chọn lời giải trình bày rõ ràng, dễ hiểu (không cộng điểm đổi quà)"
          }
          onClick={() => {
            if (!viewerId) {
              onRequireLogin();
              return;
            }
            onToggleExplanationVote(r.id);
          }}
          className={cn(
            "tabular-nums",
            r.viewerVotedBestExplanation &&
              "border-primary/40 bg-primary/10 font-semibold text-primary hover:bg-primary/15 hover:text-primary"
          )}
        >
          {isVotingExplanation ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Lightbulb className="size-3.5" aria-hidden="true" />
          )}
          Dễ hiểu ({r.explanationVotesCount})
        </Button>
      )}

      {canMarkBest && (
        <Button
          type="button"
          size="sm"
          variant={r.isBestExplanation ? "secondary" : "ghost"}
          disabled={isMarkingBestExplanation}
          aria-pressed={r.isBestExplanation}
          onClick={() => onMarkBestExplanation(r.id, !r.isBestExplanation)}
          className={cn(
            "text-xs",
            r.isBestExplanation
              ? "border border-primary/40 bg-primary/15 font-semibold text-primary hover:bg-primary/20 dark:border-primary/50 dark:bg-primary/20"
              : "text-muted-foreground hover:text-foreground"
          )}
          title={
            r.isBestExplanation
              ? "Gỡ đánh dấu Lời giải dễ hiểu nhất"
              : "Nêu bật lời giải này là Lời giải dễ hiểu nhất (không thay đổi điểm thưởng)"
          }
        >
          {isMarkingBestExplanation ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {r.isBestExplanation ? "Bỏ Dễ hiểu nhất" : "Dễ hiểu nhất"}
        </Button>
      )}

      {isAdmin && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-expanded={teacherEditorOpen}
          onClick={onToggleTeacherEditor}
          className={cn(
            "text-xs",
            teacherEditorOpen || r.teacherNote
              ? "text-primary hover:text-primary"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
          {r.teacherNote ? "Sửa nhận xét GV" : "Nhận xét GV"}
        </Button>
      )}
    </>
  );
}
