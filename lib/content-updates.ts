/** Explicit owner-requested content update. Runs once per database, atomically.
 * Separate from schema migrations and from editable defaults, so later CMS edits survive.
 */
export async function applyContentUpdates(database: D1Database) {
  const revision = "content-update-20261126-contact-categories";
  const applied = await database
    .prepare("SELECT id FROM site_settings WHERE id=?")
    .bind(revision)
    .first();
  if (applied) return;
  const now = new Date().toISOString();
  const guard = "NOT EXISTS (SELECT 1 FROM site_settings WHERE id=?)";
  await database.batch([
    database
      .prepare(
        `UPDATE profiles SET data=json_patch(data,?),updated=? WHERE id='main' AND ${guard}`,
      )
      .bind(
        JSON.stringify({
          career: "活动策划 · 内容创作",
          phone: "1992767889",
          wechat: "LxtfollowOandA3007",
          email: "2241392985@qq.com",
        }),
        now,
        revision,
      ),
    database
      .prepare(
        `UPDATE categories SET deleted=1,updated=? WHERE json_extract(data,'$.title') IN (?,?,?) AND ${guard}`,
      )
      .bind(now, "会展项目", "竞赛项目", "摄影创作", revision),
    database
      .prepare(
        `UPDATE projects SET deleted=1,updated=? WHERE json_extract(data,'$.category') IN (?,?,?) AND ${guard}`,
      )
      .bind(now, "会展项目", "竞赛项目", "摄影创作", revision),
    database
      .prepare(
        "INSERT OR IGNORE INTO site_settings (id,data,status,sort,deleted,updated) VALUES (?,?,?,?,?,?)",
      )
      .bind(
        revision,
        JSON.stringify({
          title: "2026-11-26 联系方式与分类更新",
          internal: true,
        }),
        "draft",
        0,
        0,
        now,
      ),
  ]);
}
