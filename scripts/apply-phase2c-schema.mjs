import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";

const envLocalPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  for (const rawLine of fs.readFileSync(envLocalPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    process.env[key] = val;
  }
}

const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!dbUrl) {
  console.error("❌ Thiếu DIRECT_URL / DATABASE_URL trong .env.local");
  process.exit(1);
}

const sql = postgres(dbUrl, { prepare: false, max: 1, connect_timeout: 10 });

const statements = [
  // Partial index tối ưu thống kê tiến độ theo chuyên mục của từng học sinh trên /learning
  `CREATE INDEX IF NOT EXISTS idx_replies_author_accepted
    ON public.replies(author_id, thread_id)
    WHERE is_accepted = TRUE`,
  // Partial index tối ưu đếm "Lời giải dễ hiểu" của học sinh trên /learning
  `CREATE INDEX IF NOT EXISTS idx_replies_author_helpful
    ON public.replies(author_id)
    WHERE is_best_explanation = TRUE OR explanation_votes_count > 0`,
  // Partial index tối ưu truy vấn giải đấu đang mở sắp xếp theo hạn kết thúc gần nhất
  `CREATE INDEX IF NOT EXISTS idx_campaigns_published_ends_asc
    ON public.campaigns(ends_at ASC, starts_at)
    WHERE is_published = TRUE`,
];

try {
  for (const stmt of statements) {
    await sql.unsafe(stmt);
  }
  console.log(
    `✅ Đã áp dụng thành công schema Sprint 2C (${statements.length} câu lệnh SQL additive & idempotent).`
  );
} finally {
  await sql.end();
}
