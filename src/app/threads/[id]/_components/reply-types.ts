import type { ReplyItem, ThreadStatus } from "@/lib/types";

export interface ThreadReplyFeedback {
  type: "success" | "error";
  text: string;
}

export interface ThreadReplyContext {
  threadId: string;
  threadAuthorId: string;
  viewerId: string | null;
  isThreadOwner: boolean;
  isAdmin: boolean;
  bountyPoints: number;
  status: ThreadStatus;
  isArticleThread: boolean;
  isChallengeThread: boolean;
  canChooseAccepted: boolean;
  canAwardChallenge: boolean;
}

export interface ThreadReplyActions {
  onRefresh: () => void;
  onUpvote: (replyId: string) => void;
  onToggleExplanationVote: (replyId: string) => void;
  onMarkBestExplanation: (replyId: string, value: boolean) => void;
  onSaveTeacherNote: (replyId: string, note: string) => Promise<boolean>;
  onRequestAccept: (reply: ReplyItem) => void;
  onRequestAwardChallenge: (reply: ReplyItem) => void;
  onReplyTo: (reply: ReplyItem) => void;
  onQuote: (reply: ReplyItem) => void;
  onRequestReport: (reply: ReplyItem) => void;
  onFeedback: (feedback: ThreadReplyFeedback | null) => void;
}
