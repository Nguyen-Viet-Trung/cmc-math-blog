import Link from "next/link";
import { Crown, Trophy, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type {
  StudyGroupContributorItem,
  StudyGroupMemberItem,
} from "@/lib/types";

export function StudyGroupMembersCard({
  members,
  topContributors,
  totalMemberCount,
}: {
  members: StudyGroupMemberItem[];
  topContributors: StudyGroupContributorItem[];
  totalMemberCount: number;
}) {
  return (
    <aside className="space-y-6 lg:border-l lg:border-border lg:pl-5">
      {topContributors.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="section-label flex items-center gap-1.5">
              <Trophy className="h-3.5 w-3.5 text-bounty" aria-hidden="true" />
              Đóng góp nổi bật
            </h2>
            <span className="text-[11px] tabular-nums text-muted-foreground">
              Top {topContributors.length}
            </span>
          </div>

          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {topContributors.map((c, idx) => (
              <li key={c.userId}>
                <Link
                  href={`/members/${c.userId}`}
                  prefetch={false}
                  className="flex items-center justify-between gap-2.5 px-3 py-2.5 transition-colors hover:bg-muted/35"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="w-4 shrink-0 font-mono text-xs font-semibold tabular-nums text-muted-foreground">
                      {idx + 1}
                    </span>
                    <Avatar className="h-7 w-7 shrink-0">
                      <AvatarImage
                        src={c.avatarUrl ?? undefined}
                        alt={c.displayName}
                      />
                      <AvatarFallback className="text-[11px]">
                        {c.displayName.slice(0, 1).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {c.displayName}
                      </p>
                      <p className="truncate text-[11px] tabular-nums text-muted-foreground">
                        {c.groupAcceptedCount > 0
                          ? `${c.groupAcceptedCount} lời giải đúng`
                          : `${c.groupThreadsCount} bài · ${c.groupRepliesCount} trả lời`}
                      </p>
                    </div>
                  </div>
                  <Badge variant="bounty" className="shrink-0 text-[10px] tabular-nums">
                    {c.contributionScore}đ
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="section-label flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Thành viên nhóm
          </h2>
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {totalMemberCount}
          </span>
        </div>

        {members.length === 0 ? (
          <p className="rounded-lg border border-border bg-card px-3.5 py-4 text-xs text-muted-foreground">
            Chưa có thành viên nào tham gia nhóm này.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {members.slice(0, 20).map((m) => (
              <li key={m.userId}>
                <Link
                  href={`/members/${m.userId}`}
                  prefetch={false}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 transition-colors hover:bg-muted/35"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar className="h-7 w-7 shrink-0">
                      <AvatarImage
                        src={m.avatarUrl ?? undefined}
                        alt={m.displayName}
                      />
                      <AvatarFallback className="text-[11px]">
                        {m.displayName.slice(0, 1).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {m.displayName}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {m.gradeLevel}
                      </p>
                    </div>
                  </div>

                  {m.role === "leader" && (
                    <Badge variant="bounty" className="shrink-0 gap-1 text-[10px]">
                      <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                      Nhóm trưởng
                    </Badge>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}

        {totalMemberCount > 20 && (
          <p className="text-[11px] tabular-nums text-muted-foreground">
            Và {totalMemberCount - 20} thành viên khác trong nhóm.
          </p>
        )}
      </section>
    </aside>
  );
}
