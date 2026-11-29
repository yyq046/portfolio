import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../app/chatgpt-auth";
import {
  tables,
  emptyContent,
  type Content,
  type Table,
  type Item,
} from "./model";
import { seed } from "./seed";
import { applyContentUpdates } from "./content-updates";
import { applyProjectPriority } from "./project-priority";
import { applyProjectRevisions } from "./project-revisions";
import { applyProfilePhoto } from "./profile-photo-update";
import { applyCoverPhotoRevisions } from "./cover-photo-revisions";
import { applySocialPresentationUpdate } from "./social-presentation-update";
import { applySelectedWorkRemovals } from "./selected-work-removals";
import { pocketBayAdmin } from "./pocketbay-auth.mjs";
export const db = () => {
  if (!env.DB) throw new Error("数据库未绑定");
  return env.DB;
};
export async function isAdmin() {
  const user = await getChatGPTUser();
  if (env.AUTH_PROVIDER === "pocketbay") return pocketBayAdmin(user, env);
  const emails = ((env as any).ADMIN_EMAILS || "")
    .split(",")
    .map((x: string) => x.trim().toLowerCase())
    .filter(Boolean);
  return !!user && emails.includes(user.email.toLowerCase());
}
export async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("FORBIDDEN");
}
export async function seedContent() {
  const existing = await db()
    .prepare("SELECT id FROM site_settings WHERE id=?")
    .bind("initialized")
    .first();
  if (existing) return;
  const stmts = [];
  for (const [table, items] of Object.entries(seed)) {
    for (const [i, it] of items!.entries())
      stmts.push(
        db()
          .prepare(
            `INSERT OR IGNORE INTO ${table} (id,data,status,sort,deleted,updated) VALUES (?,?,?,?,?,?)`,
          )
          .bind(
            it.id,
            JSON.stringify(it),
            "published",
            it.sort ?? i,
            0,
            new Date().toISOString(),
          ),
      );
  }
  stmts.push(
    db()
      .prepare(
        "INSERT OR IGNORE INTO site_settings (id,data,status,sort,deleted,updated) VALUES (?,?,?,?,?,?)",
      )
      .bind("initialized", "{}", "draft", 0, 0, new Date().toISOString()),
  );
  await db().batch(stmts);
}
export async function getContent(admin = false): Promise<Content> {
  await seedContent();
  await applyContentUpdates(db());
  await applyProjectPriority(db());
  await applyProjectRevisions(db());
  await applyProfilePhoto(db());
  await applyCoverPhotoRevisions(db());
  await applySocialPresentationUpdate(db());
  await applySelectedWorkRemovals(db());
  const c = emptyContent();
  const results = await db().batch(
    tables.map((t) =>
      db().prepare(
        `SELECT * FROM ${t}${admin ? "" : " WHERE status='published' AND deleted=0"} ORDER BY sort ASC, updated DESC`,
      ),
    ),
  );
  for (let i = 0; i < tables.length; i++)
    c[tables[i]] = results[i].results.map((r: any) => ({
      ...JSON.parse(r.data),
      id: r.id,
      status: r.status,
      sort: r.sort,
      deleted: r.deleted,
      updated: r.updated,
    }));
  if (!admin) {
    const show =
      c.site_settings.find((x) => x.id === "main")?.showSamples !== false;
    if (!show) c.projects = c.projects.filter((x) => !x.sample);
    c.media_assets = [];
    c.site_settings = c.site_settings.filter((x) => x.id === "main");
  }
  return c;
}
export const validTable = (t: unknown): t is Table =>
  typeof t === "string" && (tables as readonly string[]).includes(t);
export function validateItem(v: any): asserts v is Item {
  if (
    !v ||
    typeof v !== "object" ||
    typeof v.id !== "string" ||
    !/^[a-zA-Z0-9_-]{1,100}$/.test(v.id)
  )
    throw new Error("无效的记录编号");
  if (!["draft", "published"].includes(v.status))
    throw new Error("无效的发布状态");
  if (!Number.isFinite(v.sort) || !Number.isInteger(v.sort))
    throw new Error("展示顺序必须是整数");
  if (JSON.stringify(v).length > 500000) throw new Error("内容过长");
  if (v.blocks && (!Array.isArray(v.blocks) || v.blocks.length > 150))
    throw new Error("内容模块格式有误");
  const strings = [
    "title",
    "name",
    "summary",
    "category",
    "cover",
    "date",
    "role",
    "result",
    "background",
    "concept",
    "tags",
    "tools",
    "url",
    "intro",
    "photo",
    "heroPhoto",
    "headline",
    "subtitle",
    "major",
    "position",
    "philosophy",
    "career",
    "education",
    "interests",
    "strengths",
    "email",
    "wechat",
    "phone",
    "qr",
    "resume",
    "platform",
    "kind",
    "avatar",
    "direction",
    "metricsDate",
    "goals",
    "process",
    "reflection",
    "video",
  ];
  for (const key of strings)
    if (v[key] !== undefined && typeof v[key] !== "string")
      throw new Error("文本字段格式有误：" + key);
  for (const key of ["featured", "pinned", "sample", "lab", "showSamples"])
    if (v[key] !== undefined && typeof v[key] !== "boolean")
      throw new Error("开关字段格式有误");
  for (const key of [
    "followers",
    "likes",
    "favorites",
    "views",
    "maxViews",
    "maxLikes",
    "hits",
    "postCount",
    "comments",
  ])
    if (
      v[key] !== undefined &&
      v[key] !== "" &&
      (!Number.isFinite(v[key]) || v[key] < 0)
    )
      throw new Error("数据必须是非负数字");
  const blockIds = new Set();
  for (const b of v.blocks || []) {
    if (
      !b ||
      typeof b.id !== "string" ||
      blockIds.has(b.id) ||
      ![
        "heading",
        "text",
        "richtext",
        "image",
        "gallery",
        "video",
        "pdf",
        "data",
        "quote",
        "link",
        "attachment",
        "divider",
      ].includes(b.type)
    )
      throw new Error("内容模块格式有误");
    blockIds.add(b.id);
    for (const k of ["text", "url", "caption", "layout", "poster"])
      if (b[k] !== undefined && typeof b[k] !== "string")
        throw new Error("内容模块字段格式有误");
    if (
      b.urls !== undefined &&
      (!Array.isArray(b.urls) ||
        b.urls.length > 100 ||
        b.urls.some((u: unknown) => typeof u !== "string"))
    )
      throw new Error("画廊图片格式有误");
  }
}
export function upsert(table: Table, it: Item) {
  return db()
    .prepare(
      `INSERT INTO ${table} (id,data,status,sort,deleted,updated) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,status=excluded.status,sort=excluded.sort,deleted=excluded.deleted,updated=excluded.updated`,
    )
    .bind(
      it.id,
      JSON.stringify(it),
      it.status,
      it.sort,
      it.deleted ? 1 : 0,
      new Date().toISOString(),
    );
}
export function checkOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin)
    throw new Error("FORBIDDEN");
}
export function errorResponse(e: unknown) {
  const msg = e instanceof Error ? e.message : "操作失败";
  return Response.json(
    { error: msg === "FORBIDDEN" ? "无管理权限，请使用管理员账号登录" : msg },
    { status: msg === "FORBIDDEN" ? 403 : 400 },
  );
}
