"use client";
import { useState, useEffect, useRef } from "react";
import {
  type Content,
  type Item,
  type Table,
  type Block,
  safeUrl,
} from "../../lib/model";
import { Blocks } from "../components";
const tabs: [Table | string, string][] = [
  ["overview", "管理概览"],
  ["projects", "作品管理"],
  ["social_posts", "自媒体内容"],
  ["social_accounts", "自媒体账号"],
  ["profiles", "个人信息"],
  ["skills", "专业技能"],
  ["experiences", "实践经历"],
  ["categories", "作品分类"],
  ["tags", "作品标签"],
  ["media_assets", "素材资源"],
  ["site_settings", "网站与备份"],
];
const fields: Record<string, [string, string, string?][]> = {
  projects: [
    ["title", "作品名称"],
    ["category", "作品分类", "category"],
    ["cover", "作品封面", "file"],
    ["summary", "项目简介", "textarea"],
    ["date", "创作日期", "date"],
    ["role", "个人角色"],
    ["background", "项目背景", "textarea"],
    ["goals", "项目目标", "textarea"],
    ["concept", "创意构思 / 设计理念", "textarea"],
    ["process", "策划与执行过程", "textarea"],
    ["result", "项目成果", "textarea"],
    ["reflection", "复盘与总结", "textarea"],
    ["tools", "使用工具"],
    ["tags", "作品标签（逗号分隔）"],
    ["url", "外部作品链接", "url"],
  ],
  social_posts: [
    ["title", "内容标题"],
    ["platform", "发布平台", "platform"],
    ["kind", "内容类型", "kind"],
    ["cover", "封面图片", "file"],
    ["summary", "内容简介", "textarea"],
    ["date", "发布日期", "date"],
    ["url", "原文链接", "url"],
    ["video", "视频文件 / 直链", "file"],
    ["views", "浏览量", "number"],
    ["likes", "点赞量", "number"],
    ["favorites", "收藏量", "number"],
    ["comments", "评论量", "number"],
    ["tags", "内容标签"],
  ],
  social_accounts: [
    ["title", "账号昵称"],
    ["platform", "所属平台", "platform"],
    ["avatar", "账号头像", "file"],
    ["summary", "账号简介", "textarea"],
    ["direction", "内容创作方向"],
    ["url", "账号主页链接", "url"],
    ["followers", "粉丝数量", "number"],
    ["likes", "累计获赞", "number"],
    ["favorites", "累计收藏", "number"],
    ["views", "累计浏览", "number"],
    ["maxViews", "单篇最高浏览", "number"],
    ["maxLikes", "单篇最高点赞", "number"],
    ["hits", "热门内容数量", "number"],
    ["postCount", "发布作品数量", "number"],
    ["metricsDate", "数据更新日期", "date"],
  ],
  profiles: [
    ["name", "个人姓名"],
    ["photo", "工牌个人照片", "file"],
    ["heroPhoto", "首页彩色照片", "file"],
    ["headline", "首页主标题"],
    ["subtitle", "首页副标题"],
    ["major", "专业背景"],
    ["intro", "个人介绍", "textarea"],
    ["position", "个人定位", "textarea"],
    ["philosophy", "个人理念"],
    ["career", "职业方向"],
    ["education", "教育背景", "textarea"],
    ["interests", "个人兴趣"],
    ["strengths", "个人优势", "textarea"],
    ["phone", "联系电话", "tel"],
    ["email", "联系邮箱", "email"],
    ["wechat", "微信联系方式"],
    ["qr", "联系二维码", "file"],
    ["resume", "个人简历 PDF", "file"],
  ],
  skills: [
    ["title", "技能名称"],
    ["summary", "能力介绍", "textarea"],
    ["category", "代表作品分类", "category"],
  ],
  experiences: [
    ["title", "经历名称"],
    ["kind", "经历类型", "experience"],
    ["date", "时间范围"],
    ["summary", "经历介绍", "textarea"],
    ["role", "承担职责", "textarea"],
    ["result", "成果 / 荣誉（仅填写真实信息）", "textarea"],
  ],
  categories: [["title", "分类名称"]],
  tags: [["title", "标签名称"]],
  site_settings: [["title", "网站设置名称"]],
};
const blockTypes = [
  ["heading", "标题"],
  ["text", "正文"],
  ["richtext", "富文本"],
  ["image", "单张图片"],
  ["gallery", "多图画廊"],
  ["video", "视频"],
  ["pdf", "PDF"],
  ["data", "数据展示"],
  ["quote", "引用"],
  ["link", "外部链接"],
  ["attachment", "附件"],
  ["divider", "分隔线"],
];
function fresh(): Item {
  return {
    id: crypto.randomUUID(),
    title: "",
    status: "draft",
    sort: 0,
    deleted: 0,
    updated: new Date().toISOString(),
    blocks: [],
  };
}
async function json(url: string, options?: RequestInit) {
  const headers = new Headers(options?.headers);
  headers.set("Accept", "application/json");
  const r = await fetch(url, { ...options, headers });
  if (!r.headers.get("Content-Type")?.includes("application/json")) {
    throw new Error(`服务器返回了非 JSON 响应（HTTP ${r.status}），请刷新登录后重试。`);
  }
  const data: any = await r.json();
  if (!r.ok) throw new Error(data.error || "请求失败");
  return data;
}
export default function Admin({
  initial,
  user,
}: {
  initial: Content;
  user: string;
}) {
  const [data, setData] = useState(initial);
  const [tab, setTab] = useState("overview");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [trash, setTrash] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [edit, setEdit] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [blockType, setBlockType] = useState("text");
  const [preview, setPreview] = useState(false);
  const [assetKind, setAssetKind] = useState("all");
  const dragging = useRef("");
  const blockDrag = useRef("");
  const galleryDrag = useRef(-1);
  const editorRef = useRef<HTMLDivElement>(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    addEventListener("beforeunload", h);
    return () => removeEventListener("beforeunload", h);
  }, [dirty]);
  const isEditing = edit !== null;
  useEffect(() => {
    if (!isEditing) return;
    const old = document.activeElement as HTMLElement;
    const of = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    editorRef.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (!dirty || confirm("放弃尚未保存的修改？"))) {
        setEdit(null);
        setDirty(false);
      }
      if (e.key === "Tab") {
        const els = editorRef.current?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input,select,textarea,a[href]",
        );
        if (els?.length) {
          if (e.shiftKey && document.activeElement === els[0]) {
            e.preventDefault();
            els[els.length - 1].focus();
          } else if (
            !e.shiftKey &&
            document.activeElement === els[els.length - 1]
          ) {
            e.preventDefault();
            els[0].focus();
          }
        }
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = of;
      old?.focus();
      window.removeEventListener("keydown", key);
    };
  }, [isEditing, dirty]);
  const refresh = async () => setData(await json("/api/cms"));
  const send = (v: any) =>
    json("/api/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(v),
    });
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await fn();
      await refresh();
      setNotice("操作成功，内容已保存到数据库。");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "操作失败");
    } finally {
      setBusy(false);
    }
  }
  function go(t: string) {
    setTab(t);
    setSelected([]);
    setQ("");
    setTrash(false);
    setStatus("all");
    setCategory("all");
  }
  function open(it: Item) {
    setEdit(structuredClone(it));
    setPreview(false);
    setDirty(false);
  }
  function change(key: string, value: any) {
    setEdit((v) => (v ? { ...v, [key]: value } : v));
    setDirty(true);
  }
  function setBlock(id: string, patch: Partial<Block>) {
    if (edit)
      change(
        "blocks",
        (edit.blocks || []).map((b) => (b.id === id ? { ...b, ...patch } : b)),
      );
  }
  async function upload(file: File) {
    if (file.size > 200 * 1024 * 1024) throw new Error("文件不能超过200MB");
    const sha256 = Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
      ),
    )
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("");
    const post = (action: string, body: unknown) =>
      json("/api/import?action=" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    const started = await post("start", {
      title: file.name,
      mime: file.type,
      size: file.size,
      sha256,
    });
    if (started.existing) return started.existing;
    const parts = [];
    try {
      for (
        let offset = 0, n = 1;
        offset < file.size;
        offset += 8 * 1024 * 1024, n++
      ) {
        const part = file.slice(offset, offset + 8 * 1024 * 1024);
        const bytes = await part.arrayBuffer();
        const hash = Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        )
          .map((x) => x.toString(16).padStart(2, "0"))
          .join("");
        parts.push(
          await json("/api/import?action=part", {
            method: "POST",
            headers: {
              "Content-Type": "application/octet-stream",
              "X-Upload-Session": started.session,
              "X-Part-Number": String(n),
              "X-Part-SHA256": hash,
            },
            body: bytes,
          }),
        );
        setNotice(
          "正在上传：" +
            file.name +
            " · " +
            Math.round(
              (Math.min(offset + part.size, file.size) / file.size) * 100,
            ) +
            "%",
        );
      }
      return await post("complete", { session: started.session, parts });
    } catch (error) {
      await post("abort", { session: started.session }).catch(() => {});
      throw error;
    }
  }

  async function uploadField(file: File, key: string) {
    setBusy(true);
    try {
      const asset = await upload(file);
      change(key, asset.url);
      await refresh();
      setNotice("文件已上传。请保存当前内容以应用修改。");
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function save(publish?: string) {
    if (!edit) return;
    if (tab !== "profiles" && !edit.title?.trim()) {
      setNotice("请填写名称");
      return;
    }
    await run(async () => {
      await send({
        action: "save",
        table: tab,
        item: { ...edit, status: publish || edit.status },
      });
      setEdit(null);
      setDirty(false);
    });
  }
  function close() {
    if (!dirty || confirm("放弃尚未保存的修改？")) {
      setEdit(null);
      setDirty(false);
    }
  }
  const rows = (data[tab as Table] || [])
    .filter(
      (x) =>
        x.id !== "initialized" &&
        !!x.deleted === trash &&
        (status === "all" || x.status === status) &&
        (category === "all" || x.category === category) &&
        JSON.stringify(x).toLowerCase().includes(q.toLowerCase()) &&
        (tab !== "media_assets" ||
          assetKind === "all" ||
          x.mime?.startsWith(assetKind)),
    )
    .sort((a, b) => a.sort - b.sort);
  async function action(a: string, ids: string[]) {
    if (
      a === "trash" &&
      !confirm(`将 ${ids.length} 条内容移入回收站？之后可以恢复。`)
    )
      return;
    await run(async () => {
      await send({ action: a, table: tab, ids });
      setSelected([]);
    });
  }
  async function reorder(from: string, to: string) {
    const all = (data[tab as Table] || [])
      .filter((x) => !x.deleted)
      .sort((a, b) => a.sort - b.sort);
    const at = all.findIndex((x) => x.id === from),
      target = all.findIndex((x) => x.id === to);
    if (at < 0 || target < 0 || at === target) return;
    all.splice(target, 0, all.splice(at, 1)[0]);
    await run(async () => {
      await send({ action: "reorder", table: tab, ids: all.map((x) => x.id) });
    });
  }
  function downloadBackup() {
    const blob = new Blob(
      [
        JSON.stringify(
          { version: 1, exportedAt: new Date().toISOString(), data },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download =
      "罗晓彤-作品集备份-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const field = (key: string, label: string, type = "text") => (
    <label className={type === "textarea" ? "field wide" : "field"} key={key}>
      <span>{label}</span>
      {["category", "platform", "kind", "experience"].includes(type) ? (
        <select
          value={edit?.[key] || ""}
          onChange={(e) => change(key, e.target.value)}
        >
          <option value="">请选择</option>
          {(type === "category"
            ? data.categories.filter((x) => !x.deleted).map((x) => x.title)
            : type === "platform"
              ? ["小红书", "抖音", "哔哩哔哩", "微博", "其他"]
              : type === "kind"
                ? [
                    "图文笔记",
                    "短视频",
                    "摄影作品",
                    "热门内容",
                    "创意内容",
                    "个人观点",
                  ]
                : [
                    "教育经历",
                    "实习经历",
                    "专业竞赛",
                    "活动策划",
                    "校园实践",
                    "社会实践",
                    "获奖荣誉",
                  ]
          ).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea
          rows={4}
          value={edit?.[key] || ""}
          onChange={(e) => change(key, e.target.value)}
        />
      ) : type === "file" ? (
        <div className="file-field">
          <input
            placeholder="文件链接，或点击上传"
            value={edit?.[key] || ""}
            onChange={(e) => change(key, e.target.value)}
          />
          <label className="upload-button">
            上传
            <input
              type="file"
              disabled={busy}
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,application/pdf,.docx,.pptx"
              onChange={(e) => {
                if (e.target.files?.[0])
                  void uploadField(e.target.files[0], key);
                e.target.value = "";
              }}
            />
          </label>
          {edit?.[key] && (
            <a href={safeUrl(edit[key])} target="_blank" rel="noreferrer">
              预览
            </a>
          )}
        </div>
      ) : (
        <input
          type={type}
          min={type === "number" ? 0 : undefined}
          value={edit?.[key] ?? ""}
          onChange={(e) =>
            change(
              key,
              type === "number" && e.target.value !== ""
                ? Number(e.target.value)
                : e.target.value,
            )
          }
        />
      )}
    </label>
  );
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <a className="wordmark" href="/">
          LXT® <small>内容工作室</small>
        </a>
        <div className="admin-user">
          创意档案管理<span>{user}</span>
        </div>
        <nav>
          {tabs.map(([id, label]) => (
            <button
              key={id}
              className={tab === id ? "active" : ""}
              onClick={() => go(id)}
            >
              {label}
            </button>
          ))}
        </nav>
        <a href="/" target="_blank" rel="noreferrer">
          查看网站
        </a>
        <a href="/signout-with-chatgpt?return_to=%2Fadmin" target="_top">
          退出登录
        </a>
      </aside>
      <main className="admin-main">
        <header className="admin-header">
          <div>
            <p>PERSONAL ARCHIVE / STUDIO</p>
            <h1>{tabs.find((x) => x[0] === tab)?.[1]}</h1>
          </div>
          {!["overview", "site_settings", "media_assets", "profiles"].includes(
            tab,
          ) && (
            <button className="admin-primary" onClick={() => open(fresh())}>
              ＋ 添加{tab === "projects" ? "新作品" : "内容"}
            </button>
          )}
        </header>
        {notice && (
          <div className="admin-notice" role="status">
            {notice}
            <button onClick={() => setNotice("")} aria-label="关闭提示">
              ×
            </button>
          </div>
        )}
        {tab === "overview" ? (
          <>
            <div className="admin-stats">
              {[
                ["作品总数", data.projects.filter((x) => !x.deleted).length],
                [
                  "已发布",
                  data.projects.filter(
                    (x) => !x.deleted && x.status === "published",
                  ).length,
                ],
                [
                  "草稿",
                  data.projects.filter(
                    (x) => !x.deleted && x.status === "draft",
                  ).length,
                ],
                [
                  "精选",
                  data.projects.filter((x) => !x.deleted && x.featured).length,
                ],
                [
                  "自媒体内容",
                  data.social_posts.filter((x) => !x.deleted).length,
                ],
              ].map(([label, n]) => (
                <div key={label}>
                  <span>{label}</span>
                  <strong>{n}</strong>
                </div>
              ))}
            </div>
            <div className="admin-welcome">
              <h2>让下一份创意，被看见。</h2>
              <p>
                在这里更新作品、整理素材、记录运营成果。发布后，前台会自动读取最新内容。
              </p>
              <div>
                <button
                  className="admin-primary"
                  onClick={() => {
                    go("projects");
                    open(fresh());
                  }}
                >
                  添加新作品
                </button>
                <button
                  onClick={() => {
                    go("social_posts");
                    open(fresh());
                  }}
                >
                  添加自媒体内容
                </button>
                <button
                  onClick={() => {
                    go("profiles");
                    open(data.profiles.find((x) => x.id === "main")!);
                  }}
                >
                  编辑个人信息 / 简历
                </button>
                <button onClick={() => go("social_accounts")}>
                  更新账号数据
                </button>
              </div>
            </div>
            <h2 className="admin-subhead">最近编辑</h2>
            <div className="admin-table">
              {[...data.projects]
                .filter((x) => !x.deleted)
                .sort((a, b) => b.updated.localeCompare(a.updated))
                .slice(0, 6)
                .map((x) => (
                  <div className="admin-table-row" key={x.id}>
                    <strong>{x.title}</strong>
                    <span>{x.status === "published" ? "已发布" : "草稿"}</span>
                    <small>
                      {x.updated
                        ? new Date(x.updated).toLocaleString("zh-CN")
                        : ""}
                    </small>
                    <button
                      onClick={() => {
                        go("projects");
                        open(x);
                      }}
                    >
                      编辑
                    </button>
                  </div>
                ))}
            </div>
          </>
        ) : tab === "site_settings" ? (
          <div className="settings-panel">
            <h2>内容展示</h2>
            <label className="check">
              <input
                type="checkbox"
                checked={
                  data.site_settings.find((x) => x.id === "main")
                    ?.showSamples !== false
                }
                disabled={busy}
                onChange={(e) => {
                  const checked = e.target.checked;
                  void run(async () => {
                    await send({
                      action: "save",
                      table: "site_settings",
                      item: {
                        ...data.site_settings.find((x) => x.id === "main"),
                        showSamples: checked,
                      },
                    });
                  });
                }}
              />
              前台展示示例作品与实验室占位图
            </label>
            <p>
              关闭后，示例作品将从作品列表和直接访问的详情页面隐藏。你也可以逐个移入回收站。
            </p>
            <h2>备份与恢复</h2>
            <p>
              JSON
              备份包含所有内容与素材索引。媒体文件保存在独立文件存储中；跨站迁移时请同时保存文件。恢复会覆盖内容，不会删除或替换素材存储。
            </p>
            <button className="admin-primary" onClick={downloadBackup}>
              导出 JSON 备份
            </button>
            <label className="upload-button">
              导入并恢复
              <input
                type="file"
                accept="application/json,.json"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    if (file.size > 10 * 1024 * 1024)
                      throw new Error("备份不能超过10MB");
                    const backup = JSON.parse(await file.text());
                    if (backup.version !== 1 || !backup.data)
                      throw new Error("备份格式无效");
                    if (
                      !confirm(
                        "恢复将覆盖当前内容，是否继续？建议先导出一份备份。",
                      )
                    )
                      return;
                    await run(async () => {
                      await send({
                        action: "restore-backup",
                        backup,
                        confirm: true,
                      });
                    });
                  } catch (err) {
                    setNotice((err as Error).message);
                  }
                }}
              />
            </label>
          </div>
        ) : (
          <>
            <div className="admin-toolbar">
              <input
                aria-label="关键词搜索"
                placeholder="搜索名称、标签或内容…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              {tab !== "media_assets" && (
                <select
                  aria-label="发布状态"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="all">全部状态</option>
                  <option value="published">已发布</option>
                  <option value="draft">草稿 / 不公开</option>
                </select>
              )}
              {tab === "projects" && (
                <select
                  aria-label="作品分类"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="all">全部分类</option>
                  {data.categories
                    .filter((x) => !x.deleted)
                    .map((x) => (
                      <option key={x.id}>{x.title}</option>
                    ))}
                </select>
              )}
              {tab === "media_assets" ? (
                <>
                  <select
                    aria-label="素材类型"
                    value={assetKind}
                    onChange={(e) => setAssetKind(e.target.value)}
                  >
                    <option value="all">全部素材</option>
                    <option value="image/">图片</option>
                    <option value="video/">视频</option>
                    <option value="application/pdf">PDF</option>
                  </select>
                  <label className="upload-button">
                    批量上传
                    <input
                      type="file"
                      multiple
                      disabled={busy}
                      accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,application/pdf,.docx,.pptx"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []);
                        e.target.value = "";
                        await run(async () => {
                          for (const f of files) await upload(f);
                        });
                      }}
                    />
                  </label>
                </>
              ) : (
                <button
                  className={trash ? "active" : ""}
                  onClick={() => {
                    setTrash(!trash);
                    setSelected([]);
                  }}
                >
                  {trash ? "返回内容列表" : "回收站"}
                </button>
              )}
            </div>
            {selected.length > 0 && (
              <div className="bulk-actions">
                <span>已选 {selected.length} 项</span>
                {trash ? (
                  <button
                    onClick={() => action("restore", selected)}
                    disabled={busy}
                  >
                    恢复所选
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => action("publish", selected)}
                      disabled={busy}
                    >
                      发布所选
                    </button>
                    <button
                      onClick={() => action("unpublish", selected)}
                      disabled={busy}
                    >
                      取消发布
                    </button>
                    <button
                      onClick={() => action("trash", selected)}
                      disabled={busy}
                    >
                      移入回收站
                    </button>
                  </>
                )}
              </div>
            )}
            {tab === "media_assets" ? (
              <>
                <p className="admin-help">
                  支持 JPG / PNG / WebP / GIF / MP4 / WebM / PDF / DOCX /
                  PPTX，单文件不超过
                  200MB。上传后通过内容编辑器引用，未引用的素材不会公开。
                </p>
                <div className="media-grid">
                  {rows.map((x) => (
                    <article key={x.id}>
                      {x.mime?.startsWith("image/") ? (
                        <img src={x.url} alt={x.title} />
                      ) : (
                        <div className="media-type">
                          {x.mime?.includes("pdf") ? "PDF" : "VIDEO"}
                        </div>
                      )}
                      <h3>{x.title}</h3>
                      <small>{(x.size / 1024 / 1024).toFixed(2)} MB</small>
                      <div>
                        <a href={x.url} target="_blank" rel="noreferrer">
                          预览
                        </a>
                        <button
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(
                                location.origin + x.url,
                              );
                              setNotice("素材链接已复制");
                            } catch {
                              setNotice("复制失败，请手动复制预览页面地址");
                            }
                          }}
                        >
                          复制链接
                        </button>
                        <button
                          onClick={() => {
                            const title = prompt("素材新名称", x.title);
                            if (title)
                              void run(async () => {
                                await json("/api/media/" + x.id, {
                                  method: "POST",
                                  headers: {
                                    "Content-Type": "application/json",
                                  },
                                  body: JSON.stringify({
                                    action: "rename",
                                    title,
                                  }),
                                });
                              });
                          }}
                        >
                          重命名
                        </button>
                        <button
                          onClick={() => {
                            if (
                              confirm(
                                "永久删除此素材？被内容引用的素材将禁止删除。",
                              )
                            )
                              void run(async () => {
                                await json("/api/media/" + x.id, {
                                  method: "POST",
                                  headers: {
                                    "Content-Type": "application/json",
                                  },
                                  body: JSON.stringify({ action: "delete" }),
                                });
                              });
                          }}
                        >
                          删除
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <div className="admin-table">
                {rows.length > 0 && (
                  <label className="select-all">
                    <input
                      type="checkbox"
                      checked={rows.every((x) => selected.includes(x.id))}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked ? rows.map((x) => x.id) : [],
                        )
                      }
                    />
                    全选当前列表{" "}
                    <span>拖动行可排序，也可使用上移 / 下移。</span>
                  </label>
                )}
                {rows.map((x, i) => (
                  <div
                    className="admin-table-row"
                    draggable={!trash && !busy}
                    key={x.id}
                    onDragStart={() => (dragging.current = x.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      void reorder(dragging.current, x.id);
                    }}
                  >
                    <input
                      type="checkbox"
                      aria-label={"选择" + (x.title || x.name)}
                      checked={selected.includes(x.id)}
                      onChange={(e) =>
                        setSelected((v) =>
                          e.target.checked
                            ? [...v, x.id]
                            : v.filter((id) => id !== x.id),
                        )
                      }
                    />
                    {x.cover && <img src={safeUrl(x.cover)} alt="" />}
                    <div className="row-title">
                      <strong>{x.title || x.name}</strong>
                      <small>
                        {x.category || x.platform || x.kind || ""}
                        {x.sample ? " · 示例" : ""}
                        {x.featured ? " · 精选" : ""}
                        {x.pinned ? " · 置顶" : ""}
                      </small>
                    </div>
                    <span className={"status " + x.status}>
                      {x.status === "published" ? "已发布" : "草稿"}
                    </span>
                    <div className="row-actions">
                      {trash ? (
                        <button
                          disabled={busy}
                          onClick={() => action("restore", [x.id])}
                        >
                          恢复
                        </button>
                      ) : (
                        <>
                          <button onClick={() => open(x)}>编辑</button>
                          {tab === "projects" && (
                            <a
                              href={"/works/" + x.id + "?preview=1"}
                              target="_blank"
                              rel="noreferrer"
                            >
                              预览
                            </a>
                          )}
                          <button
                            disabled={busy}
                            onClick={() =>
                              void run(async () => {
                                await send({
                                  action: "save",
                                  table: tab,
                                  item: {
                                    ...x,
                                    id: crypto.randomUUID(),
                                    title: (x.title || x.name) + "（副本）",
                                    status: "draft",
                                    pinned: false,
                                  },
                                });
                              })
                            }
                          >
                            复制
                          </button>
                          <button
                            disabled={busy}
                            onClick={() =>
                              action(
                                x.status === "published"
                                  ? "unpublish"
                                  : "publish",
                                [x.id],
                              )
                            }
                          >
                            {x.status === "published" ? "下架" : "发布"}
                          </button>
                          <button
                            aria-label={"上移" + x.title}
                            disabled={busy || i === 0}
                            onClick={() => reorder(x.id, rows[i - 1].id)}
                          >
                            上移
                          </button>
                          <button
                            aria-label={"下移" + x.title}
                            disabled={busy || i === rows.length - 1}
                            onClick={() => reorder(x.id, rows[i + 1].id)}
                          >
                            下移
                          </button>
                          {tab !== "profiles" && (
                            <button
                              disabled={busy}
                              onClick={() => action("trash", [x.id])}
                            >
                              删除
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
                {!rows.length && (
                  <div className="admin-empty">
                    {trash
                      ? "回收站是空的。"
                      : "暂无内容。点击右上角添加，开始记录。"}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>
      {edit && (
        <div className="editor-overlay">
          <div
            className="editor-panel"
            ref={editorRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="内容编辑器"
          >
            <div className="editor-header">
              <div>
                <small>{tabs.find((x) => x[0] === tab)?.[1]}</small>
                <h2>{edit.title || edit.name || "添加新内容"}</h2>
              </div>
              <div>
                <button onClick={() => setPreview(!preview)}>
                  {preview ? "返回编辑" : "实时预览"}
                </button>
                <button onClick={close} aria-label="关闭编辑器">
                  关闭 ×
                </button>
              </div>
            </div>
            {notice && (
              <div className="admin-notice" role="status">
                {notice}
              </div>
            )}
            <div className="editor-body">
              {preview ? (
                <div className="editor-preview">
                  <small>{edit.category || edit.platform}</small>
                  <h1>{edit.title || edit.name}</h1>
                  {(edit.cover || edit.photo) && (
                    <img
                      src={safeUrl(edit.cover || edit.photo)}
                      alt="内容预览"
                    />
                  )}
                  <p>{edit.summary || edit.intro}</p>
                  {[
                    "background",
                    "goals",
                    "concept",
                    "process",
                    "role",
                    "result",
                    "reflection",
                  ].map((k) => (edit[k] ? <p key={k}>{edit[k]}</p> : null))}
                  <Blocks blocks={edit.blocks} />
                </div>
              ) : (
                <>
                  <div className="editor-fields">
                    {(fields[tab] || []).map((f) => field(...f))}
                    {field("sort", "展示顺序", "number")}
                    <label className="field">
                      <span>发布状态</span>
                      <select
                        value={edit.status}
                        onChange={(e) => change("status", e.target.value)}
                      >
                        <option value="draft">草稿 / 不公开</option>
                        <option value="published">已发布 / 公开</option>
                      </select>
                    </label>
                  </div>
                  {["projects", "social_posts"].includes(tab) && (
                    <>
                      <div className="checks">
                        {[
                          ["featured", "设为精选"],
                          ["pinned", "置顶"],
                          ...(tab === "projects"
                            ? [
                                ["sample", "标记为示例作品"],
                                ["lab", "展示在创意实验室"],
                              ]
                            : []),
                        ].map(([k, l]) => (
                          <label className="check" key={k}>
                            <input
                              type="checkbox"
                              checked={!!edit[k]}
                              onChange={(e) => change(k, e.target.checked)}
                            />
                            {l}
                          </label>
                        ))}
                      </div>
                      <div className="block-editor">
                        <h3>内容模块</h3>
                        <p className="admin-help">
                          拖动模块调整顺序。富文本可通过格式按钮添加强调，预览会安全渲染。图文、视频、PDF
                          可自由组合。
                        </p>
                        {(edit.blocks || []).map((b, i) => (
                          <div
                            className="block-edit"
                            key={b.id}
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation();
                              blockDrag.current = b.id;
                            }}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              const bs = [...(edit.blocks || [])],
                                from = bs.findIndex(
                                  (x) => x.id === blockDrag.current,
                                );
                              if (from >= 0) {
                                bs.splice(i, 0, bs.splice(from, 1)[0]);
                                change("blocks", bs);
                              }
                            }}
                          >
                            <div className="block-edit-head">
                              <strong>
                                ⋮⋮ {i + 1}.{" "}
                                {blockTypes.find((x) => x[0] === b.type)?.[1]}
                              </strong>
                              <div>
                                <button
                                  disabled={i === 0}
                                  onClick={() => {
                                    const bs = [...(edit.blocks || [])];
                                    [bs[i - 1], bs[i]] = [bs[i], bs[i - 1]];
                                    change("blocks", bs);
                                  }}
                                >
                                  上移
                                </button>
                                <button
                                  disabled={
                                    i === (edit.blocks?.length || 0) - 1
                                  }
                                  onClick={() => {
                                    const bs = [...(edit.blocks || [])];
                                    [bs[i + 1], bs[i]] = [bs[i], bs[i + 1]];
                                    change("blocks", bs);
                                  }}
                                >
                                  下移
                                </button>
                                <button
                                  onClick={() =>
                                    change(
                                      "blocks",
                                      edit.blocks?.filter((x) => x.id !== b.id),
                                    )
                                  }
                                >
                                  移除
                                </button>
                              </div>
                            </div>
                            {b.type === "richtext" && (
                              <div className="rich-toolbar">
                                {[
                                  ["**", "加粗"],
                                  ["*", "斜体"],
                                ].map(([mark, label]) => (
                                  <button
                                    key={label}
                                    onClick={(e) => {
                                      const area = e.currentTarget
                                        .closest(".block-edit")
                                        ?.querySelector("textarea");
                                      if (!area) return;
                                      const start = area.selectionStart,
                                        end = area.selectionEnd,
                                        text = b.text || "";
                                      setBlock(b.id, {
                                        text:
                                          text.slice(0, start) +
                                          mark +
                                          (text.slice(start, end) ||
                                            "强调文字") +
                                          mark +
                                          text.slice(end),
                                      });
                                      area.focus();
                                    }}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>
                            )}
                            {![
                              "image",
                              "gallery",
                              "video",
                              "pdf",
                              "divider",
                            ].includes(b.type) && (
                              <textarea
                                aria-label="模块文字"
                                rows={4}
                                value={b.text || ""}
                                onChange={(e) =>
                                  setBlock(b.id, { text: e.target.value })
                                }
                              />
                            )}{" "}
                            {[
                              "image",
                              "video",
                              "pdf",
                              "link",
                              "attachment",
                            ].includes(b.type) && (
                              <div className="file-field">
                                <input
                                  aria-label="文件或外部链接"
                                  value={b.url || ""}
                                  placeholder="https://… 或上传文件"
                                  onChange={(e) =>
                                    setBlock(b.id, { url: e.target.value })
                                  }
                                />
                                {b.type !== "link" && (
                                  <label className="upload-button">
                                    上传
                                    <input
                                      type="file"
                                      disabled={busy}
                                      onChange={async (e) => {
                                        const f = e.target.files?.[0];
                                        e.target.value = "";
                                        if (!f) return;
                                        setBusy(true);
                                        try {
                                          const a = await upload(f);
                                          setBlock(b.id, { url: a.url });
                                          await refresh();
                                        } catch (err) {
                                          setNotice((err as Error).message);
                                        } finally {
                                          setBusy(false);
                                        }
                                      }}
                                    />
                                  </label>
                                )}
                              </div>
                            )}
                            {b.type === "gallery" && (
                              <>
                                <select
                                  aria-label="画廊布局"
                                  value={b.layout || "two"}
                                  onChange={(e) =>
                                    setBlock(b.id, { layout: e.target.value })
                                  }
                                >
                                  {[
                                    ["one", "单张大图"],
                                    ["two", "双图并排"],
                                    ["three", "三图排列"],
                                    ["masonry", "瀑布流"],
                                    ["carousel", "横向轮播"],
                                    ["full", "全宽图片"],
                                  ].map(([v, l]) => (
                                    <option key={v} value={v}>
                                      {l}
                                    </option>
                                  ))}
                                </select>
                                <label className="upload-button">
                                  批量添加图片
                                  <input
                                    type="file"
                                    multiple
                                    accept="image/jpeg,image/png,image/webp,image/gif"
                                    disabled={busy}
                                    onChange={async (e) => {
                                      const fs = Array.from(
                                        e.target.files || [],
                                      );
                                      e.target.value = "";
                                      setBusy(true);
                                      try {
                                        const urls = [...(b.urls || [])];
                                        for (const f of fs) {
                                          const a = await upload(f);
                                          urls.push(a.url);
                                        }
                                        setBlock(b.id, { urls });
                                        await refresh();
                                      } catch (err) {
                                        setNotice((err as Error).message);
                                      } finally {
                                        setBusy(false);
                                      }
                                    }}
                                  />
                                </label>
                                <div className="editor-gallery">
                                  {(b.urls || []).map((u, j) => (
                                    <div
                                      key={u + j}
                                      draggable
                                      onDragStart={(e) => {
                                        e.stopPropagation();
                                        galleryDrag.current = j;
                                      }}
                                      onDragOver={(e) => e.preventDefault()}
                                      onDrop={(e) => {
                                        e.stopPropagation();
                                        e.preventDefault();
                                        if (galleryDrag.current < 0) return;
                                        const urls = [...(b.urls || [])];
                                        urls.splice(
                                          j,
                                          0,
                                          urls.splice(
                                            galleryDrag.current,
                                            1,
                                          )[0],
                                        );
                                        setBlock(b.id, { urls });
                                        galleryDrag.current = -1;
                                      }}
                                    >
                                      <img
                                        src={safeUrl(u)}
                                        alt={"画廊图片" + (j + 1)}
                                      />
                                      <button
                                        onClick={() =>
                                          setBlock(b.id, {
                                            urls: b.urls?.filter(
                                              (_, idx) => idx !== j,
                                            ),
                                          })
                                        }
                                      >
                                        移除
                                      </button>
                                      <button
                                        disabled={j === 0}
                                        onClick={() => {
                                          const urls = [...(b.urls || [])];
                                          [urls[j], urls[j - 1]] = [
                                            urls[j - 1],
                                            urls[j],
                                          ];
                                          setBlock(b.id, { urls });
                                        }}
                                      >
                                        前移
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </>
                            )}
                            {[
                              "image",
                              "gallery",
                              "video",
                              "pdf",
                              "data",
                            ].includes(b.type) && (
                              <input
                                className="caption-input"
                                aria-label="说明或替代文字"
                                placeholder="说明文字 / 图片替代文字"
                                value={b.caption || ""}
                                onChange={(e) =>
                                  setBlock(b.id, { caption: e.target.value })
                                }
                              />
                            )}
                          </div>
                        ))}
                        <div className="add-block">
                          <select
                            value={blockType}
                            aria-label="选择模块类型"
                            onChange={(e) => setBlockType(e.target.value)}
                          >
                            {blockTypes.map(([v, l]) => (
                              <option key={v} value={v}>
                                {l}
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() =>
                              change("blocks", [
                                ...(edit.blocks || []),
                                {
                                  id: crypto.randomUUID(),
                                  type: blockType,
                                  text: "",
                                  url: "",
                                  urls: [],
                                },
                              ])
                            }
                          >
                            ＋ 添加模块
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
            <div className="editor-footer">
              <span>{dirty ? "有尚未保存的修改" : "内容已载入"}</span>
              <button disabled={busy} onClick={() => save("draft")}>
                保存草稿
              </button>
              <button
                className="admin-primary"
                disabled={busy}
                onClick={() => save("published")}
              >
                {busy ? "处理中…" : "保存并发布"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
