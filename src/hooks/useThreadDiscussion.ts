"use client";

import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { awardChallengeReplyAction } from "@/app/actions/admin";
import {
  acceptReplyAction,
  createReplyAction,
  toggleUpvoteReplyAction,
} from "@/app/actions/forum";
import { sanitizeApproachLabel } from "@/lib/collaborative-rules";
import type {
  ReplyItem,
  ThreadDiscussionSnapshot,
  UserProfile,
} from "@/lib/types";
import { useThreadCollaborativeMutations } from "./useThreadCollaborativeMutations";
import {
  useThreadRealtime,
  type RealtimeConnectionState,
} from "./useThreadRealtime";

export type { RealtimeConnectionState };

export interface PendingReplyIds {
  upvoting: string | null;
  accepting: string | null;
  awardingChallenge: string | null;
  votingExplanation: string | null;
  markingBestExplanation: string | null;
  savingTeacherNote: string | null;
}

export function useThreadDiscussion({
  threadId,
  initialSnapshot,
  viewer,
}: {
  threadId: string;
  initialSnapshot: ThreadDiscussionSnapshot;
  viewer: UserProfile | null;
}) {
  const queryClient = useQueryClient();
  const queryKey = ["thread-discussion", threadId] as const;

  const { realtimeState, onlineCount, liveToast, broadcastUpdate } =
    useThreadRealtime({ threadId, viewer, queryClient });

  const discussionQuery = useQuery<ThreadDiscussionSnapshot>({
    queryKey,
    initialData: initialSnapshot,
    queryFn: async () => {
      const res = await fetch(`/api/threads/${threadId}/replies`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error("Không thể đồng bộ danh sách thảo luận.");
      }
      return (await res.json()) as ThreadDiscussionSnapshot;
    },
    refetchOnWindowFocus: realtimeState !== "live",
    refetchOnReconnect: true,
    refetchInterval: realtimeState === "live" ? false : 30_000,
    refetchIntervalInBackground: false,
  });

  const postReplyMutation = useMutation({
    mutationFn: async (input: {
      content: string;
      imageUrls: string[];
      parentReplyId?: string | null;
      approachLabel?: string;
    }) => {
      const res = await createReplyAction({
        threadId,
        content: input.content,
        imageUrls: input.imageUrls,
        parentReplyId: input.parentReplyId ?? null,
        approachLabel: input.approachLabel,
      });
      if (!res.ok) throw new Error(res.error || "Không thể gửi lời giải.");
      return res;
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey });
      const previous =
        queryClient.getQueryData<ThreadDiscussionSnapshot>(queryKey);
      if (previous && viewer) {
        const optimisticReply: ReplyItem = {
          id: `optimistic-${Date.now()}`,
          threadId,
          parentReplyId: input.parentReplyId ?? null,
          content:
            input.content.trim() ||
            "(Xem lời giải chi tiết trong hình ảnh đính kèm)",
          imageUrls: input.imageUrls,
          isAccepted: false,
          upvotesCount: 0,
          viewerHasUpvoted: false,
          approachLabel:
            !input.parentReplyId && input.approachLabel
              ? sanitizeApproachLabel(input.approachLabel)
              : "",
          isBestExplanation: false,
          explanationVotesCount: 0,
          viewerVotedBestExplanation: false,
          teacherNote: "",
          teacherNoteByName: null,
          teacherNoteAt: null,
          createdAt: new Date().toISOString(),
          author: {
            id: viewer.id,
            displayName: viewer.displayName,
            avatarUrl: viewer.avatarUrl,
            gradeLevel: viewer.gradeLevel,
            role: viewer.role,
            solvedCount: viewer.solvedCount,
          },
        };
        queryClient.setQueryData<ThreadDiscussionSnapshot>(queryKey, {
          ...previous,
          replyCount: previous.replyCount + 1,
          replies: [...previous.replies, optimisticReply],
        });
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(queryKey, ctx.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const toggleUpvoteMutation = useMutation({
    mutationFn: async (replyId: string) => {
      const res = await toggleUpvoteReplyAction(threadId, replyId);
      if (!res.ok) throw new Error(res.error || "Không thể cập nhật lượt cảm ơn.");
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
            const nextUpvoted = !r.viewerHasUpvoted;
            return {
              ...r,
              viewerHasUpvoted: nextUpvoted,
              upvotesCount: Math.max(
                0,
                r.upvotesCount + (nextUpvoted ? 1 : -1)
              ),
            };
          }),
        });
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(queryKey, ctx.previous);
    },
    onSuccess: async () => {
      await broadcastUpdate("upvote_changed");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const acceptReplyMutation = useMutation({
    mutationFn: async (replyId: string) => {
      const res = await acceptReplyAction(threadId, replyId);
      if (!res.ok) throw new Error(res.error || "Không thể xác nhận lời giải đúng.");
      return res;
    },
    onMutate: async (replyId) => {
      await queryClient.cancelQueries({ queryKey });
      const previous =
        queryClient.getQueryData<ThreadDiscussionSnapshot>(queryKey);
      if (previous) {
        const updatedReplies = previous.replies
          .map((r) => (r.id === replyId ? { ...r, isAccepted: true } : r))
          .sort((a, b) => Number(b.isAccepted) - Number(a.isAccepted));
        queryClient.setQueryData<ThreadDiscussionSnapshot>(queryKey, {
          ...previous,
          status: "solved",
          acceptedReplyId: replyId,
          replies: updatedReplies,
        });
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(queryKey, ctx.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const awardChallengeMutation = useMutation({
    mutationFn: async (replyId: string) => {
      const res = await awardChallengeReplyAction(threadId, replyId);
      if (!res.ok)
        throw new Error(res.error || "Không thể chấm thưởng bài nộp thử thách.");
      return res;
    },
    onMutate: async (replyId) => {
      await queryClient.cancelQueries({ queryKey });
      const previous =
        queryClient.getQueryData<ThreadDiscussionSnapshot>(queryKey);
      if (previous) {
        queryClient.setQueryData<ThreadDiscussionSnapshot>(queryKey, {
          ...previous,
          replies: previous.replies.map((r) =>
            r.id === replyId ? { ...r, isAccepted: true } : r
          ),
        });
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(queryKey, ctx.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const {
    toggleBestExplanationVoteMutation,
    markBestExplanationMutation,
    saveTeacherNoteMutation,
  } = useThreadCollaborativeMutations({ queryClient, queryKey });

  const invalidateDiscussion = useCallback(
    () =>
      queryClient.invalidateQueries({
        queryKey: ["thread-discussion", threadId],
      }),
    [queryClient, threadId]
  );

  const pendingReplyIds: PendingReplyIds = {
    upvoting: toggleUpvoteMutation.isPending
      ? (toggleUpvoteMutation.variables ?? null)
      : null,
    accepting: acceptReplyMutation.isPending
      ? (acceptReplyMutation.variables ?? null)
      : null,
    awardingChallenge: awardChallengeMutation.isPending
      ? (awardChallengeMutation.variables ?? null)
      : null,
    votingExplanation: toggleBestExplanationVoteMutation.isPending
      ? (toggleBestExplanationVoteMutation.variables ?? null)
      : null,
    markingBestExplanation: markBestExplanationMutation.isPending
      ? (markBestExplanationMutation.variables?.replyId ?? null)
      : null,
    savingTeacherNote: saveTeacherNoteMutation.isPending
      ? (saveTeacherNoteMutation.variables?.replyId ?? null)
      : null,
  };

  return {
    discussion: discussionQuery.data,
    isFetching: discussionQuery.isFetching,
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
  };
}
