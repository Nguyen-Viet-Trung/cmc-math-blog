import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Lock, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getCoverAccentClass } from "@/lib/cover-accent";
import { formatRelativeDate } from "@/lib/format";
import type { StudyGroupSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { StudyGroupJoinButton } from "../[slug]/_components/StudyGroupJoinButton";

export function StudyGroupCard({
  group,
  joined,
  isLoggedIn,
}: {
  group: StudyGroupSummary;
  joined: boolean;
  isLoggedIn: boolean;
}) {
  const accent = getCoverAccentClass(group.coverColor);

  return (
    <Card className="flex h-full flex-col overflow-hidden transition-colors hover:border-primary/45">
      <div className={cn("h-1 w-full", accent)} />
      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div className="min-w-[160px] flex-1 space-y-1">
              <Link
                href={`/groups/${group.slug}`}
                prefetch={false}
                className="heading-3 line-clamp-2 block leading-snug text-foreground transition-colors hover:text-primary"
              >
                {group.name}
              </Link>
              <div className="flex flex-wrap items-center gap-1.5">
                {group.categoryName && (
                  <Badge variant="subtle" className="text-[10px]">
                    {group.categoryName}
                  </Badge>
                )}
                {!group.isPublic && (
                  <Badge variant="outline" className="gap-1 text-[10px]">
                    <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                    Riêng tư
                  </Badge>
                )}
                {joined && (
                  <Badge variant="success" className="text-[10px]">
                    Đã tham gia
                  </Badge>
                )}
              </div>
            </div>

            <div className="max-w-full shrink-0">
              <StudyGroupJoinButton
                groupId={group.id}
                groupSlug={group.slug}
                initialJoined={joined}
                isLoggedIn={isLoggedIn}
                isArchived={group.isArchived}
                isPublic={group.isPublic}
                size="sm"
              />
            </div>
          </div>

          {group.description && (
            <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
              {group.description}
            </p>
          )}
        </div>

        <div className="space-y-2 border-t border-border pt-3">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-3 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {group.memberCount} thành viên
              </span>
              <span className="inline-flex items-center gap-1">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {group.threadCount} bài thảo luận
              </span>
              {group.solvedThreadCount > 0 && (
                <span className="inline-flex items-center gap-1 text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {group.solvedThreadCount} đã giải
                </span>
              )}
            </div>

            <Link
              href={`/groups/${group.slug}`}
              prefetch={false}
              className="inline-flex shrink-0 items-center gap-1 font-medium text-primary transition-colors hover:text-primary/80"
            >
              Mở nhóm
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <p className="text-[11px] tabular-nums text-muted-foreground">
            Hoạt động {formatRelativeDate(group.updatedAt)}
          </p>
        </div>
      </div>
    </Card>
  );
}
