-- ============================================================================
-- SCHEMA CƠ SỞ DỮ LIỆU DIỄN ĐÀN TOÁN HỌC & TÍCH ĐIỂM ĐỔI QUÀ
-- Chạy tự động qua `npm run setup` hoặc dán vào SQL Editor của Supabase
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm" WITH SCHEMA extensions;

-- 1. Hồ sơ người dùng (Học sinh & Admin)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  nickname TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  bio TEXT NOT NULL DEFAULT '',
  grade_level TEXT NOT NULL DEFAULT 'THPT',
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  points_balance INTEGER NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
  total_earned_points INTEGER NOT NULL DEFAULT 0 CHECK (total_earned_points >= 0),
  solved_count INTEGER NOT NULL DEFAULT 0 CHECK (solved_count >= 0),
  is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  notification_prefs JSONB NOT NULL DEFAULT '{"replies":true,"mentions":true,"follows":true,"campaigns":true,"awards":true,"digest":true}'::jsonb,
  onboarding_state JSONB NOT NULL DEFAULT '{"favoriteCategories":[],"dismissed":false}'::jsonb,
  last_active_at TIMESTAMPTZ,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Chuyên mục Toán học
CREATE TABLE IF NOT EXISTS public.categories (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT 'blue',
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 3. Cấu hình toàn diễn đàn (do Admin tùy chỉnh trên Admin Portal)
CREATE TABLE IF NOT EXISTS public.site_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  site_name TEXT NOT NULL DEFAULT 'CMC',
  default_solved_points INTEGER NOT NULL DEFAULT 10 CHECK (default_solved_points > 0),
  announcement TEXT NOT NULL DEFAULT 'Chào mừng các bạn học sinh! Hãy đặt câu hỏi rõ ràng (hỗ trợ gõ công thức LaTeX hoặc đính kèm ảnh chụp đề) và giải bài giúp bạn bè để tích điểm đổi quà nhé.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Chủ đề bài toán (Threads)
CREATE TABLE IF NOT EXISTS public.threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  image_urls TEXT[] NOT NULL DEFAULT '{}',
  grade_tag TEXT NOT NULL DEFAULT 'Chung',
  thread_type TEXT NOT NULL DEFAULT 'question' CHECK (thread_type IN ('question', 'news', 'research', 'challenge')),
  challenge_ends_at TIMESTAMPTZ,
  bounty_points INTEGER NOT NULL DEFAULT 10 CHECK (bounty_points >= 0),
  author_reward_points INTEGER NOT NULL DEFAULT 0 CHECK (author_reward_points >= 0),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'solved', 'closed')),
  accepted_reply_id UUID,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  view_count INTEGER NOT NULL DEFAULT 0,
  reply_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Lời giải & Thảo luận (Replies)
