import Link from "next/link";
import { Users } from "lucide-react";
import { UrlPaginationBar } from "@/components/UrlPaginationBar";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { MAX_JOINED_STUDY_GROUPS } from "@/lib/study-group-rules";
import type { StudyGroupSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { StudyGroupCard } from "./StudyGroupCard";
import { StudyGroupsAdminAction } from "./StudyGroupsAdminAction";

export function StudyGroupsListSection({
  activeTab,
  publicCount,
  joinedCount,
  viewerId,
  joinedSet,
  items,
  page,
  totalPages,
  totalCount,
  pageSize,
}: {
  activeTab: "all" | "joined";
  publicCount: number;
  joinedCount: number;
  viewerId: string | null;
  joinedSet: ReadonlySet<string>;
  items: StudyGroupSummary[];
  page: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Lọc nhóm học tập"
          className="inline-flex items-center gap-1 rounded-lg border border-border bg-card p-1"
        >
          <Link
            href="/groups"
            prefetch={false}
            aria-current={activeTab === "all" ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              activeTab === "all"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Tất cả nhóm{" "}
            <span className="ml-1 tabular-nums text-muted-foreground">
              ({publicCount})
            </span>
          </Link>
          <Link
            href="/groups?tab=joined"
            prefetch={false}
            aria-current={activeTab === "joined" ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              activeTab === "joined"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Nhóm của tôi{" "}
            <span className="ml-1 tabular-nums text-muted-foreground">
              ({joinedCount})
            </span>
          </Link>
        </nav>

        {viewerId && (
          <span className="text-xs tabular-nums text-muted-foreground">
            Đã tham gia {joinedCount}/{MAX_JOINED_STUDY_GROUPS} nhóm
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <Empty className="py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              {activeTab === "joined"
                ? viewerId
                  ? "Bạn chưa tham gia nhóm học tập nào"
                  : "Đăng nhập để xem các nhóm bạn đã tham gia"
                : "Chưa có nhóm học tập nào được mở"}
            </EmptyTitle>
            <EmptyDescription>
              {activeTab === "joined"
                ? viewerId
                  ? "Khám phá danh sách tất cả nhóm học tập và bấm Tham gia để bắt đầu cùng thảo luận."
                  : "Hãy đăng nhập tài khoản học sinh để tham gia nhóm và đăng bài thảo luận cùng bạn bè."
                : "Ban Quản Trị sẽ sớm mở các nhóm học tập theo chuyên đề Toán học tại đây."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            {activeTab === "joined" ? (
              viewerId ? (
                <Button asChild size="sm">
                  <Link href="/groups" prefetch={false}>
                    Xem tất cả nhóm
                  </Link>
                </Button>
              ) : (
                <Button asChild size="sm">
                  <Link href="/login?next=/groups" prefetch={false}>
                    Đăng nhập ngay
                  </Link>
                </Button>
              )
            ) : (
              <>
                <Button asChild size="sm">
                  <Link href="/" prefetch={false}>
                    Quay lại Diễn đàn
                  </Link>
                </Button>
                <StudyGroupsAdminAction label="Tạo nhóm đầu tiên" openCreate />
              </>
            )}
          </EmptyContent>
        </Empty>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {items.map((group) => (
              <StudyGroupCard
                key={group.id}
                group={group}
                joined={joinedSet.has(group.id)}
                isLoggedIn={Boolean(viewerId)}
              />
            ))}
          </div>

          <UrlPaginationBar
            ariaLabel="Phân trang danh sách nhóm học tập"
            basePath="/groups"
            page={page}
            totalPages={totalPages}
            totalCount={totalCount}
            pageSize={pageSize}
            defaultPageSize={12}
            pageSizeOptions={[12, 24, 48]}
            queryParams={activeTab === "joined" ? { tab: "joined" } : {}}
            itemLabel="nhóm học tập"
          />
        </div>
      )}
    </>
  );
}
