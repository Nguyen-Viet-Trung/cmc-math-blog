import Link from "next/link";
import {
  Award,
  CheckCircle2,
  CircleDot,
  Eye,
  Flame,
  FlaskConical,
  MessageSquare,
  Newspaper,
  Pin,
  Plus,
} from "lucide-react";
import { UrlPaginationBar } from "@/components/UrlPaginationBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { formatRelativeDate, getThreadTypeLabel } from "@/lib/format";
import type { PaginatedThreadsResult } from "@/lib/types";

export function StudyGroupThreadList({
  groupSlug,
  threads,
  canPostInGroup,
}: {
  groupSlug: string;
  threads: PaginatedThreadsResult;
  canPostInGroup: boolean;
}) {
  if (threads.items.length === 0) {
    return (
      <Empty className="py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MessageSquare aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>Chưa có bài thảo luận nào trong nhóm</EmptyTitle>
          <EmptyDescription>
            {canPostInGroup
              ? "Hãy là người đầu tiên đặt câu hỏi hoặc chia sẻ bài toán thú vị với các thành viên trong nhóm."
              : "Tham gia nhóm học tập để đăng bài toán và cùng trao đổi lời giải với các bạn."}
          </EmptyDescription>
        </EmptyHeader>
        {canPostInGroup && (
          <EmptyContent>
            <Button asChild size="sm">
              <Link
                href={`/threads/new?group=${encodeURIComponent(groupSlug)}`}
                prefetch={false}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Đăng bài đầu tiên
              </Link>
            </Button>
          </EmptyContent>
        )}
      </Empty>
    );
  }

  return (
    <div className="space-y-4">
      <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        {threads.items.map((t) => (
          <Link
            key={t.id}
            href={`/threads/${t.id}`}
            prefetch={false}
            className="group flex items-start justify-between gap-4 px-4 py-4 transition-colors hover:bg-muted/35 sm:px-5"
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {t.isPinned && (
                  <Pin
                    className="h-3.5 w-3.5 shrink-0 text-destructive"
                    aria-label="Đã ghim"
                  />
                )}
                {t.threadType === "challenge" ? (
                  <Flame
                    className="h-3.5 w-3.5 shrink-0 text-bounty"
                    aria-hidden="true"
                  />
                ) : t.threadType === "news" ? (
                  <Newspaper
                    className="h-3.5 w-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                ) : t.threadType === "research" ? (
                  <FlaskConical
                    className="h-3.5 w-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                ) : t.status === "solved" ? (
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-success"
                    aria-hidden="true"
                  />
                ) : (
                  <CircleDot
                    className="h-3.5 w-3.5 shrink-0 text-bounty"
                    aria-hidden="true"
                  />
                )}

                {t.threadType !== "question" && (
                  <Badge variant="subtle" className="text-[10px]">
                    {getThreadTypeLabel(t.threadType)}
                  </Badge>
                )}
                <Badge variant="outline" className="text-[10px]">
                  {t.category.name}
                </Badge>
                <Badge variant="subtle" className="text-[10px]">
                  {t.gradeTag}
                </Badge>
                {t.threadType === "question" && t.status === "solved" && (
                  <Badge variant="success" className="text-[10px]">
                    Đã giải
                  </Badge>
                )}
                {t.threadType === "question" &&
                  t.status === "open" &&
                  t.bountyPoints > 0 && (
                    <Badge variant="bounty" className="text-[10px] tabular-nums">
                      <Award
                        className="h-3 w-3 text-bounty"
                        aria-hidden="true"
                      />
                      +{t.bountyPoints}đ
                    </Badge>
                  )}
              </div>

              <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-primary sm:text-[15px]">
                {t.title}
              </h3>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground/80">
                  {t.author.displayName}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {formatRelativeDate(t.createdAt)}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-1 pt-0.5 text-xs tabular-nums text-muted-foreground">
              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                <MessageSquare
                  className="h-3.5 w-3.5 text-muted-foreground"
                  aria-hidden="true"
                />
                {t.replyCount}
                <span className="sr-only">bình luận</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[11px]">
                <Eye className="h-3 w-3" aria-hidden="true" />
                {t.viewCount}
                <span className="sr-only">lượt xem</span>
              </span>
            </div>
          </Link>
        ))}
      </div>

      <UrlPaginationBar
        ariaLabel="Phân trang bài thảo luận trong nhóm"
        basePath={`/groups/${groupSlug}`}
        page={threads.page}
        totalPages={threads.totalPages}
        totalCount={threads.totalCount}
        pageSize={threads.pageSize}
        defaultPageSize={15}
        pageSizeOptions={[10, 15, 30]}
        itemLabel="bài thảo luận"
      />
    </div>
  );
}
