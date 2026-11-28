const planningCovers = [
  { id: "file-cb48f5d3b9d30589d7d51c9e", cover: "annual-party", sort: -100 },
  { id: "file-7213a60ed5328d21136c9db1", cover: "campus-wedding", sort: -99 },
  { id: "file-c030532a219775fa16b32d8b", cover: "graduation-party", sort: -98 },
  { id: "file-9bfeac5751206b332f17271d", cover: "xiyu-fair", sort: -97 },
];
const videoCovers = [
  { id: "file-728c4ffaff5e757b5d4a59d2", cover: "video-01" },
  { id: "file-00b22b431f7bc1d356699fbe", cover: "video-02" },
  { id: "file-f48dde4f07558eaf514efeaf", cover: "video-03" },
  { id: "file-f84e31b21b58e7a341b0d99e", cover: "video-04" },
];

/** Apply the owner's supplied covers once; preserve subsequent CMS edits. */
export async function applyCoverPhotoRevisions(database: D1Database) {
  const revision = "content-update-20261128-owner-covers-and-hero";
  if (
    await database
      .prepare("SELECT id FROM site_settings WHERE id=?")
      .bind(revision)
      .first()
  )
    return;
  const targets = [...planningCovers, ...videoCovers];
  const records = await database.batch<{ data: string }>(
    targets.map(({ id }) =>
      database.prepare("SELECT data FROM projects WHERE id=?").bind(id),
    ),
  );
  // Wait for all original imports before marking the update as complete.
  if (records.some((record) => !record.results.length)) return;
  const now = new Date().toISOString();
  const updates = targets.map((target, index) => {
    const cover = `/assets/project-covers/${target.cover}.webp`;
    const data = JSON.parse(records[index].results[0].data as string);
    const patch: Record<string, unknown> = { cover, coverFit: "contain" };
    if (index >= planningCovers.length) {
      patch.blocks = (data.blocks || []).map(
        (block: Record<string, unknown>) =>
          block.type === "video" ? { ...block, poster: cover } : block,
      );
    }
    return "sort" in target
      ? database
          .prepare(
            "UPDATE projects SET data=json_patch(data,?),sort=?,updated=? WHERE id=? AND NOT EXISTS (SELECT 1 FROM site_settings WHERE id=?)",
          )
          .bind(JSON.stringify(patch), target.sort, now, target.id, revision)
      : database
          .prepare(
            "UPDATE projects SET data=json_patch(data,?),updated=? WHERE id=? AND NOT EXISTS (SELECT 1 FROM site_settings WHERE id=?)",
          )
          .bind(JSON.stringify(patch), now, target.id, revision);
  });
  await database.batch([
    ...updates,
    database
      .prepare(
        "UPDATE profiles SET data=json_patch(data,?),updated=? WHERE id='main' AND NOT EXISTS (SELECT 1 FROM site_settings WHERE id=?)",
      )
      .bind(
        JSON.stringify({ heroPhoto: "/assets/luo-xiaotong-color-photo.webp" }),
        now,
        revision,
      ),
    database
      .prepare(
        "INSERT OR IGNORE INTO site_settings (id,data,status,sort,deleted,updated) VALUES (?,?,?,?,?,?)",
      )
      .bind(
        revision,
        JSON.stringify({
          title: "方案封面排序、原视频首帧与首页彩照",
          internal: true,
        }),
        "draft",
        0,
        0,
        now,
      ),
  ]);
}
