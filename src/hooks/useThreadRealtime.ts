"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { QueryClient } from "@tanstack/react-query";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { ThreadBroadcastPatch } from "@/lib/realtime-broadcast";
import type { ThreadDiscussionSnapshot, UserProfile } from "@/lib/types";

export type RealtimeConnectionState = "connecting" | "live" | "offline";

export interface ThreadBroadcastPayload {
  kind: "new_reply" | "answer_accepted" | "upvote_changed" | "moderated";
  senderId?: string;
  senderName?: string;
  patch?: ThreadBroadcastPatch;
  at: number;
}

function applyBroadcastPatch(
  snapshot: ThreadDiscussionSnapshot,
  patch: ThreadBroadcastPatch
): ThreadDiscussionSnapshot {
  return {
    ...snapshot,
    replies: snapshot.replies.map((r) => {
      if (r.id === patch.replyId) {
        return {
          ...r,
          ...(typeof patch.explanationVotesCount === "number"
            ? { explanationVotesCount: Math.max(0, patch.explanationVotesCount) }
            : {}),
          ...(typeof patch.isBestExplanation === "boolean"
            ? { isBestExplanation: patch.isBestExplanation }
            : {}),
          ...(typeof patch.teacherNote === "string"
            ? {
                teacherNote: patch.teacherNote,
                teacherNoteByName: patch.teacherNoteByName ?? null,
                teacherNoteAt: patch.teacherNoteAt ?? null,
              }
            : {}),
        };
      }
      if (patch.isBestExplanation === true && r.isBestExplanation) {
        return { ...r, isBestExplanation: false };
      }
      return r;
    }),
  };
}

export function useThreadRealtime({
  threadId,
  viewer,
  queryClient,
}: {
  threadId: string;
  viewer: UserProfile | null;
  queryClient: QueryClient;
}) {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const invalidateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [realtimeState, setRealtimeState] =
    useState<RealtimeConnectionState>("connecting");
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [liveToast, setLiveToast] = useState<string | null>(null);

  const scheduleInvalidate = useCallback(() => {
    if (invalidateTimerRef.current) {
      clearTimeout(invalidateTimerRef.current);
    }
    invalidateTimerRef.current = setTimeout(() => {
      void queryClient.invalidateQueries({
        queryKey: ["thread-discussion", threadId],
      });
    }, 220);
  }, [queryClient, threadId]);

  useEffect(() => {
    const hasSupabaseEnv = Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
    );

    if (!hasSupabaseEnv || threadId.startsWith("demo-")) {
      setRealtimeState("offline");
      return;
    }

    let cancelled = false;
    let activeChannel: RealtimeChannel | null = null;
    let activeSupabase: {
      removeChannel: (ch: RealtimeChannel) => Promise<unknown>;
    } | null = null;

    void (async () => {
      let supabase: ReturnType<
        typeof import("@/lib/supabase/client")["createSupabaseBrowserClient"]
      >;
      try {
        const { createSupabaseBrowserClient } = await import(
          "@/lib/supabase/client"
        );
        if (cancelled) return;
        supabase = createSupabaseBrowserClient();
      } catch {
        if (!cancelled) setRealtimeState("offline");
        return;
      }

      activeSupabase = supabase;
      const presenceKey =
        viewer?.id ?? `guest-${Math.random().toString(36).slice(2, 9)}`;

      const channel = supabase.channel(`thread:${threadId}`, {
        config: {
          broadcast: { self: false },
          presence: { key: presenceKey },
        },
      });
      activeChannel = channel;

      channel
        .on("broadcast", { event: "thread_updated" }, ({ payload }) => {
          const data = payload as ThreadBroadcastPayload | undefined;
          if (data?.senderId && viewer?.id && data.senderId === viewer.id) {
            return;
          }
          if (data?.patch?.replyId) {
            queryClient.setQueryData<ThreadDiscussionSnapshot>(
              ["thread-discussion", threadId],
              (prev) => (prev ? applyBroadcastPatch(prev, data.patch!) : prev)
            );
            return;
          }
          if (data?.kind === "new_reply") {
            setLiveToast(
              data.senderName
                ? `${data.senderName} vừa gửi một lời giải mới!`
                : "Có lời giải mới vừa được đăng!"
            );
          } else if (data?.kind === "answer_accepted") {
            setLiveToast(
              "Chủ bài đăng vừa chọn lời giải đúng và trao điểm thưởng!"
            );
          }
          scheduleInvalidate();
        })
        .on("presence", { event: "sync" }, () => {
          const state = channel.presenceState();
          const total = Object.keys(state).length;
          setOnlineCount(Math.max(1, total));
        })
        .subscribe(async (status) => {
          if (cancelled) return;
          if (status === "SUBSCRIBED") {
            setRealtimeState("live");
            await channel
              .track({
                name: viewer?.displayName ?? "Khách",
                joinedAt: Date.now(),
              })
              .catch(() => {});
          } else if (
            status === "CHANNEL_ERROR" ||
            status === "TIMED_OUT" ||
            status === "CLOSED"
          ) {
            setRealtimeState("offline");
          }
        });

      channelRef.current = channel;
    })();

    return () => {
      cancelled = true;
      if (invalidateTimerRef.current) {
        clearTimeout(invalidateTimerRef.current);
      }
      channelRef.current = null;
      if (activeSupabase && activeChannel) {
        void activeSupabase.removeChannel(activeChannel);
      }
    };
  }, [threadId, viewer?.id, viewer?.displayName, queryClient, scheduleInvalidate]);

  useEffect(() => {
    if (!liveToast) return;
    const timer = setTimeout(() => setLiveToast(null), 4500);
    return () => clearTimeout(timer);
  }, [liveToast]);

  const broadcastUpdate = useCallback(
    async (kind: ThreadBroadcastPayload["kind"]) => {
      const ch = channelRef.current;
      if (!ch) return;
      try {
        await ch.send({
          type: "broadcast",
          event: "thread_updated",
          payload: {
            kind,
            senderId: viewer?.id,
            senderName: viewer?.displayName,
            at: Date.now(),
          } satisfies ThreadBroadcastPayload,
        });
      } catch {
        // Bỏ qua nếu WebSocket tạm gián đoạn
      }
    },
    [viewer?.id, viewer?.displayName]
  );

  return {
    realtimeState,
    onlineCount,
    liveToast,
    broadcastUpdate,
  };
}
