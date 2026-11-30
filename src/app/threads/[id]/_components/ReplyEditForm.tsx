"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Check, Loader2, X } from "lucide-react";
import { updateReplyAction } from "@/app/actions/forum";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ThreadReplyFeedback } from "./reply-types";

const MathEditor = dynamic(
  () => import("@/components/MathEditor").then((m) => m.MathEditor),
  {
    loading: () => <Skeleton className="h-32 w-full rounded-lg" />,
  }
);

interface ReplyEditFormProps {
  replyId: string;
  initialContent: string;
  initialImageUrls: string[];
  onSaved: () => void;
  onCancel: () => void;
  onFeedback: (feedback: ThreadReplyFeedback | null) => void;
}

export function ReplyEditForm({
  replyId,
  initialContent,
  initialImageUrls,
  onSaved,
  onCancel,
  onFeedback,
}: ReplyEditFormProps) {
  const [editContent, setEditContent] = useState(initialContent);
  const [editImages, setEditImages] = useState<string[]>(initialImageUrls);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isUploading || isSaving) return;
    setIsSaving(true);
    try {
      const res = await updateReplyAction({
        replyId,
        content: editContent,
        imageUrls: editImages,
      });
      if (!res.ok) {
        onFeedback({
          type: "error",
          text: res.error || "Không thể lưu chỉnh sửa bình luận.",
        });
        return;
      }
      onFeedback({ type: "success", text: "Đã cập nhật bình luận!" });
      onSaved();
    } catch {
      onFeedback({
        type: "error",
        text: "Không thể kết nối máy chủ khi lưu chỉnh sửa.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
      <MathEditor
        value={editContent}
        onChange={setEditContent}
        imageUrls={editImages}
        onChangeImages={setEditImages}
        onUploadingChange={setIsUploading}
        rows={4}
      />
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isSaving}
          onClick={onCancel}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Hủy
        </Button>
        <Button type="submit" size="sm" disabled={isSaving || isUploading}>
          {isSaving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Lưu
        </Button>
      </div>
    </form>
  );
}