CREATE TABLE IF NOT EXISTS public.replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES public.threads(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_reply_id UUID REFERENCES public.replies(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  image_urls TEXT[] NOT NULL DEFAULT '{}',
  is_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  upvotes_count INTEGER NOT NULL DEFAULT 0,
  approach_label TEXT NOT NULL DEFAULT '',
  is_best_explanation BOOLEAN NOT NULL DEFAULT FALSE,
  explanation_votes_count INTEGER NOT NULL DEFAULT 0 CHECK (explanation_votes_count >= 0),
  teacher_note TEXT NOT NULL DEFAULT '',
  teacher_note_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  teacher_note_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Lượt cảm ơn / bầu chọn lời giải hay
CREATE TABLE IF NOT EXISTS public.reply_upvotes (
  reply_id UUID NOT NULL REFERENCES public.replies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (reply_id, user_id)
);

-- 7. Sổ cái lịch sử biến động điểm (Point Ledger - chống gian lận & đối soát)
CREATE TABLE IF NOT EXISTS public.point_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('accepted_answer', 'admin_grant', 'admin_deduct', 'reward_redeem', 'reward_refund', 'challenge_reward', 'campaign_award')),
  reason TEXT NOT NULL,
  reference_id UUID,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Danh mục Quà tặng theo mốc điểm do Admin thiết lập
CREATE TABLE IF NOT EXISTS public.rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  points_cost INTEGER NOT NULL CHECK (points_cost > 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Đơn yêu cầu đổi quà của học sinh
CREATE TABLE IF NOT EXISTS public.redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reward_id UUID NOT NULL REFERENCES public.rewards(id) ON DELETE RESTRICT,
  points_spent INTEGER NOT NULL CHECK (points_spent > 0),
  student_note TEXT NOT NULL DEFAULT '',
  admin_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'fulfilled', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Góp ý, Báo lỗi & Đề xuất tính năng (Beta Feedback)
CREATE TABLE IF NOT EXISTS public.feedbacks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  category TEXT NOT NULL DEFAULT 'bug' CHECK (category IN ('bug', 'feature', 'ui_ux', 'other')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  page_url TEXT NOT NULL DEFAULT '',
  image_urls TEXT[] NOT NULL DEFAULT '{}',
  contact_name TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  admin_reply TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Thông báo trong ứng dụng (In-app Notifications)
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('new_reply', 'answer_accepted', 'author_reward', 'redemption_update', 'system', 'reply_mention', 'challenge_award', 'campaign_award')),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  href TEXT NOT NULL DEFAULT '/',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Sổ tay cá nhân — Lưu bài toán hay (Bookmarks)
CREATE TABLE IF NOT EXISTS public.thread_bookmarks (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  thread_id UUID NOT NULL REFERENCES public.threads(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, thread_id)
);

-- 13. Bộ sưu tập Chuyên đề Toán học (Collections)
CREATE TABLE IF NOT EXISTS public.collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover_color TEXT NOT NULL DEFAULT 'blue',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Liên kết bài viết trong Bộ sưu tập Chuyên đề
CREATE TABLE IF NOT EXISTS public.collection_threads (
  collection_id UUID NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  thread_id UUID NOT NULL REFERENCES public.threads(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (collection_id, thread_id)
);

-- 15. Tài liệu tĩnh của diễn đàn (Nội quy, Hướng dẫn... do Admin chỉnh sửa)
CREATE TABLE IF NOT EXISTS public.site_documents (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Giải đấu / Chiến dịch Toán học (Campaigns)
CREATE TABLE IF NOT EXISTS public.campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover_color TEXT NOT NULL DEFAULT 'blue',
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ends_at > starts_at)
);

-- 17. Bài thử thách thuộc Giải đấu (Campaign Threads)
CREATE TABLE IF NOT EXISTS public.campaign_threads (
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  thread_id UUID NOT NULL REFERENCES public.threads(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (campaign_id, thread_id)
);

-- 18. Mốc Award & Badge trong Giải đấu (Campaign Awards)
CREATE TABLE IF NOT EXISTS public.campaign_awards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  required_completed_count INTEGER NOT NULL DEFAULT 1 CHECK (required_completed_count >= 1),
  bonus_points INTEGER NOT NULL DEFAULT 0 CHECK (bonus_points >= 0),
  reward_id UUID REFERENCES public.rewards(id) ON DELETE SET NULL,
  badge_name TEXT NOT NULL,
  badge_icon TEXT NOT NULL DEFAULT 'trophy',
  badge_color TEXT NOT NULL DEFAULT 'amber',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. Sổ cái Award & Badge học sinh đã đạt được (User Campaign Awards)
CREATE TABLE IF NOT EXISTS public.user_campaign_awards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  award_id UUID NOT NULL REFERENCES public.campaign_awards(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  completed_count INTEGER NOT NULL DEFAULT 1 CHECK (completed_count >= 0),
  points_awarded INTEGER NOT NULL DEFAULT 0 CHECK (points_awarded >= 0),
  reward_id UUID REFERENCES public.rewards(id) ON DELETE SET NULL,
  reward_status TEXT NOT NULL DEFAULT 'none' CHECK (reward_status IN ('none', 'pending', 'fulfilled')),
  awarded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (award_id, user_id)
);

-- 20. Hệ thống theo dõi thành viên (Follow System - Sprint 1B)
CREATE TABLE IF NOT EXISTS public.user_follows (
  follower_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id <> following_id)
);

-- 21. Hệ thống báo cáo nội dung vi phạm (Community Safety v1 - Sprint 1B)
CREATE TABLE IF NOT EXISTS public.content_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('thread', 'reply', 'user')),
  target_id UUID NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('spam', 'harassment', 'off_topic', 'plagiarism', 'other')),
  detail TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolution_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

