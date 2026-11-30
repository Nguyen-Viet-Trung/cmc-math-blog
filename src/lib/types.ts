import type { NotificationPrefs } from "./notification-prefs";
import type {
  OnboardingProgress,
  OnboardingState,
  OnboardingStepId,
  OnboardingStepStatus,
} from "./onboarding";

export type {
  NotificationPrefs,
  OnboardingProgress,
  OnboardingState,
  OnboardingStepId,
  OnboardingStepStatus,
};

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  nickname: string;
  avatarUrl: string | null;
  bio: string;
  gradeLevel: string;
  role: "student" | "admin";
  pointsBalance: number;
  totalEarnedPoints: number;
  solvedCount: number;
  isBanned: boolean;
  notificationPrefs?: NotificationPrefs;
  onboardingState?: OnboardingState;
  lastActiveAt?: string | null;
  joinedAt: string;
  createdAt: string;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  description: string;
  color: string;
  sortOrder: number;
}

export interface SiteSettings {
  siteName: string;
  defaultSolvedPoints: number;
  announcement: string;
}

export interface ForumDocument {
  slug: string;
  title: string;
  content: string;
  updatedAt: string;
  updatedByName: string | null;
}

export type ThreadType = "question" | "news" | "research" | "challenge";
export type ThreadStatus = "open" | "solved" | "closed";
export type HomeThreadStatusFilter = "all" | "open" | "unanswered" | "solved";

export interface ThreadSummary {
  id: string;
  title: string;
  contentPreview: string;
  imageCount: number;
  gradeTag: string;
  threadType: ThreadType;
  challengeEndsAt: string | null;
  bountyPoints: number;
  authorRewardPoints: number;
  status: "open" | "solved" | "closed";
  acceptedReplyId: string | null;
  isPinned: boolean;
  viewCount: number;
  replyCount: number;
  createdAt: string;
  author: {
    id: string;
    displayName: string;
    nickname?: string;
    avatarUrl: string | null;
    gradeLevel: string;
    role: "student" | "admin";
  };
  category: {
    id: number;
    slug: string;
    name: string;
    color: string;
  };
}

export interface ReplyItem {
  id: string;
  threadId: string;
  parentReplyId: string | null;
  content: string;
  imageUrls: string[];
  isAccepted: boolean;
  upvotesCount: number;
  viewerHasUpvoted: boolean;
  approachLabel: string;
  isBestExplanation: boolean;
  explanationVotesCount: number;
  viewerVotedBestExplanation: boolean;
  teacherNote: string;
  teacherNoteByName: string | null;
  teacherNoteAt: string | null;
  createdAt: string;
  updatedAt?: string;
  author: {
    id: string;
    displayName: string;
    nickname?: string;
    avatarUrl: string | null;
    gradeLevel: string;
    role: "student" | "admin";
    solvedCount: number;
  };
}

export interface ThreadCollectionRef {
  id: string;
  slug: string;
  title: string;
}

export interface StudyGroupRef {
  id: string;
  slug: string;
  name: string;
  coverColor: string;
}

export interface ThreadDetail {
  id: string;
  title: string;
  content: string;
  imageUrls: string[];
  gradeTag: string;
  threadType: ThreadType;
  challengeEndsAt: string | null;
  bountyPoints: number;
  authorRewardPoints: number;
  status: "open" | "solved" | "closed";
  acceptedReplyId: string | null;
  isPinned: boolean;
  viewCount: number;
  replyCount: number;
  hiddenRepliesCount: number;
  viewerBookmarked: boolean;
  collections: ThreadCollectionRef[];
  groupId?: string | null;
  group?: StudyGroupRef | null;
  createdAt: string;
  updatedAt?: string;
  author: {
    id: string;
    displayName: string;
    nickname?: string;
    avatarUrl: string | null;
    gradeLevel: string;
    role: "student" | "admin";
  };
  category: {
    id: number;
    slug: string;
    name: string;
    color: string;
  };
  replies: ReplyItem[];
}

export interface ThreadDiscussionSnapshot {
  status: "open" | "solved" | "closed";
  threadType: ThreadType;
  challengeEndsAt: string | null;
  acceptedReplyId: string | null;
  bountyPoints: number;
  authorRewardPoints: number;
  isPinned: boolean;
  replyCount: number;
  hiddenRepliesCount: number;
  replies: ReplyItem[];
}

