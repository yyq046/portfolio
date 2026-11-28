/** Remove the retired gallery sample once while retaining the social section. */
export async function applySocialPresentationUpdate(database: D1Database) {
  const revision = "content-update-20261128-social-gallery-removal";
  if (
    await database
      .prepare("SELECT id FROM site_settings WHERE id=?")
      .bind(revision)
      .first()
  )
    return;
  const now = new Date().toISOString();
  await database.batch([
    database
      .prepare(
        "UPDATE projects SET deleted=1,updated=? WHERE id=? AND NOT EXISTS (SELECT 1 FROM site_settings WHERE id=?)",
      )
      .bind(now, "slow-notes", revision),
    database
      .prepare(
        "INSERT OR IGNORE INTO site_settings (id,data,status,sort,deleted,updated) VALUES (?,?,?,?,?,?)",
      )
      .bind(
        revision,
        JSON.stringify({ title: "精选作品新媒体示例移除", internal: true }),
        "draft",
        0,
        0,
        now,
      ),
  ]);
}
