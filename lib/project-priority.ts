/** Applies the owner's requested priorities and removals once, preserving later CMS edits. */
export async function applyProjectPriority(database: D1Database) {
  const revision = "content-update-20261127-featured-order";
  const ids = [
    "file-d4b4eed59a3f5018ea5bbef7",
    "file-a41ae34c4989f113ac85a5d8",
    "file-f91b7856e5460b8dbb9abc21",
  ];
  if (
    await database
      .prepare("SELECT id FROM site_settings WHERE id=?")
      .bind(revision)
      .first()
  )
    return;
  const ready = await database
    .prepare("SELECT COUNT(*) AS count FROM projects WHERE id IN (?,?,?)")
    .bind(...ids)
    .first<{ count: number }>();
  if (ready?.count !== ids.length) return;
  const minimum = await database
    .prepare("SELECT MIN(sort) AS minimum FROM projects")
    .first<{ minimum: number }>();
  const start = (minimum?.minimum ?? 0) - ids.length;
  const now = new Date().toISOString();
  await database.batch([
    ...ids.map((id, index) =>
      database
        .prepare(
          "UPDATE projects SET data=json_patch(data,?),sort=?,updated=? WHERE id=? AND NOT EXISTS (SELECT 1 FROM site_settings WHERE id=?)",
        )
        .bind(
          JSON.stringify({ pinned: true }),
          start + index,
          now,
          id,
          revision,
        ),
    ),
    database
      .prepare(
        "UPDATE projects SET deleted=1,updated=? WHERE id IN (?,?) AND NOT EXISTS (SELECT 1 FROM site_settings WHERE id=?)",
      )
      .bind(
        now,
        "green-frequency",
        "test-file-f7c8c44769676facc13acb00",
        revision,
      ),
    database
      .prepare(
        "INSERT OR IGNORE INTO site_settings (id,data,status,sort,deleted,updated) VALUES (?,?,?,?,?,?)",
      )
      .bind(
        revision,
        JSON.stringify({ title: "精选作品置顶与重复项目清理", internal: true }),
        "draft",
        0,
        0,
        now,
      ),
  ]);
}