export interface AdminThreadManageItem {
  id: string;
  title: string;
  threadType: ThreadType;
  challengeEndsAt: string | null;
  gradeTag: string;
  categoryName: string;
  status: "open" | "solved" | "closed";
  bountyPoints: number;
  authorRewardPoints: number;
  isPinned: boolean;
  replyCount: number;
  viewCount: number;
  createdAt: string;
  authorId: string;
  authorName: string;
  authorEmail: string;
  authorBanned: boolean;
}

export interface RewardItem {
  id: string;
  name: string;
  description: string;
  imageUrl: string | null;
  pointsCost: number;
  stock: number;
  isActive: boolean;
  createdAt: string;
}

export interface RedemptionItem {
  id: string;
  userId: string;
  userDisplayName: string;
  userEmail: string;
  rewardId: string;
  rewardName: string;
  rewardImageUrl: string | null;
  pointsSpent: number;
  studentNote: string;
  adminNote: string;
  status: "pending" | "approved" | "fulfilled" | "rejected";
  createdAt: string;
}

export type FeedbackCategory = "bug" | "feature" | "ui_ux" | "other";
export type FeedbackStatus = "open" | "in_progress" | "resolved" | "closed";

export interface FeedbackItem {
  id: string;
  userId: string | null;
  authorName: string;
  contactEmail?: string;
  category: FeedbackCategory;
  title: string;
  description: string;
  pageUrl: string;
  imageUrls: string[];
  status: FeedbackStatus;
  adminReply: string;
  createdAt: string;
}

export interface PointTransactionItem {
  id: string;
  userId: string;
  userDisplayName?: string;
  amount: number;
  type:
    | "accepted_answer"
    | "admin_grant"
    | "admin_deduct"
    | "reward_redeem"
    | "reward_refund"
    | "challenge_reward"
    | "campaign_award";
  reason: string;
  referenceId: string | null;
  createdAt: string;
}

export type ReplySuspicionCode =
  | "mutual_pair"
  | "repeated_pair"
  | "short_accepted"
  | "ultra_fast_reply";

export interface AdminReplyAuditItem {
  id: string;
  threadId: string;
  threadTitle: string;
  threadStatus: "open" | "solved" | "closed";
  threadBountyPoints: number;
  threadCreatedAt: string;
  threadAuthorId: string;
  threadAuthorName: string;
  threadAuthorEmail: string;
  replyAuthorId: string;
  replyAuthorName: string;
  replyAuthorEmail: string;
  replyAuthorGrade: string;
  replyAuthorPoints: number;
  replyAuthorSolvedCount: number;
  replyAuthorBanned: boolean;
  content: string;
  imageUrls: string[];
  isAccepted: boolean;
  upvotesCount: number;
  awardedPoints: number;
  acceptedByName: string | null;
  secondsAfterThread: number;
  createdAt: string;
}

export interface BuffPairSummary {
  pairKey: string;
  userAId: string;
  userAName: string;
  userAEmail: string;
  userBId: string;
  userBName: string;
  userBEmail: string;
  aAcceptedBCount: number;
  bAcceptedACount: number;
  totalAcceptedCount: number;
  totalPointsTransferred: number;
  isMutual: boolean;
}

export type NotificationType =
  | "new_reply"
  | "answer_accepted"
  | "author_reward"
  | "redemption_update"
  | "system"
  | "reply_mention"
  | "challenge_award"
  | "campaign_award";

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  href: string;
  isRead: boolean;
  createdAt: string;
}

export interface CollectionSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverColor: string;
  isPublished: boolean;
  threadCount: number;
  solvedCount: number;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionThreadItem {
  thread: ThreadSummary;
  sortOrder: number;
  note: string;
  addedAt: string;
}

export interface CollectionDetail extends CollectionSummary {
  items: CollectionThreadItem[];
}

