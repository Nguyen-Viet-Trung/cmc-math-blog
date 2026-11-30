import Link from "next/link";
import { Compass, Layers, Sparkles, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";

export function LearningDisabledState() {
  return (
    <div className="mx-auto max-w-xl">
      <Empty className="border-solid py-12">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Compass className="text-muted-foreground" aria-hidden="true" />
          </EmptyMedia>
          <h1
            data-slot="empty-title"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Lộ trình học tập tạm thời chưa bật
          </h1>
          <EmptyDescription>
            Tính năng Bảng điều khiển Lộ trình học tập hiện đang tạm ẩn bởi cấu
            hình hệ thống. Bạn vẫn có thể khám phá diễn đàn, chuyên đề và giải
            đấu bình thường.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild size="sm">
            <Link href="/" prefetch={false}>
              Về Diễn đàn
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/collections" prefetch={false}>
              Xem Chuyên đề
            </Link>
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  );
}

export function LearningGuestState() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <Empty className="border-solid py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Compass className="text-primary" aria-hidden="true" />
          </EmptyMedia>
          <h1
            data-slot="empty-title"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Lộ trình học tập cá nhân hóa
          </h1>
          <EmptyDescription>
            Đăng nhập tài khoản CMC để theo dõi hoạt động theo từng chuyên mục
            Toán, tiến độ chuyên đề và nhận gợi ý bài toán phù hợp mỗi ngày.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild size="sm">
            <Link href="/login?next=/learning" prefetch={false}>
              Đăng nhập để xem lộ trình
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/" prefetch={false}>
              Khám phá Diễn đàn
            </Link>
          </Button>
        </EmptyContent>
      </Empty>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="space-y-2 p-4">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Target className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-semibold text-foreground">
            Hoạt động theo chuyên mục
          </h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Nhìn nhanh các lĩnh vực Toán bạn thường luyện tập như Đại số, Hình
            học, Giải tích hay Số học.
          </p>
        </Card>

        <Card className="space-y-2 p-4">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-bounty-surface text-bounty">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-semibold text-foreground">
            Gợi ý bước tiếp theo
          </h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Đề xuất câu hỏi chưa có lời giải, giải đấu đang mở còn thử thách và
            bài trong Sổ tay chưa giải.
          </p>
        </Card>

        <Card className="space-y-2 p-4">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-success-surface text-success">
            <Layers className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-semibold text-foreground">
            Tiến độ Chuyên đề
          </h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Theo dõi số bài toán bạn đã giải hoặc đã lưu trong các bộ sưu tập
            chuyên đề của câu lạc bộ.
          </p>
        </Card>
      </div>
    </div>
  );
}
