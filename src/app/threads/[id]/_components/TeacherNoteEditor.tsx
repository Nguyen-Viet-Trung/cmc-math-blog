"use client";

import dynamic from "next/dynamic";
import { GraduationCap, Pencil } from "lucide-react";
import { MathContent } from "@/components/MathContent";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTimeVN } from "@/lib/format";

const TeacherNoteForm = dynamic(
  () => import("./TeacherNoteForm").then((m) => m.TeacherNoteForm),
  {
    ssr: false,
    loading: () => <Skeleton className="mt-2.5 h-24 w-full rounded-md" />,
  }
);

interface TeacherNoteEditorProps {
  replyId: string;
  teacherNote: string;
  teacherNoteByName: string | null;
  teacherNoteAt: string | null;
  isAdmin: boolean;
  isOpen: boolean;
  editorEpoch: number;
  isSaving: boolean;
  onOpenEditor: () => void;
  onCloseEditor: () => void;
  onSave: (replyId: string, note: string) => Promise<boolean>;
}

export function TeacherNoteEditor({
  replyId,
  teacherNote,
  teacherNoteByName,
  teacherNoteAt,
  isAdmin,
  isOpen,
  editorEpoch,
  isSaving,
  onOpenEditor,
  onCloseEditor,
  onSave,
}: TeacherNoteEditorProps) {
  const hasNote = teacherNote.trim().length > 0;
  if (!hasNote && !(isAdmin && isOpen)) {
    return null;
  }

  return (
    <div className="min-w-0 rounded-lg border border-primary/25 bg-primary/5 p-3.5 dark:border-primary/35 dark:bg-primary/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
          <GraduationCap
            className="h-4 w-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span className="font-semibold text-primary">
            Nhận xét của Giáo viên
          </span>
          {teacherNoteByName && (
            <span className="text-muted-foreground">• {teacherNoteByName}</span>
          )}
          {teacherNoteAt && (
            <span className="tabular-nums text-muted-foreground">
              • {formatDateTimeVN(teacherNoteAt)}
            </span>
          )}
        </div>

        {isAdmin && !isOpen && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onOpenEditor}
            className="h-6 px-2 text-xs text-primary hover:bg-primary/10 hover:text-primary"
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
            Sửa
          </Button>
        )}
      </div>

      {isAdmin && isOpen ? (
        <TeacherNoteForm
          key={`${replyId}-${editorEpoch}`}
          replyId={replyId}
          initialNote={teacherNote}
          isSaving={isSaving}
          onCancel={onCloseEditor}
          onSave={onSave}
        />
      ) : (
        <div className="mt-2 min-w-0 break-words text-sm leading-relaxed text-foreground">
          <MathContent content={teacherNote} />
        </div>
      )}
    </div>
  );
}
