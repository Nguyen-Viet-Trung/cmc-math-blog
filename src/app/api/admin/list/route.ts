import { NextResponse } from "next/server";
import {
  listAdminFeedbacksPaginated,
  listAdminRedemptionsPaginated,
  listAdminReportsPaginated,
  listAdminRewardsPaginated,
  listAdminStudentsPaginated,
  listAdminThreadsPaginated,
} from "@/lib/admin-list-service";
import { getAdminOverviewMetrics } from "@/lib/admin-metrics-service";
import { listCampaignsForAdmin } from "@/lib/campaign-service";
import { listCollectionsForAdmin } from "@/lib/collection-service";
import { getForumRules } from "@/lib/document-service";
import {
  getCategories,
  getCurrentUserProfile,
  listAllRepliesForAdmin,
} from "@/lib/forum-service";
import {
  listAdminStudyGroupMembers,
  listAdminStudyGroups,
} from "@/lib/study-group-service";
import type { ThreadType } from "@/lib/types";

export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const user = await getCurrentUserProfile();
  if (!user || user.role !== "admin" || user.isBanned) {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới có quyền truy cập." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const resource = searchParams.get("resource") || "";
  const page = Number(searchParams.get("page") || "1");
  const pageSize = Number(searchParams.get("pageSize") || "10");
  const query = searchParams.get("q") || undefined;
  const status = searchParams.get("status") || undefined;
  const typeParam = searchParams.get("type");
  const threadType: ThreadType | "all" =
    typeParam === "question" ||
    typeParam === "news" ||
    typeParam === "research" ||
    typeParam === "challenge"
      ? typeParam
      : "all";

  const headers = { "Cache-Control": "private, no-cache" };

  switch (resource) {
    case "metrics": {
      const months = searchParams.get("months");
      return NextResponse.json(await getAdminOverviewMetrics(months), {
        headers,
      });
    }
    case "rewards":
      return NextResponse.json(
        await listAdminRewardsPaginated({ page, pageSize }),
        { headers }
      );
    case "redemptions":
      return NextResponse.json(
        await listAdminRedemptionsPaginated({ page, pageSize, status, query }),
        { headers }
      );
    case "students":
      return NextResponse.json(
        await listAdminStudentsPaginated({ page, pageSize, query }),
        { headers }
      );
    case "threads":
      return NextResponse.json(
        await listAdminThreadsPaginated({ page, pageSize, threadType, query }),
        { headers }
      );
    case "feedbacks":
      return NextResponse.json(
        await listAdminFeedbacksPaginated({ page, pageSize, status, query }),
        { headers }
      );
    case "reports":
      return NextResponse.json(
        await listAdminReportsPaginated({ page, pageSize, status, query }),
        { headers }
      );
    case "replies":
      return NextResponse.json(
        { replies: await listAllRepliesForAdmin(200) },
        { headers }
      );
    case "collections":
      return NextResponse.json(
        { collections: await listCollectionsForAdmin() },
        { headers }
      );
    case "campaigns":
      return NextResponse.json(await listCampaignsForAdmin(), { headers });
    case "groups": {
      const [groups, categories] = await Promise.all([
        listAdminStudyGroups(),
        getCategories(),
      ]);
      return NextResponse.json({ groups, categories }, { headers });
    }
    case "group_members": {
      const groupId = searchParams.get("groupId") || "";
      if (!UUID_REGEX.test(groupId)) {
        return NextResponse.json(
          { error: "Mã nhóm học tập không hợp lệ." },
          { status: 400 }
        );
      }
      const members = await listAdminStudyGroupMembers(groupId, 30);
      return NextResponse.json({ members }, { headers });
    }
    case "rules":
      return NextResponse.json(
        { rules: await getForumRules() },
        { headers }
      );
    default:
      return NextResponse.json(
        { error: "Tham số resource không hợp lệ." },
        { status: 400 }
      );
  }
}
