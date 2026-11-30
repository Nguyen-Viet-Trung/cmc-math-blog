"use client";

import { useState } from "react";
import { Check, Loader2, Trash2, X } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { TEACHER_NOTE_MAX_LENGTH } from "@/lib/collaborative-rules";

interface TeacherNoteFormProps {
  replyId: string;
  initialNote: string;
  isSaving: boolean;
  onCancel: () => void;
  onSave: (replyId: string, note: string) => Promise<boolean>;
}

export function TeacherNoteForm({
  replyId,
  initialNote,
  isSaving,
  onCancel,
  onSave,
}: TeacherNoteFormProps) {
  const [draft, setDraft] = useState(initialNote);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const trimmedOriginal = initialNote.trim();
  const trimmedDraft = draft.trim();
  const hasNote = trimmedOriginal.length > 0;
  const isUnchanged = trimmedDraft === trimmedOriginal;
  const isEmptyNewNote = !hasNote && trimmedDraft.length === 0;
  const canSubmit = !isSaving && !isUnchanged && !isEmptyNewNote;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    if (hasNote && trimmedDraft.length === 0) {
      setConfirmClearOpen(true);
      return;
    }
    const ok = await onSave(replyId, draft);
    if (ok) {
      onCancel();
    }
  }

  async function handleConfirmClear() {
    const ok = await onSave(replyId, "");
    if (ok) {
      setDraft("");
      setConfirmClearOpen(false);
      onCancel();
    }
  }

  return (
    <>
      <form onSubmit={(e) => void handleSubmit(e)} className="mt-2.5 space-y-2">
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={TEACHER_NOTE_MAX_LENGTH}
          rows={3}
          disabled={isSaving}
          placeholder="Nhập nhận xét chuyên môn, gợi ý trình bày hoặc lời khen (hỗ trợ LaTeX $...$)..."
          aria-label="Nội dung nhận xét của Giáo viên"
          className="bg-card text-sm"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {trimmedDraft.length}/{TEACHER_NOTE_MAX_LENGTH} ký tự
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {hasNote && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={isSaving}
                onClick={() => setConfirmClearOpen(true)}
                className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Xóa nhận xét
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isSaving}
              onClick={onCancel}
              className="h-7 px-2.5 text-xs"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Hủy
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={!canSubmit}
              className="h-7 px-2.5 text-xs"
            >
              {isSaving ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Lưu nhận xét
            </Button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={confirmClearOpen}
        onOpenChange={setConfirmClearOpen}
        title="Xóa nhận xét của Giáo viên?"
        description="Nội dung nhận xét chuyên môn hiện tại trên lời giải này sẽ bị xóa."
        confirmLabel="Xóa nhận xét"
        confirmVariant="destructive"
        isLoading={isSaving}
        onConfirm={handleConfirmClear}
      />
    </>
  );
}
