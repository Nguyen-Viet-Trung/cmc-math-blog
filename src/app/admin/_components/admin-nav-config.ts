import {
  Bug,
  CheckCircle2,
  FileText,
  Flag,
  Gift,
  Layers,
  LayoutDashboard,
  Medal,
  MessageSquareWarning,
  ScrollText,
  Settings,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { AdminDashboardCounts } from "@/lib/admin-list-service";
import type { AdminTabId } from "./admin-tabs";

export interface AdminNavItem {
  id: AdminTabId;
  label: string;
  description: string;
  icon: LucideIcon;
  badgeText?: string;
  badgeTone?: "default" | "bounty" | "destructive";
}

export interface AdminNavGroup {
  heading: string;
  items: AdminNavItem[];
}

export function buildAdminNavGroups(
  counts: AdminDashboardCounts,
  detectedSuspiciousCount: number | null
): AdminNavGroup[] {
  const hasSuspicious =
    detectedSuspiciousCount !== null && detectedSuspiciousCount > 0;
  const totalPendingTasks =
    counts.openReportsCount +
    counts.pendingRedemptionsCount +
    counts.openFeedbacksCount;
  return [
    {
      heading: "Tổng quan",
      items: [
        {
          id: "overview",
          label: "Dashboard Tổng quan",
          description:
            "Theo dõi tăng trưởng người dùng, bài viết, bình luận, lời giải đúng, Research & News theo từng tháng.",
          icon: LayoutDashboard,
          badgeText:
            totalPendingTasks > 0 ? `${totalPendingTasks} cần xử lý` : undefined,
          badgeTone:
            counts.openReportsCount > 0
              ? "destructive"
              : totalPendingTasks > 0
                ? "bounty"
                : "default",
        },
      ],
    },
    {
      heading: "Cộng đồng & Nội dung",
      items: [
        {
          id: "students",
          label: "Học sinh",
          description:
            "Quản lý tài khoản, điều chỉnh điểm đổi quà, ngày gia nhập và phân quyền khóa.",
          icon: Users,
          badgeText: String(counts.studentsCount),
        },
        {
          id: "threads",
          label: "Bài viết & Thưởng",
          description:
            "Phân loại bài viết và trao điểm thưởng khuyến khích cho tác giả bài hay.",
          icon: FileText,
          badgeText: String(counts.threadsCount),
        },
        {
          id: "collections",
          label: "Chuyên đề",
          description:
            "Tạo lộ trình ôn tập và sắp xếp các bài toán tiêu biểu theo chủ đề.",
          icon: Layers,
          badgeText: String(counts.collectionsCount),
        },
        {
          id: "campaigns",
          label: "Giải đấu & Huy hiệu",
          description:
            "Thiết kế giải đấu theo thời gian, gắn thử thách, cài đặt Award (điểm/quà Shop) và Huy hiệu cho học sinh.",
          icon: Medal,
          badgeText: String(counts.campaignsCount),
        },
        {
          id: "groups",
          label: "Nhóm học tập",
          description:
            "Tạo, chỉnh sửa, lưu trữ các nhóm học tập theo chuyên đề và phân quyền Nhóm trưởng.",
          icon: UsersRound,
          badgeText: String(counts.groupsCount),
        },
        {
          id: "replies",
          label: "Kiểm duyệt Bình luận",
          description:
            "Rà soát dấu hiệu trao điểm chéo (buff điểm), thu hồi điểm hoặc xóa bình luận vi phạm.",
          icon: MessageSquareWarning,
          badgeText: hasSuspicious
            ? `${detectedSuspiciousCount} nghi vấn`
            : String(counts.repliesCount),
          badgeTone: hasSuspicious ? "destructive" : "default",
        },
        {
          id: "reports",
          label: "Báo cáo vi phạm",
          description:
            "Xem xét, xử lý hoặc bỏ qua các báo cáo bài viết, bình luận và thành viên từ cộng đồng.",
          icon: Flag,
          badgeText:
            counts.openReportsCount > 0
              ? `${counts.openReportsCount} mở`
              : String(counts.reportsCount),
          badgeTone: counts.openReportsCount > 0 ? "destructive" : "default",
        },
      ],
    },
    {
      heading: "Cửa hàng & Phản hồi",
      items: [
        {
          id: "rewards",
          label: "Quà tặng",
          description:
            "Thiết lập danh mục phần quà, mốc điểm quy đổi và số lượng tồn kho.",
          icon: Gift,
          badgeText: String(counts.rewardsCount),
        },
        {
          id: "redemptions",
          label: "Đổi quà",
          description:
            "Duyệt đơn yêu cầu đổi quà, xác nhận đã trao hoặc từ chối hoàn điểm.",
          icon: CheckCircle2,
          badgeText:
            counts.pendingRedemptionsCount > 0
              ? `${counts.pendingRedemptionsCount} mới`
              : String(counts.redemptionsCount),
          badgeTone:
            counts.pendingRedemptionsCount > 0 ? "bounty" : "default",
        },
        {
          id: "feedbacks",
          label: "Góp ý & Báo lỗi",
          description:
            "Tiếp nhận, phản hồi công khai và cập nhật tiến độ xử lý góp ý từ thành viên.",
          icon: Bug,
          badgeText:
            counts.openFeedbacksCount > 0
              ? `${counts.openFeedbacksCount} mở`
              : String(counts.feedbacksCount),
          badgeTone: counts.openFeedbacksCount > 0 ? "bounty" : "default",
        },
      ],
    },
    {
      heading: "Hệ thống",
      items: [
        {
          id: "rules",
          label: "Nội quy diễn đàn",
          description:
            "Soạn thảo và cập nhật bộ Nội quy Rich Text hiển thị công khai cho toàn bộ thành viên.",
          icon: ScrollText,
        },
        {
          id: "settings",
          label: "Cài đặt",
          description:
            "Tên diễn đàn, điểm thưởng mặc định khi giải bài và thông báo ghim trang chủ.",
          icon: Settings,
        },
      ],
    },
  ];
}
