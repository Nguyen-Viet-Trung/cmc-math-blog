"use client";

import { useState } from "react";
import { Loader2, Plus, Save } from "lucide-react";
import {
  createStudyGroupAction,
  updateStudyGroupAction,
} from "@/app/actions/study-groups";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { getCoverAccentClass } from "@/lib/cover-accent";
import { STUDY_GROUP_COVER_COLOR_OPTIONS } from "@/lib/study-group-rules";
import type { AdminStudyGroupItem, Category } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { AdminNotice } from "../AdminRewardsTab";

export function StudyGroupFormDrawer({
  open,
  editingGroup,
  categories,
  onOpenChange,
  onSaved,
  onNotice,
}: {
  open: boolean;
  editingGroup: AdminStudyGroupItem | null;
  categories: Category[];
  onOpenChange: (open: boolean) => void;
  onSaved: (createdOrDeleted?: boolean) => Promise<void>;
  onNotice: (notice: AdminNotice | null) => void;
}) {
  const [name, setName] = useState(() => editingGroup?.name ?? "");
  const [slug, setSlug] = useState(() => editingGroup?.slug ?? "");
  const [description, setDescription] = useState(
    () => editingGroup?.description ?? ""
  );
  const [categoryId, setCategoryId] = useState<string>(() =>
    editingGroup && editingGroup.categoryId !== null
      ? String(editingGroup.categoryId)
      : ""
  );
  const [coverColor, setCoverColor] = useState(
    () => editingGroup?.coverColor ?? "blue"
  );
  const [isPublic, setIsPublic] = useState(
    () => editingGroup?.isPublic ?? true
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    onNotice(null);

    try {
      const parsedCategoryId = categoryId ? Number(categoryId) : null;
      const res = editingGroup
        ? await updateStudyGroupAction({
            id: editingGroup.id,
            name,
            slug: slug || undefined,
            description,
            categoryId: parsedCategoryId,
            coverColor,
            isPublic,
          })
        : await createStudyGroupAction({
            name,
            slug: slug || undefined,
            description,
            categoryId: parsedCategoryId,
            coverColor,
            isPublic,
          });

      if (!res.ok) {
        onNotice({
          type: "error",
          text: res.error || "Không thể lưu nhóm học tập.",
        });
        return;
      }

      onOpenChange(false);
      onNotice({
        type: "success",
        text: editingGroup
          ? "Đã cập nhật thông tin nhóm học tập!"
          : "Đã tạo nhóm học tập mới!",
      });
      await onSaved(!editingGroup);
    } catch {
      onNotice({
        type: "error",
        text: "Không thể kết nối máy chủ khi lưu nhóm học tập.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <SheetContent side="right" className="overflow-y-auto p-6">
        <div className="mb-5 pr-8">
          <SheetTitle className="text-base font-bold">
            {editingGroup ? "Chỉnh sửa Nhóm học tập" : "Tạo Nhóm học tập mới"}
          </SheetTitle>
          <SheetDescription className="mt-1">
            Tổ chức không gian thảo luận chuyên sâu cho học sinh theo chủ đề
            Toán học hoặc đội tuyển.
          </SheetDescription>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-1 flex-col"
        >
          <FieldGroup className="gap-3.5">
            <Field>
              <FieldLabel htmlFor="drawer-group-name">
                Tên nhóm học tập
              </FieldLabel>
              <Input
                id="drawer-group-name"
                required
                minLength={3}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: CLB Hình học Phẳng & Olympiad"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="drawer-group-slug">
                Đường dẫn (slug — để trống tự tạo)
              </FieldLabel>
              <Input
                id="drawer-group-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="vd: hinh-hoc-phang-olympiad"
                className="font-mono text-xs"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="drawer-group-desc">
                Mô tả mục tiêu & hoạt động nhóm
              </FieldLabel>
              <Textarea
                id="drawer-group-desc"
                rows={3}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tóm tắt trọng tâm chuyên đề, đối tượng khối lớp và lịch trao đổi bài tập..."
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="drawer-group-category">
                Chuyên mục Toán học liên kết (tùy chọn)
              </FieldLabel>
              <NativeSelect
                id="drawer-group-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="text-xs"
              >
                <option value="">Không cố định chuyên mục</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>

            <div className="grid grid-cols-2 items-end gap-3">
              <Field>
                <FieldLabel
                  htmlFor="drawer-group-color"
                  className="inline-flex items-center gap-1.5"
                >
                  <span
                    className={cn(
                      "inline-block h-2.5 w-2.5 rounded-full",
                      getCoverAccentClass(coverColor)
                    )}
                    aria-hidden="true"
                  />
                  Màu nhấn
                </FieldLabel>
                <NativeSelect
                  id="drawer-group-color"
                  value={coverColor}
                  onChange={(e) => setCoverColor(e.target.value)}
                  className="text-xs"
                >
                  {STUDY_GROUP_COVER_COLOR_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </NativeSelect>
              </Field>

              <div className="flex h-9 items-center">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                    className="size-4 rounded border-input accent-primary"
                  />
                  Nhóm công khai
                </label>
              </div>
            </div>
          </FieldGroup>

          <div className="mt-auto pt-6">
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={() => onOpenChange(false)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={saving} size="sm">
                {saving ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : editingGroup ? (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {editingGroup ? "Lưu thay đổi" : "Tạo Nhóm"}
              </Button>
            </div>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
