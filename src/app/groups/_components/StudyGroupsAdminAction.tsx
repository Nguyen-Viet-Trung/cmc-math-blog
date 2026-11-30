"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useAppSession } from "@/hooks/useAppSession";

export function StudyGroupsAdminAction({
  label = "Quản lý Nhóm",
  openCreate = false,
}: {
  label?: string;
  openCreate?: boolean;
}) {
  const { user } = useAppSession();
  if (user?.role !== "admin") return null;

  const href = openCreate ? "/admin?tab=groups&create=1" : "/admin?tab=groups";

  return (
    <Button asChild size="sm" variant="outline">
      <Link href={href} prefetch={false}>
        {label}
      </Link>
    </Button>
  );
}
