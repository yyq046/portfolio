/** One-time owner edits; later changes through the CMS remain authoritative. */
export async function applyProjectRevisions(database: D1Database) {
  const revision = "content-update-20261127-project-presentation";
  const target = "file-a41ae34c4989f113ac85a5d8";
  if (
    await database
      .prepare("SELECT id FROM site_settings WHERE id=?")
      .bind(revision)
      .first()
  )
    return;
  if (
    !(await database
      .prepare("SELECT id FROM projects WHERE id=?")
      .bind(target)
      .first())
  )
    return;
  const now = new Date().toISOString();
  await database.batch([
    database
      .prepare(
        "UPDATE projects SET data=json_patch(data,?),updated=? WHERE id=? AND NOT EXISTS (SELECT 1 FROM site_settings WHERE id=?)",
      )
      .bind(JSON.stringify({ title: "梦核风海报" }), now, target, revision),
    database
      .prepare(
        "UPDATE projects SET deleted=1,updated=? WHERE id=? AND NOT EXISTS (SELECT 1 FROM site_settings WHERE id=?)",
      )
      .bind(now, "ordinary-observations", revision),
    database
      .prepare(
        "INSERT OR IGNORE INTO site_settings (id,data,status,sort,deleted,updated) VALUES (?,?,?,?,?,?)",
      )
      .bind(
        revision,
        JSON.stringify({ title: "作品改名与示例移除", internal: true }),
        "draft",
        0,
        0,
        now,
      ),
  ]);
}