-- 22. Hệ thống ẩn / chặn người dùng (Community Safety v1 - Sprint 1B)
CREATE TABLE IF NOT EXISTS public.user_blocks (
  blocker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'mute' CHECK (mode IN ('mute', 'block')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

-- 23. Dòng hoạt động cộng đồng (Activity Feed - Sprint 1C)
CREATE TABLE IF NOT EXISTS public.activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('new_question', 'new_solution', 'accepted_solution', 'badge_earned', 'campaign_launched')),
  target_type TEXT NOT NULL CHECK (target_type IN ('thread', 'reply', 'campaign', 'award')),
  target_id UUID NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  href TEXT NOT NULL DEFAULT '/',
  category_slug TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 24. Nhóm học tập có cấu trúc (Study Groups - Sprint 2A)
CREATE TABLE IF NOT EXISTS public.study_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category_id INTEGER REFERENCES public.categories(id) ON DELETE SET NULL,
  cover_color TEXT NOT NULL DEFAULT 'blue',
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 25. Thành viên Nhóm học tập (Sprint 2A)
CREATE TABLE IF NOT EXISTS public.study_group_members (
  group_id UUID NOT NULL REFERENCES public.study_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'leader')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (group_id, user_id)
);

-- 26. Lượt bầu chọn "Lời giải dễ hiểu" (Collaborative Problem Solving - Sprint 2B)
CREATE TABLE IF NOT EXISTS public.reply_explanation_votes (
  reply_id UUID NOT NULL REFERENCES public.replies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (reply_id, user_id)
);

-- Nâng cấp idempotent cho các DB đã khởi tạo trước đó
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL DEFAULT '{"replies":true,"mentions":true,"follows":true,"campaigns":true,"awards":true,"digest":true}'::jsonb,
  ADD COLUMN IF NOT EXISTS onboarding_state JSONB NOT NULL DEFAULT '{"favoriteCategories":[],"dismissed":false}'::jsonb,
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ;

ALTER TABLE public.threads ADD COLUMN IF NOT EXISTS challenge_ends_at TIMESTAMPTZ;
ALTER TABLE public.threads ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES public.study_groups(id) ON DELETE SET NULL;
ALTER TABLE public.threads DROP CONSTRAINT IF EXISTS threads_thread_type_check;
ALTER TABLE public.threads ADD CONSTRAINT threads_thread_type_check CHECK (thread_type IN ('question', 'news', 'research', 'challenge'));

ALTER TABLE public.replies ADD COLUMN IF NOT EXISTS parent_reply_id UUID REFERENCES public.replies(id) ON DELETE CASCADE;
ALTER TABLE public.replies ADD COLUMN IF NOT EXISTS approach_label TEXT NOT NULL DEFAULT '';
ALTER TABLE public.replies ADD COLUMN IF NOT EXISTS is_best_explanation BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.replies ADD COLUMN IF NOT EXISTS explanation_votes_count INTEGER NOT NULL DEFAULT 0 CHECK (explanation_votes_count >= 0);
ALTER TABLE public.replies ADD COLUMN IF NOT EXISTS teacher_note TEXT NOT NULL DEFAULT '';
ALTER TABLE public.replies ADD COLUMN IF NOT EXISTS teacher_note_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.replies ADD COLUMN IF NOT EXISTS teacher_note_at TIMESTAMPTZ;

ALTER TABLE public.point_transactions DROP CONSTRAINT IF EXISTS point_transactions_type_check;
ALTER TABLE public.point_transactions ADD CONSTRAINT point_transactions_type_check CHECK (type IN ('accepted_answer', 'admin_grant', 'admin_deduct', 'reward_redeem', 'reward_refund', 'challenge_reward', 'campaign_award'));

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check CHECK (type IN ('new_reply', 'answer_accepted', 'author_reward', 'redemption_update', 'system', 'reply_mention', 'challenge_award', 'campaign_award'));

