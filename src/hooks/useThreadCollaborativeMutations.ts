"use client";

import { useMutation, type QueryClient } from "@tanstack/react-query";
import {
  markBestExplanationAction,
  saveTeacherNoteAction,
  toggleBestExplanationVoteAction,
} from "@/app/actions/forum";
import type { ThreadDiscussionSnapshot } from "@/lib/types";

export function useThreadCollaborativeMutations({
  queryClient,
  queryKey,
}: {
  queryClient: QueryClient;
  queryKey: readonly ["thread-discussion", string];
}) {
  const toggleBestExplanationVoteMutation = useMutation({
    mutationFn: async (replyId: string) => {
      const res = await toggleBestExplanationVoteAction(replyId);
      if (!res.ok) {
        throw new Error(
          res.error || "Không thể cập nhật bình chọn Lời giải dễ hiểu."
        );
      }
      return res;
    },
    onMutate: async (replyId) => {
      await queryClient.cancelQueries({ queryKey });
      const previous =
        queryClient.getQueryData<ThreadDiscussionSnapshot>(queryKey);
      if (previous) {
        queryClient.setQueryData<ThreadDiscussionSnapshot>(queryKey, {
          ...previous,
          replies: previous.replies.map((r) => {
            if (r.id !== replyId) return r;
            const nextVoted = !r.viewerVotedBestExplanation;
            return {
              ...r,
              viewerVotedBestExplanation: nextVoted,
              explanationVotesCount: Math.max(
                0,
                r.explanationVotesCount + (nextVoted ? 1 : -1)
              ),
            };
          }),
        });
      }
      return { previous };
    },
    onSuccess: (res, replyId) => {
      queryClient.setQueryData<ThreadDiscussionSnapshot>(queryKey, (prev) =>
        prev
          ? {
              ...prev,
              replies: prev.replies.map((r) =>
                r.id === replyId
                  ? {
                      ...r,
                      viewerVotedBestExplanation: Boolean(res.voted),
                      explanationVotesCount:
                        typeof res.explanationVotesCount === "number"
                          ? res.explanationVotesCount
                          : r.explanationVotesCount,
                    }
                  : r
              ),
            }
          : prev
      );
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(queryKey, ctx.previous);
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const markBestExplanationMutation = useMutation({
    mutationFn: async (input: { replyId: string; value: boolean }) => {
      const res = await markBestExplanationAction(input.replyId, input.value);
      if (!res.ok) {
        throw new Error(
          res.error || "Không thể cập nhật Lời giải dễ hiểu nhất."
        );
      }
      return res;
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey });
      const previous =
        queryClient.getQueryData<ThreadDiscussionSnapshot>(queryKey);
      if (previous) {
        queryClient.setQueryData<ThreadDiscussionSnapshot>(queryKey, {
          ...previous,
          replies: previous.replies.map((r) => {
            if (r.id === input.replyId) {
              return { ...r, isBestExplanation: input.value };
            }
            if (input.value && r.isBestExplanation) {
              return { ...r, isBestExplanation: false };
            }
            return r;
          }),
        });
      }
      return { previous };
    },
    onSuccess: (res, input) => {
      const confirmed = Boolean(res.isBestExplanation);
      queryClient.setQueryData<ThreadDiscussionSnapshot>(queryKey, (prev) =>
        prev
          ? {
              ...prev,
              replies: prev.replies.map((r) => {
                if (r.id === input.replyId) {
                  return { ...r, isBestExplanation: confirmed };
                }
                if (confirmed && r.isBestExplanation) {
                  return { ...r, isBestExplanation: false };
                }
                return r;
              }),
            }
          : prev
      );
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(queryKey, ctx.previous);
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const saveTeacherNoteMutation = useMutation({
    mutationFn: async (input: { replyId: string; note: string }) => {
      const res = await saveTeacherNoteAction(input.replyId, input.note);
      if (!res.ok) {
        throw new Error(res.error || "Không thể lưu nhận xét của Giáo viên.");
      }
      return res;
    },
    onSuccess: (res, vars) => {
      queryClient.setQueryData<ThreadDiscussionSnapshot>(queryKey, (prev) =>
        prev
          ? {
              ...prev,
              replies: prev.replies.map((r) =>
                r.id === vars.replyId
                  ? {
                      ...r,
                      teacherNote: res.teacherNote ?? "",
                      teacherNoteByName: res.teacherNoteByName ?? null,
                      teacherNoteAt: res.teacherNoteAt ?? null,
                    }
                  : r
              ),
            }
          : prev
      );
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  return {
    toggleBestExplanationVoteMutation,
    markBestExplanationMutation,
    saveTeacherNoteMutation,
  };
}
