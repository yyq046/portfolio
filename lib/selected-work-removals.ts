/** Retire only the two works selected by the owner, retaining their source files. */
export async function applySelectedWorkRemovals(database: D1Database) {
  const revision = "content-update-20261128-two-design-removals";
  const ids = [
    "file-f7c8c44769676facc13acb00",
    "file-1e3346c72761668d99aaff3f",
  ];
  if (
    await database
      .prepare("SELECT id FROM site_settings WHERE id=?")
      .bind(revision)
      .first()
  )
    return;
  const ready = await database
    .prepare("SELECT COUNT(*) AS count FROM projects WHERE id IN (?,?)")
    .bind(...ids)
    .first<{ count: number }>();
  if (ready?.count !== ids.length) return;
  const now = new Date().toISOString();
  await database.batch([
    database
      .prepare(
        "UPDATE projects SET deleted=1,updated=? WHERE id IN (?,?) AND NOT EXISTS (SELECT 1 FROM site_settings WHERE id=?)",
      )
      .bind(now, ...ids, revision),
    database
      .prepare(
        "INSERT OR IGNORE INTO site_settings (id,data,status,sort,deleted,updated) VALUES (?,?,?,?,?,?)",
      )
      .bind(
        revision,
        JSON.stringify({ title: "劳动之美与毕业派对封面移除", internal: true }),
        "draft",
        0,
        0,
        now,
      ),
  ]);
}