-- Indexes tối ưu tốc độ truy vấn
CREATE INDEX IF NOT EXISTS idx_threads_category_created ON public.threads(category_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_threads_status_created ON public.threads(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_threads_type_created ON public.threads(thread_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_replies_thread_created ON public.replies(thread_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_point_tx_user_created ON public.point_transactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_redemptions_status_created ON public.redemptions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_profiles_leaderboard ON public.profiles(total_earned_points DESC, solved_count DESC);
CREATE INDEX IF NOT EXISTS idx_feedbacks_status_created ON public.feedbacks(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_redemptions_reward_id ON public.redemptions(reward_id);
CREATE INDEX IF NOT EXISTS idx_feedbacks_user_id ON public.feedbacks(user_id);
CREATE INDEX IF NOT EXISTS idx_reply_upvotes_user_id ON public.reply_upvotes(user_id);
CREATE INDEX IF NOT EXISTS idx_point_transactions_created_by ON public.point_transactions(created_by);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread_created ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_threads_pinned_created ON public.threads(is_pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_threads_author_created ON public.threads(author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_threads_title_trgm ON public.threads USING GIN (title extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_replies_created_desc ON public.replies(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_replies_thread_accepted_created ON public.replies(thread_id, is_accepted DESC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_point_tx_ref_user_type ON public.point_transactions(reference_id, user_id, type, created_at DESC) WHERE reference_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_redemptions_user_created ON public.redemptions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_read_created ON public.notifications(is_read, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_feedbacks_cat_created ON public.feedbacks(category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedbacks_created_desc ON public.feedbacks(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_threads_challenge_ends ON public.threads(challenge_ends_at DESC) WHERE thread_type = 'challenge';
CREATE INDEX IF NOT EXISTS idx_replies_parent_id ON public.replies(parent_reply_id) WHERE parent_reply_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_thread_bookmarks_user_created ON public.thread_bookmarks(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_thread_bookmarks_thread_id ON public.thread_bookmarks(thread_id);
CREATE INDEX IF NOT EXISTS idx_collections_published_updated ON public.collections(is_published, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_collection_threads_col_order ON public.collection_threads(collection_id, sort_order ASC, added_at ASC);
CREATE INDEX IF NOT EXISTS idx_collection_threads_thread_id ON public.collection_threads(thread_id);
CREATE INDEX IF NOT EXISTS idx_site_documents_updated_by ON public.site_documents(updated_by);
CREATE INDEX IF NOT EXISTS idx_threads_content_trgm ON public.threads USING GIN (content extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_threads_cat_pinned_created ON public.threads(category_id, is_pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_threads_status_pinned_created ON public.threads(status, is_pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_threads_type_pinned_created ON public.threads(thread_type, is_pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_threads_created_desc ON public.threads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_threads_unanswered_created ON public.threads(is_pinned DESC, created_at DESC) WHERE thread_type = 'question' AND status = 'open' AND reply_count = 0;
CREATE INDEX IF NOT EXISTS idx_profiles_lower_display_name ON public.profiles(LOWER(display_name)) WHERE is_banned = FALSE;
CREATE INDEX IF NOT EXISTS idx_profiles_lower_nickname ON public.profiles(LOWER(nickname)) WHERE is_banned = FALSE AND nickname <> '';
CREATE INDEX IF NOT EXISTS idx_profiles_leaderboard_active ON public.profiles(total_earned_points DESC, solved_count DESC, created_at ASC) WHERE is_banned = FALSE AND (total_earned_points > 0 OR solved_count > 0);
CREATE INDEX IF NOT EXISTS idx_rewards_active_cost ON public.rewards(points_cost ASC, created_at ASC) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_campaigns_published_dates ON public.campaigns(is_published, starts_at DESC, ends_at DESC);
CREATE INDEX IF NOT EXISTS idx_campaigns_published_ends_asc ON public.campaigns(ends_at ASC, starts_at) WHERE is_published = TRUE;
CREATE INDEX IF NOT EXISTS idx_campaigns_created_by ON public.campaigns(created_by);
CREATE INDEX IF NOT EXISTS idx_campaign_threads_order ON public.campaign_threads(campaign_id, sort_order ASC, added_at ASC);
CREATE INDEX IF NOT EXISTS idx_campaign_threads_thread_id ON public.campaign_threads(thread_id);
CREATE INDEX IF NOT EXISTS idx_campaign_awards_campaign_order ON public.campaign_awards(campaign_id, required_completed_count ASC, sort_order ASC);
CREATE INDEX IF NOT EXISTS idx_campaign_awards_reward_id ON public.campaign_awards(reward_id);
CREATE INDEX IF NOT EXISTS idx_user_campaign_awards_user ON public.user_campaign_awards(user_id, awarded_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_campaign_awards_campaign ON public.user_campaign_awards(campaign_id, awarded_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_campaign_awards_reward ON public.user_campaign_awards(reward_id);
CREATE INDEX IF NOT EXISTS idx_user_campaign_awards_awarded_by ON public.user_campaign_awards(awarded_by);
CREATE INDEX IF NOT EXISTS idx_user_follows_following ON public.user_follows(following_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_reports_status_created ON public.content_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_reports_reporter_created ON public.content_reports(reporter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_reports_resolved_by ON public.content_reports(resolved_by) WHERE resolved_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_content_reports_resolved_prune ON public.content_reports((COALESCE(resolved_at, created_at)) ASC) WHERE status IN ('resolved', 'dismissed');
CREATE UNIQUE INDEX IF NOT EXISTS idx_content_reports_unique_open ON public.content_reports(reporter_id, target_type, target_id) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_user_blocks_blocked ON public.user_blocks(blocked_id);
CREATE INDEX IF NOT EXISTS idx_replies_author_created ON public.replies(author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activities_created_id ON public.activities(created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_activities_actor_created ON public.activities(actor_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_activities_target ON public.activities(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_study_groups_active ON public.study_groups(is_archived, is_public, updated_at DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_study_groups_category ON public.study_groups(category_id) WHERE category_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_study_groups_created_by ON public.study_groups(created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_study_group_members_user ON public.study_group_members(user_id, joined_at DESC);
CREATE INDEX IF NOT EXISTS idx_study_group_members_group_role_joined ON public.study_group_members(group_id, role, joined_at ASC);
CREATE INDEX IF NOT EXISTS idx_threads_group_pinned_created ON public.threads(group_id, is_pinned DESC, created_at DESC) INCLUDE (status) WHERE group_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_replies_best_explanation ON public.replies(thread_id) WHERE is_best_explanation = TRUE;
CREATE INDEX IF NOT EXISTS idx_replies_teacher_note_by ON public.replies(teacher_note_by) WHERE teacher_note_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_reply_exp_votes_user ON public.reply_explanation_votes(user_id, reply_id);
CREATE INDEX IF NOT EXISTS idx_replies_author_accepted ON public.replies(author_id, thread_id) WHERE is_accepted = TRUE;
CREATE INDEX IF NOT EXISTS idx_replies_author_helpful ON public.replies(author_id) WHERE is_best_explanation = TRUE OR explanation_votes_count > 0;

-- Bật Row Level Security (RLS) trên toàn bộ bảng trong schema `public` (theo chuẩn bảo mật Supabase)
-- Ngăn chặn tuyệt đối việc dùng Publishable Key trên trình duyệt gọi thẳng PostgREST sửa điểm/quyền Admin.
-- Mọi truy vấn đọc/ghi hợp lệ đều đi qua tầng Next.js Server Actions & Database Transactions ở phía Backend.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reply_upvotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.point_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedbacks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.thread_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_awards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_campaign_awards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reply_explanation_votes ENABLE ROW LEVEL SECURITY;

-- Khởi tạo cấu hình mặc định
INSERT INTO public.site_settings (id, site_name, default_solved_points)
VALUES (1, 'CMC', 10)
ON CONFLICT (id) DO NOTHING;

-- Khởi tạo các chuyên mục Toán học mặc định (lấy cảm hứng từ Diễn đàn Toán học VMF)
INSERT INTO public.categories (slug, name, description, color, sort_order)
VALUES
  ('dai-so', 'Đại số & Bất đẳng thức', 'Phương trình, hệ phương trình, đa thức, bất đẳng thức & cực trị đại số', 'blue', 1),
  ('giai-tich', 'Giải tích & Hàm số', 'Giới hạn, đạo hàm, khảo sát hàm số, tích phân & phương trình vi phân', 'indigo', 2),
  ('hinh-hoc', 'Hình học phẳng & Không gian', 'Hình học cổ điển, tọa độ Oxy/Oxyz, lượng giác & phép biến hình', 'emerald', 3),
  ('so-hoc-to-hop', 'Số học & Tổ hợp - Xác suất', 'Chia hết, đồng dư, phương trình nghiệm nguyên, đếm, xác suất & đồ thị', 'amber', 4),
  ('de-thi-on-luyen', 'Đề thi & Ôn luyện', 'Thảo luận đề thi vào lớp 10 Chuyên, Học sinh giỏi, Đánh giá năng lực & Tốt nghiệp THPT', 'rose', 5),
  ('khac', 'Khác', 'Chủ đề Toán học khác, thảo luận chung, phương pháp học tập và chia sẻ ngoài các chuyên mục trên', 'slate', 6)
ON CONFLICT (slug) DO NOTHING;
