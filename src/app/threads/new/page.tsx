import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isDatabaseConfigured } from "@/lib/env";
import { isFeatureEnabled } from "@/lib/feature-flags";
import {
  getCategories,
  getCurrentUserId,
  getCurrentUserProfile,
  getSiteSettings,
} from "@/lib/forum-service";
import { listSelectableStudyGroupsByUserId } from "@/lib/study-group-service";
import { NewThreadForm } from "./NewThreadForm";

export default async function NewThreadPage({
  searchParams,
}: {
  searchParams: Promise<{ group?: string }>;
}) {
  const dbReady = isDatabaseConfigured();
  const studyGroupsEnabled = isFeatureEnabled("studyGroups");
  const viewerIdPromise = getCurrentUserId();

  const [user, categories, settings, sp, studyGroups] = await Promise.all([
    getCurrentUserProfile(),
    getCategories(),
    getSiteSettings(),
    searchParams,
    dbReady && studyGroupsEnabled
      ? viewerIdPromise.then((uid) => listSelectableStudyGroupsByUserId(uid))
      : Promise.resolve([]),
  ]);

  const requestedGroupSlug = sp.group?.trim().toLowerCase() || "";
  const preselectedGroup = requestedGroupSlug
    ? studyGroups.find((g) => g.slug === requestedGroupSlug) ?? null
    : null;

  const backHref = preselectedGroup ? `/groups/${preselectedGroup.slug}` : "/";
  const backLabel = preselectedGroup
    ? `Quay lại nhóm ${preselectedGroup.name}`
    : "Quay lại danh sách bài toán";

  const loginNext = requestedGroupSlug
    ? `/threads/new?group=${encodeURIComponent(requestedGroupSlug)}`
    : "/threads/new";

  return (
    <div className="mx-auto max-w-[840px] space-y-5">
      <div>
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground"
        >
          <Link href={backHref} prefetch={false}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {backLabel}
          </Link>
        </Button>
      </div>

      {dbReady && !user ? (
        <Card className="p-8 text-center sm:p-10">
          <h1 className="heading-2 mb-2">
            Bạn cần đăng nhập để đặt câu hỏi
          </h1>
          <p className="mb-6 text-sm text-muted-foreground">
            Hãy đăng nhập tài khoản học sinh để đăng bài toán và chọn lời giải
            đúng cộng điểm cho bạn bè nhé.
          </p>
          <Button asChild>
            <Link href={`/login?next=${encodeURIComponent(loginNext)}`}>
              Đi tới trang Đăng nhập
            </Link>
          </Button>
        </Card>
      ) : (
        <NewThreadForm
          categories={categories}
          defaultPoints={settings.defaultSolvedPoints}
          isAdmin={user?.role === "admin"}
          userId={user?.id ?? null}
          studyGroups={studyGroups}
          initialGroupId={preselectedGroup?.id ?? ""}
        />
      )}
    </div>
  );
}
