export async function applyProfilePhoto(database: D1Database) {
  const revision = "profile-photo-20261127-lanyard";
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
        "UPDATE profiles SET data=json_patch(data,?),updated=? WHERE id='main' AND NOT EXISTS (SELECT 1 FROM site_settings WHERE id=?)",
      )
      .bind(
        JSON.stringify({ photo: "/assets/luo-xiaotong-portrait.jpg" }),
        now,
        revision,
      ),
    database
      .prepare(
        "INSERT OR IGNORE INTO site_settings (id,data,status,sort,deleted,updated) VALUES (?,?,?,?,?,?)",
      )
      .bind(
        revision,
        JSON.stringify({ title: "个人照片与互动工牌", internal: true }),
        "draft",
        0,
        0,
        now,
      ),
  ]);
}
