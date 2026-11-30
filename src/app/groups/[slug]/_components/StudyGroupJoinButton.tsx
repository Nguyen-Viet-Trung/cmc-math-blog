"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, LogOut, UserPlus } from "lucide-react";
import { toggleJoinStudyGroupAction } from "@/app/actions/study-groups";
import { Button } from "@/components/ui/button";

export function StudyGroupJoinButton({
  groupId,
  groupSlug,
  initialJoined,
  isLoggedIn,
  isArchived = false,
  isPublic = true,
  size = "sm",
  onMembershipChange,
}: {
  groupId: string;
  groupSlug: string;
  initialJoined: boolean;
  isLoggedIn: boolean;
  isArchived?: boolean;
  isPublic?: boolean;
  size?: "sm" | "default";
  onMembershipChange?: (joined: boolean, memberCount?: number) => void;
}) {
  const router = useRouter();
  const [joined, setJoined] = useState(initialJoined);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setJoined(initialJoined);
  }, [initialJoined]);

  if (!isLoggedIn) {
    if (isArchived || !isPublic) return null;
    return (
      <Button asChild size={size} variant="default">
        <Link
          href={`/login?next=${encodeURIComponent(`/groups/${groupSlug}`)}`}
          prefetch={false}
        >
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
          Tham gia
        </Link>
      </Button>
    );
  }

  if (!joined && (isArchived || !isPublic)) {
    return null;
  }

  function handleToggle() {
    if (isPending) return;
    setError(null);
    startTransition(async () => {
      try {
        const res = await toggleJoinStudyGroupAction(groupId);
        if (!res.ok) {
          setError(res.error || "Không thể cập nhật trạng thái tham gia.");
          return;
        }
        const nextJoined = Boolean(res.joined);
        setJoined(nextJoined);
        onMembershipChange?.(nextJoined, res.memberCount);
        router.refresh();
      } catch {
        setError("Không thể kết nối máy chủ. Vui lòng thử lại.");
      }
    });
  }

  return (
    <div className="flex max-w-full flex-col items-end gap-1">
      <Button
        type="button"
        size={size}
        variant={joined ? "outline" : "default"}
        disabled={isPending}
        onClick={handleToggle}
        aria-pressed={joined}
        aria-label={joined ? "Rời khỏi nhóm học tập" : "Tham gia nhóm học tập"}
        title={joined ? "Bấm để rời nhóm" : "Bấm để tham gia nhóm"}
        className={joined ? "group/leave" : undefined}
      >
        {isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : joined ? (
          <>
            <Check
              className="hidden h-3.5 w-3.5 text-success sm:inline sm:group-hover/leave:hidden sm:group-focus-visible/leave:hidden"
              aria-hidden="true"
            />
            <LogOut
              className="inline h-3.5 w-3.5 text-destructive sm:hidden sm:group-hover/leave:inline sm:group-focus-visible/leave:inline"
              aria-hidden="true"
            />
          </>
        ) : (
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {joined ? (
          <>
            <span className="hidden sm:inline sm:group-hover/leave:hidden sm:group-focus-visible/leave:hidden">
              Đã tham gia
            </span>
            <span className="inline text-destructive sm:hidden sm:group-hover/leave:inline sm:group-focus-visible/leave:inline">
              Rời nhóm
            </span>
          </>
        ) : (
          "Tham gia"
        )}
      </Button>
      {error && (
        <p
          role="alert"
          className="max-w-[220px] text-right text-[11px] leading-snug text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}
