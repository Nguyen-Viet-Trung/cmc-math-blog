import Link from "next/link";
import {
  Archive,
  BookOpen,
  CheckCircle2,
  Lock,
  Plus,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getCoverAccentClass } from "@/lib/cover-accent";
import { formatRelativeDate } from "@/lib/format";
import type { StudyGroupSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { StudyGroupJoinButton } from "./StudyGroupJoinButton";

export function StudyGroupHeader({
  group,
  viewerJoined,
  isLoggedIn,
  isAdmin,
}: {
  group: StudyGroupSummary;
  viewerJoined: boolean;
  isLoggedIn: boolean;
  isAdmin: boolean;
}) {
  const accent = getCoverAccentClass(group.coverColor);
  const canPostInGroup = !group.isArchived && (viewerJoined || isAdmin);

  return (
    <Card className="overflow-hidden">
      <div className={cn("h-1.5 w-full", accent)} />
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="subtle">Nhóm học tập</Badge>
              {group.categoryName && (
                <Badge variant="outline">{group.categoryName}</Badge>
              )}
              {!group.isPublic && (
                <Badge variant="outline" className="gap-1">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Riêng tư
                </Badge>
              )}
              {group.isArchived && (
                <Badge variant="secondary" className="gap-1">
                  <Archive className="h-3 w-3" aria-hidden="true" />
                  Đã lưu trữ
                </Badge>
              )}
            </div>

            <h1 className="heading-1">{group.name}</h1>

            {group.description && (
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {group.description}
              </p>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-start gap-2">
            <StudyGroupJoinButton
              groupId={group.id}
              groupSlug={group.slug}
              initialJoined={viewerJoined}
              isLoggedIn={isLoggedIn}
              isArchived={group.isArchived}
              isPublic={group.isPublic}
              size="sm"
            />
            {canPostInGroup && (
              <Button asChild size="sm" variant="default">
                <Link
                  href={`/threads/new?group=${encodeURIComponent(group.slug)}`}
                  prefetch={false}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Đăng bài trong nhóm
                </Link>
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border pt-3 text-xs tabular-nums text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <strong className="text-foreground">{group.memberCount}</strong>{" "}
            thành viên
          </span>
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <strong className="text-foreground">{group.threadCount}</strong> bài
            thảo luận
          </span>
          {group.solvedThreadCount > 0 && (
            <span className="inline-flex items-center gap-1.5 text-success">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <strong>{group.solvedThreadCount}</strong> bài đã giải
            </span>
          )}
          <span className="hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span>Cập nhật {formatRelativeDate(group.updatedAt)}</span>
        </div>
      </div>
    </Card>
  );
}
