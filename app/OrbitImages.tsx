"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { advanceOrbit, orbitLayout, orbitPose, TAU } from "../lib/orbit-motion";
import "./orbit-images.css";

export type OrbitImage = {
  id: string;
  src: string;
  preview: string;
  original: string;
  filename: string;
  alt: string;
  format: string;
};

type Props = {
  images: OrbitImage[];
  shape?: "ellipse" | "circle";
  radiusX?: number;
  radiusY?: number;
  rotation?: number;
  duration?: number;
  itemSize?: number;
  depth?: number;
  showPath?: boolean;
  centerContent?: ReactNode;
};

export default function OrbitImages({
  images,
  shape = "ellipse",
  radiusX = 340,
  radiusY = 80,
  rotation = -8,
  duration = 30,
  itemSize = 90,
  depth = 0.6,
  showPath = true,
  centerContent,
}: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLAnchorElement | null)[]>([]);
  const path = useRef<SVGEllipseElement>(null);
  const phase = useRef(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const controls = useRef<{ refresh: () => void } | null>(null);
  const stopped = useRef(false);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const titleId = useId();
  const helpId = useId();
  const open = selected !== null;

  useEffect(() => {
    stopped.current = paused || hovered || focused || open || reduced;
    controls.current?.refresh();
  }, [paused, hovered, focused, open, reduced]);

  useEffect(() => {
    const el = stage.current;
    if (!el || !images.length) return;
    let frame = 0,
      last = 0,
      visible = false,
      disposed = false;
    let width = el.clientWidth,
      height = el.clientHeight;
    let layout = orbitLayout(
      width,
      radiusX,
      shape === "circle" ? radiusX : radiusY,
      itemSize,
      depth,
    );
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const motionPreference = () => setReduced(preference.matches);
    motionPreference();
    function draw() {
      cards.current.forEach((card, index) => {
        if (!card) return;
        const pose = orbitPose(
          phase.current + (index * TAU) / images.length,
          layout.radiusX,
          layout.radiusY,
          rotation,
          depth,
        );
        card.style.transform = `translate3d(${width / 2 + pose.x - layout.size / 2}px,${height / 2 + pose.y - layout.size / 2}px,0) scale(${pose.scale})`;
        card.style.zIndex = String(pose.z);
      });
    }
    function tick(time: number) {
      frame = 0;
      if (
        disposed ||
        !visible ||
        document.hidden ||
        stopped.current ||
        preference.matches
      )
        return;
      phase.current = advanceOrbit(
        phase.current,
        last ? time - last : 0,
        duration,
      );
      last = time;
      draw();
      frame = requestAnimationFrame(tick);
    }
    function refresh() {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      draw();
      if (
        visible &&
        !document.hidden &&
        !stopped.current &&
        !preference.matches
      )
        frame = requestAnimationFrame(tick);
    }
    function resize() {
      width = el!.clientWidth;
      height = el!.clientHeight;
      layout = orbitLayout(
        width,
        radiusX,
        shape === "circle" ? radiusX : radiusY,
        itemSize,
        depth,
      );
      el!.style.setProperty("--orbit-item-size", `${layout.size}px`);
      if (path.current) {
        path.current.setAttribute("cx", String(width / 2));
        path.current.setAttribute("cy", String(height / 2));
        path.current.setAttribute("rx", String(layout.radiusX));
        path.current.setAttribute("ry", String(layout.radiusY));
        path.current.setAttribute(
          "transform",
          `rotate(${rotation} ${width / 2} ${height / 2})`,
        );
      }
      el!.dataset.ready = "true";
      refresh();
    }
    controls.current = { refresh };
    const sizeObserver = new ResizeObserver(resize);
    const viewObserver = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        refresh();
      },
      { rootMargin: "80px" },
    );
    sizeObserver.observe(el);
    viewObserver.observe(el);
    document.addEventListener("visibilitychange", refresh);
    preference.addEventListener("change", motionPreference);
    resize();
    return () => {
      disposed = true;
      controls.current = null;
      cancelAnimationFrame(frame);
      sizeObserver.disconnect();
      viewObserver.disconnect();
      document.removeEventListener("visibilitychange", refresh);
      preference.removeEventListener("change", motionPreference);
    };
  }, [images, shape, radiusX, radiusY, rotation, duration, itemSize, depth]);

  useEffect(() => {
    const modal = dialog.current;
    if (!modal || !open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modal.showModal();
    return () => {
      modal.close();
      document.body.style.overflow = overflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, [open]);

  const current = selected === null ? null : images[selected];
  return (
    <>
      <div className="orbit-images">
        <div
          ref={stage}
          className="orbit-stage"
          aria-label="实践经历与奖状轨道"
          aria-describedby={helpId}
          onFocusCapture={() => setFocused(true)}
          onBlurCapture={(event) => {
            if (
              !event.currentTarget.contains(event.relatedTarget as Node | null)
            )
              setFocused(false);
          }}
        >
          {showPath && (
            <svg className="orbit-path" aria-hidden="true">
              <ellipse ref={path} />
            </svg>
          )}
          <div className="orbit-center">{centerContent}</div>
          <div className="orbit-items">
            {images.map((image, index) => (
              <a
                className="orbit-item"
                key={image.id}
                ref={(node) => {
                  cards.current[index] = node;
                }}
                href={image.original}
                target="_blank"
                rel="noreferrer"
                aria-label={`放大查看${image.alt}，${index + 1} / ${images.length}`}
                aria-haspopup="dialog"
                onPointerEnter={(event) => {
                  if (event.pointerType !== "touch") setHovered(true);
                }}
                onPointerLeave={() => setHovered(false)}
                onClick={(event) => {
                  if (
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                  )
                    return;
                  event.preventDefault();
                  setHovered(false);
                  setSelected(index);
                }}
              >
                <img
                  src={image.src}
                  alt={image.alt}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
                <span className="orbit-item-plus" aria-hidden="true">
                  ＋
                </span>
              </a>
            ))}
          </div>
        </div>
        <div className="orbit-toolbar">
          <span id={helpId}>点击证书，放大查看</span>
          <button
            type="button"
            onClick={() => setPaused(!paused)}
            aria-pressed={paused || reduced}
            disabled={reduced}
          >
            {reduced ? "旋转已暂停" : paused ? "继续旋转" : "暂停旋转"}
          </button>
        </div>
      </div>
      <dialog
        className="award-viewer"
        ref={dialog}
        aria-labelledby={titleId}
        onCancel={(event) => {
          event.preventDefault();
          setSelected(null);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) setSelected(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            setSelected((index) =>
              index === null
                ? null
                : (index +
                    (event.key === "ArrowRight" ? 1 : -1) +
                    images.length) %
                  images.length,
            );
          }
        }}
      >
        {current && (
          <div className="award-viewer-content">
            <header className="award-viewer-header">
              <h3 id={titleId}>证书预览</h3>
              <button
                type="button"
                autoFocus
                onClick={() => setSelected(null)}
                aria-label="关闭证书预览"
              >
                关闭
              </button>
            </header>
            <div className="award-viewer-image">
              <img key={current.id} src={current.preview} alt={current.alt} />
            </div>
            <footer className="award-viewer-footer">
              <div className="award-viewer-pagination">
                <button
                  type="button"
                  onClick={() =>
                    setSelected((selected! - 1 + images.length) % images.length)
                  }
                >
                  上一张
                </button>
                <span aria-live="polite">
                  {selected! + 1} / {images.length}
                </span>
                <button
                  type="button"
                  onClick={() => setSelected((selected! + 1) % images.length)}
                >
                  下一张
                </button>
              </div>
              <div className="award-viewer-links">
                <a href={current.original} target="_blank" rel="noreferrer">
                  查看原文件
                </a>
                <a href={current.original} download={current.filename}>
                  下载 {current.format}
                </a>
              </div>
            </footer>
          </div>
        )}
      </dialog>
    </>
  );
}
