"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { safeUrl, type Block } from "../lib/model";
export function Disc({ className = "" }: { className?: string }) {
  return (
    <div className={"disc " + className} aria-hidden="true">
      <div className="disc-grooves" />
      <div className="disc-ring" />
      <div className="disc-hole" />
      <span>LUO XIAOTONG · PERSONAL ARCHIVE ·</span>
    </div>
  );
}
export function Draggable({
  children,
  className = "",
  reset = 0,
}: {
  children: ReactNode;
  className?: string;
  reset?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.style.translate = "0px 0px";
  }, [reset]);
  return (
    <div
      ref={ref}
      className={"draggable " + className}
      data-cursor="拖拽"
      onPointerDown={(e) => {
        if (
          e.pointerType === "touch" ||
          (e.target as HTMLElement).closest("button,a")
        )
          return;
        const el = e.currentTarget;
        const old = el.style.translate.split(" ").map(parseFloat);
        const x = e.clientX,
          y = e.clientY;
        el.setPointerCapture(e.pointerId);
        el.classList.add("dragging");
        const move = (v: PointerEvent) => {
          el.style.translate = `${Math.max(-100, Math.min(100, (old[0] || 0) + v.clientX - x))}px ${Math.max(-70, Math.min(70, (old[1] || 0) + v.clientY - y))}px`;
        };
        const end = () => {
          el.classList.remove("dragging");
          el.removeEventListener("pointermove", move);
        };
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerup", end, { once: true });
        el.addEventListener("pointercancel", end, { once: true });
      }}
    >
      {children}
    </div>
  );
}
export function Lightbox({
  images,
  index,
  onClose,
}: {
  images: string[];
  index: number;
  onClose: () => void;
}) {
  const [i, setI] = useState(index);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const old = document.activeElement as HTMLElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((v) => (v + 1) % images.length);
      if (e.key === "ArrowLeft")
        setI((v) => (v - 1 + images.length) % images.length);
      if (e.key === "Tab") {
        const els = ref.current?.querySelectorAll<HTMLButtonElement>("button");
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
      document.body.style.overflow = overflow;
      old?.focus();
      window.removeEventListener("keydown", key);
    };
  }, [images.length, onClose]);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="图片预览"
      className="lightbox"
      onClick={onClose}
    >
      <button className="lightbox-close" onClick={onClose}>
        关闭 ×
      </button>
      <img
        src={safeUrl(images[i])}
        alt={`完整作品 ${i + 1}`}
        onClick={(e) => e.stopPropagation()}
      />
      <div onClick={(e) => e.stopPropagation()}>
        <button onClick={() => setI((i - 1 + images.length) % images.length)}>
          上一张
        </button>
        <span>
          {i + 1} / {images.length}
        </span>
        <button onClick={() => setI((i + 1) % images.length)}>下一张</button>
      </div>
    </div>
  );
}
export function Formatted({ text = "" }: { text?: string }) {
  return (
    <>
      {text
        .split(/(\*\*[^*]+\*\*|\*[^*]+\*)/)
        .map((p, i) =>
          p.startsWith("**") ? (
            <strong key={i}>{p.slice(2, -2)}</strong>
          ) : p.startsWith("*") ? (
            <em key={i}>{p.slice(1, -1)}</em>
          ) : (
            p
          ),
        )}
    </>
  );
}
export function Blocks({ blocks = [] }: { blocks?: Block[] }) {
  const [light, setLight] = useState<{
    images: string[];
    index: number;
  } | null>(null);
  return (
    <div className="blocks">
      {blocks.map((b) => (
        <div key={b.id} className={"content-block block-" + b.type}>
          {b.type === "heading" ? (
            <h2>{b.text}</h2>
          ) : b.type === "divider" ? (
            <hr />
          ) : b.type === "image" ? (
            <figure>
              <button
                className="image-button"
                onClick={() => setLight({ images: [b.url || ""], index: 0 })}
              >
                <img
                  src={safeUrl(b.url)}
                  alt={b.caption || "作品图片"}
                  loading="lazy"
                />
              </button>
              <figcaption>{b.caption}</figcaption>
            </figure>
          ) : b.type === "gallery" ? (
            <div className={"block-gallery layout-" + (b.layout || "two")}>
              {(b.urls || []).map((u, i) => (
                <button
                  key={i}
                  className="image-button"
                  onClick={() => setLight({ images: b.urls || [], index: i })}
                >
                  <img
                    src={safeUrl(u)}
                    loading="lazy"
                    alt={b.caption || `作品图片 ${i + 1}`}
                  />
                </button>
              ))}
            </div>
          ) : b.type === "video" ? (
            <video
              src={safeUrl(b.url)}
              poster={safeUrl(b.poster)}
              controls
              playsInline
              preload="metadata"
            />
          ) : b.type === "pdf" ? (
            <div>
              <iframe
                src={safeUrl(b.url)}
                title={b.caption || "PDF 项目文件"}
              />
              <a href={safeUrl(b.url)} target="_blank" rel="noreferrer">
                打开 / 下载 PDF
              </a>
            </div>
          ) : b.type === "link" || b.type === "attachment" ? (
            <a
              className="text-link"
              href={safeUrl(b.url)}
              target="_blank"
              rel="noreferrer"
              download={b.type === "attachment"}
            >
              {b.text || "查看附件"}
            </a>
          ) : b.type === "quote" ? (
            <blockquote>{b.text}</blockquote>
          ) : b.type === "data" ? (
            <div className="data-block">
              {b.text}
              <small>{b.caption}</small>
            </div>
          ) : (
            <p>
              <Formatted text={b.text} />
            </p>
          )}
        </div>
      ))}
      {light && <Lightbox {...light} onClose={() => setLight(null)} />}
    </div>
  );
}
export function Count({ value }: { value: number | string }) {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const goal = Number(value);
    if (!Number.isFinite(goal)) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setN(goal);
            io.disconnect();
            return;
          }
          const start = performance.now();
          const tick = (t: number) => {
            const p = Math.min((t - start) / 900, 1);
            setN(Math.round(goal * (1 - Math.pow(1 - p, 3))));
            if (p < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
          io.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, [value]);
  return <span ref={ref}>{n.toLocaleString("zh-CN")}</span>;
}