export interface PaginatedThreadsResult {
  items: ThreadSummary[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PublicLeaderboardEntry {
  id: string;
  displayName: string;
  nickname: string;
  avatarUrl: string | null;
  bio: string;
  gradeLevel: string;
  role: "student" | "admin";
  totalEarnedPoints: number;
  solvedCount: number;
}

export interface PublicMemberProfile {
  id: string;
  displayName: string;
  nickname: string;
  avatarUrl: string | null;
  bio: string;
  gradeLevel: string;
  role: "student" | "admin";
  totalEarnedPoints: number;
  solvedCount: number;
  joinedAt: string;
  threadsCount: number;
  repliesCount: number;
  recentThreads: ThreadSummary[];
}

export type CampaignPhase = "upcoming" | "active" | "ended";

export type BadgeIconKey =
  | "trophy"
  | "medal"
  | "crown"
  | "star"
  | "flame"
  | "award"
  | "sparkles"
  | "shield";

export type BadgeColorKey =
  | "amber"
  | "blue"
  | "emerald"
  | "rose"
  | "indigo"
  | "slate";

export type CampaignRewardStatus = "none" | "pending" | "fulfilled";

export interface CampaignBadgePreview {
  awardId: string;
  badgeName: string;
  badgeIcon: BadgeIconKey;
  badgeColor: BadgeColorKey;
  requiredCompletedCount: number;
}

export interface CampaignAwardItem {
  id: string;
  campaignId: string;
  title: string;
  description: string;
  requiredCompletedCount: number;
  bonusPoints: number;
  rewardId: string | null;
  rewardName: string | null;
  rewardImageUrl: string | null;
  badgeName: string;
  badgeIcon: BadgeIconKey;
  badgeColor: BadgeColorKey;
  sortOrder: number;
  grantedCount: number;
}

export interface CampaignSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverColor: string;
  startsAt: string;
  endsAt: string;
  isPublished: boolean;
  threadCount: number;
  awardCount: number;
  awardeesCount: number;
  badgesPreview: CampaignBadgePreview[];
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignThreadItem {
  thread: ThreadSummary;
  sortOrder: number;
  note: string;
  addedAt: string;
}

export interface CampaignGrantItem {
  id: string;
  campaignId: string;
  awardId: string;
  awardTitle: string;
  badgeName: string;
  badgeIcon: BadgeIconKey;
  badgeColor: BadgeColorKey;
  userId: string;
  userDisplayName: string;
  userAvatarUrl: string | null;
  userGradeLevel: string;
  completedCount: number;
  pointsAwarded: number;
  rewardId: string | null;
  rewardName: string | null;
  rewardStatus: CampaignRewardStatus;
  awardedAt: string;
}

export interface CampaignDetail extends CampaignSummary {
  items: CampaignThreadItem[];
  awards: CampaignAwardItem[];
  recentGrants: CampaignGrantItem[];
}

export interface UserEarnedBadge {
  id: string;
  campaignId: string;
  campaignSlug: string;
  campaignTitle: string;
  awardId: string;
  awardTitle: string;
  badgeName: string;
  badgeIcon: BadgeIconKey;
  badgeColor: BadgeColorKey;
  pointsAwarded: number;
  rewardId: string | null;
  rewardName: string | null;
  rewardStatus: CampaignRewardStatus;
  awardedAt: string;
}

export interface UnlockedCampaignAwardSummary {
  campaignId: string;
  campaignSlug: string;
  campaignTitle: string;
  awardId: string;
  awardTitle: string;
  badgeName: string;
  bonusPoints: number;
  rewardName: string | null;
}

export interface PublicBadgeCatalogItem {
  awardId: string;
  campaignId: string;
  campaignSlug: string;
  campaignTitle: string;
  campaignStartsAt: string;
  campaignEndsAt: string;
  awardTitle: string;
  awardDescription: string;
  requiredCompletedCount: number;
  bonusPoints: number;
  rewardName: string | null;
  badgeName: string;
  badgeIcon: BadgeIconKey;
  badgeColor: BadgeColorKey;
  grantedCount: number;
}

export interface BadgeCollectorPreview {
  id: string;
  badgeName: string;
  badgeIcon: BadgeIconKey;
  badgeColor: BadgeColorKey;
}

export interface BadgeCollectorSummary {
  userId: string;
  displayName: string;
  nickname: string;
  avatarUrl: string | null;
  gradeLevel: string;
  badgeCount: number;
  totalBonusPoints: number;
  recentBadges: BadgeCollectorPreview[];
}

export interface PublicBadgeCollectionData {
  badges: PublicBadgeCatalogItem[];
  collectors: BadgeCollectorSummary[];
  totalGrantsCount: number;
  totalAwardeesCount: number;
}

export interface MemberFollowSummary {
  followersCount: number;
  followingCount: number;
  viewerIsFollowing: boolean;
}

export type ReportTargetType = "thread" | "reply" | "user";

export type ReportReason =
  | "spam"
  | "harassment"
  | "off_topic"
  | "plagiarism"
  | "other";

export type ReportStatus = "open" | "resolved" | "dismissed";

export type UserBlockMode = "mute" | "block";

export interface ContentReportItem {
  id: string;
  reporterId: string;
  reporterName: string;
  reporterEmail: string;
  targetType: ReportTargetType;
  targetId: string;
  targetLabel: string;
  targetHref: string | null;
  targetAuthorName: string | null;
  reason: ReportReason;
  detail: string;
  status: ReportStatus;
  resolvedById: string | null;
  resolvedByName: string | null;
  resolutionNote: string;
  createdAt: string;
  resolvedAt: string | null;
}

export type ActivityEventType =
  | "new_question"
  | "new_solution"
  | "accepted_solution"
  | "badge_earned"
  | "campaign_launched";

export type ActivityTargetType = "thread" | "reply" | "campaign" | "award";

export type ActivityFeedTab = "discover" | "following";

export interface ActivityCursor {
  createdAt: string;
  id: string;
}

export interface ActivityItem {
  id: string;
  actorId: string;
  eventType: ActivityEventType;
  targetType: ActivityTargetType;
  targetId: string;
  title: string;
  summary: string;
  href: string;
  categorySlug: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  actor: {
    id: string;
    displayName: string;
    nickname: string;
    avatarUrl: string | null;
    gradeLevel: string;
    role: "student" | "admin";
  };
}

export interface ActivityFeedPage {
  items: ActivityItem[];
  nextCursor: string | null;
  hasMore: boolean;
}

export type StudyGroupMemberRole = "member" | "leader";

export interface StudyGroupSummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  categoryId: number | null;
  categoryName: string | null;
  categorySlug: string | null;
  coverColor: string;
  isPublic: boolean;
  isArchived: boolean;
  memberCount: number;
  threadCount: number;
  solvedThreadCount: number;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudyGroupMemberItem {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  gradeLevel: string;
  role: StudyGroupMemberRole;
  joinedAt: string;
}

export interface StudyGroupContributorItem {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  gradeLevel: string;
  role: StudyGroupMemberRole;
  groupThreadsCount: number;
  groupRepliesCount: number;
  groupAcceptedCount: number;
  contributionScore: number;
}

export interface StudyGroupDetail {
  group: StudyGroupSummary;
  threads: PaginatedThreadsResult;
  members: StudyGroupMemberItem[];
  topContributors: StudyGroupContributorItem[];
}

export interface AdminStudyGroupMemberPreview {
  userId: string;
  displayName: string;
  email: string;
  gradeLevel: string;
  role: StudyGroupMemberRole;
  joinedAt: string;
}

export type AdminStudyGroupItem = StudyGroupSummary;

export interface LearningSummaryStats {
  totalSolvedThreads: number;
  acceptedSolutionsCount: number;
  helpfulExplanationsCount: number;
  badgesCount: number;
  bookmarksCount: number;
  joinedGroupsCount: number;
  threadsPostedCount: number;
  totalEarnedPoints: number;
}

export interface LearningTopicProgressItem {
  categoryId: number;
  slug: string;
  name: string;
  color: string;
  acceptedSolutions: number;
  threadsPosted: number;
  bookmarkedCount: number;
  activityScore: number;
  activityPercent: number;
  isFavorite: boolean;
}

export interface LearningCollectionProgressItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverColor: string;
  totalThreads: number;
  solvedByUserCount: number;
  bookmarkedByUserCount: number;
  touchedCount: number;
  progressPercent: number;
}

export type LearningNextStepKind =
  | "unanswered_question"
  | "active_campaign"
  | "bookmarked_unsolved";

export interface LearningNextStepItem {
  id: string;
  kind: LearningNextStepKind;
  title: string;
  subtitle: string;
  href: string;
  badgeText: string;
  metaText: string;
  categorySlug: string | null;
  categoryName: string | null;
}

export interface PersonalLearningDashboard {
  displayName: string;
  favoriteCategories: string[];
  summary: LearningSummaryStats;
  topicProgress: LearningTopicProgressItem[];
  activeCollections: LearningCollectionProgressItem[];
  nextSteps: LearningNextStepItem[];
  hasAnyActivity: boolean;
}
