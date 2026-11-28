"use client";
import { useState } from "react";
import { type Item, safeUrl } from "../../../lib/model";
import { Blocks, Lightbox } from "../../components";
export default function Detail({
  item: w,
  prev,
  next,
  preview,
}: {
  item: Item;
  prev?: Item;
  next?: Item;
  preview: boolean;
}) {
  const [light, setLight] = useState(false);
  const [msg, setMsg] = useState("");
  return (
    <div className="detail-page">
      <nav className="detail-nav">
        <a href="/#works">返回作品列表</a>
        <a className="wordmark" href="/">
          LXT®
        </a>
        <button
          onClick={async () => {
            try {
              const url = location.origin + "/works/" + w.id;
              await navigator.clipboard.writeText(url);
              setMsg("作品链接已复制");
            } catch {
              setMsg("复制失败，请复制浏览器地址栏链接");
            }
            setTimeout(() => setMsg(""), 3000);
          }}
        >
          分享作品链接
        </button>
      </nav>
      <main className="detail-main">
        {preview && (
          <div className="sample-notice">
            管理员预览 · {w.status === "draft" ? "草稿未公开" : "已发布"}
          </div>
        )}
        {w.sample && (
          <div className="sample-notice">
            示例作品 · 用于展示网站结构，不代表真实项目、个人经历或成果。
          </div>
        )}
        <p className="eyebrow">{w.category} / PERSONAL ARCHIVE</p>
        <h1>{w.title}</h1>
        <p className="summary">{w.summary}</p>
        {w.cover && (
          <button className="image-button" onClick={() => setLight(true)}>
            <img
              className="detail-cover"
              src={safeUrl(w.cover)}
              alt={w.title}
              style={{ objectFit: w.coverFit || "cover" }}
            />
          </button>
        )}
        <div className="detail-meta">
          {[
            ["date", "创作日期"],
            ["role", "个人角色"],
            ["tools", "使用工具"],
            ["tags", "作品标签"],
          ].map(([k, l]) =>
            w[k] ? (
              <div key={k}>
                <small>{l}</small>
                {w[k]}
              </div>
            ) : null,
          )}
        </div>
        {[
          ["background", "项目背景"],
          ["goals", "项目目标"],
          ["concept", "创意构思"],
          ["process", "策划与执行"],
          ["result", "项目成果"],
          ["reflection", "项目复盘"],
        ].map(([k, l]) =>
          w[k] ? (
            <div className="detail-info" key={k}>
              <h2>{l}</h2>
              <p>{w[k]}</p>
            </div>
          ) : null,
        )}
        <Blocks blocks={w.blocks} />
        {w.url && (
          <a
            className="button dark"
            href={safeUrl(w.url)}
            target="_blank"
            rel="noreferrer"
          >
            查看外部作品
          </a>
        )}
        <div className="detail-footer">
          {prev ? (
            <a href={"/works/" + prev.id + (preview ? "?preview=1" : "")}>
              上一个作品
              <br />
              {prev.title}
            </a>
          ) : (
            <span>已是第一个作品</span>
          )}
          <a href="/#works">作品目录</a>
          {next ? (
            <a href={"/works/" + next.id + (preview ? "?preview=1" : "")}>
              下一个作品
              <br />
              {next.title}
            </a>
          ) : (
            <span>已是最后一个作品</span>
          )}
        </div>
      </main>
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
      {light && (
        <Lightbox
          images={[w.cover!]}
          index={0}
          onClose={() => setLight(false)}
        />
      )}
    </div>
  );
}
