"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import {
  activeItem,
  advanceGallery,
  cardPose,
  clamp,
  galleryLayout,
  itemOffset,
} from "../lib/circular-gallery-motion";
import "./circular-gallery.css";

export type GalleryItem = {
  id: string;
  image: string;
  text: string;
  description: string;
  category: string;
  href: string;
  fit?: "contain" | "cover";
  sample?: boolean;
};

type Props = {
  items: GalleryItem[];
  bend?: number;
  textColor?: string;
  borderRadius?: number;
  scrollEase?: number;
  onItemClick?: (item: GalleryItem, index: number) => void;
};

export default function CircularGallery({
  items,
  bend = 3,
  textColor = "#ffffff",
  borderRadius = 0.05,
  scrollEase = 0.05,
  onItemClick,
}: Props) {
  const viewport = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLAnchorElement | null)[]>([]);
  const controller = useRef<{
    move: (direction: number) => void;
    go: (index: number) => void;
  } | null>(null);
  const suppressClickUntil = useRef(0);
  const [active, setActive] = useState(0);
  const hintId = useId();

  useEffect(() => {
    const el = viewport.current;
    if (!el || !items.length) return;
    let layout = galleryLayout(el.clientWidth, el.clientHeight, items.length);
    let current = 0,
      target = 0,
      frame = 0,
      lastTime = 0,
      activeIndex = 0;
    let visible = true,
      disposed = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let drag: {
      id: number;
      x: number;
      y: number;
      start: number;
      previousX: number;
      previousTime: number;
      velocity: number;
      moved: boolean;
    } | null = null;

    // Visual wrapping keeps the arc filled; finite navigation lets the page scroll at either end.
    const bounded = (value: number) =>
      clamp(value, 0, (items.length - 1) * layout.step);
    function draw() {
      const next = activeItem(current, layout.step, items.length, layout.loop);
      if (activeIndex !== next) {
        activeIndex = next;
        setActive(next);
      }
      cards.current.forEach((card, index) => {
        if (!card) return;
        const x = itemOffset(
          index,
          current,
          layout.step,
          items.length,
          layout.loop,
        );
        const pose = cardPose(x, layout.width, layout.height, bend);
        const top = (layout.height - layout.cardHeight) / 2 - 28 + pose.y;
        card.style.transform = `translate3d(${layout.width / 2 + x - layout.cardWidth / 2}px,${top}px,0) rotate(${pose.angle}deg)`;
        card.style.visibility =
          Math.abs(x) > layout.width / 2 + layout.cardWidth
            ? "hidden"
            : "visible";
        card.style.zIndex = String(
          1000 - Math.round(Math.abs(x) / layout.step),
        );
      });
    }
    function tick(time: number) {
      frame = 0;
      if (disposed || !visible || document.hidden) return;
      const dt = lastTime ? time - lastTime : 1000 / 60;
      lastTime = time;
      current = drag?.moved
        ? target
        : advanceGallery(current, target, scrollEase, dt, reduced.matches);
      draw();
      if (Math.abs(target - current) > 0.01)
        frame = requestAnimationFrame(tick);
    }
    function wake() {
      if (!frame && visible && !document.hidden && !disposed) {
        lastTime = 0;
        frame = requestAnimationFrame(tick);
      }
    }
    function snap() {
      target = bounded(Math.round(target / layout.step) * layout.step);
      wake();
    }
    function move(direction: number) {
      target = bounded(
        (Math.round(target / layout.step) + direction) * layout.step,
      );
      wake();
    }
    function go(index: number) {
      target = bounded(index * layout.step);
      wake();
    }
    controller.current = { move, go };
    function resize() {
      const oldStep = layout.step;
      layout = galleryLayout(el!.clientWidth, el!.clientHeight, items.length);
      current = bounded((current / oldStep) * layout.step);
      target = bounded((target / oldStep) * layout.step);
      el!.style.setProperty("--gallery-card-width", `${layout.cardWidth}px`);
      el!.style.setProperty("--gallery-card-height", `${layout.cardHeight}px`);
      el!.style.setProperty(
        "--gallery-card-radius",
        `${layout.cardWidth * clamp(borderRadius, 0, 0.3)}px`,
      );
      el!.dataset.ready = "true";
      draw();
      wake();
    }
    function wheel(event: WheelEvent) {
      if (event.ctrlKey || drag || items.length < 2) return;
      // Wheel gestures affect this viewport only; reaching either end releases page scrolling.
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const raw = horizontal ? event.deltaX : event.deltaY;
      const delta = clamp(
        raw *
          (event.deltaMode === 1
            ? 16
            : event.deltaMode === 2
              ? layout.width
              : 1),
        -layout.step,
        layout.step,
      );
      const next = bounded(target + delta);
      if (!delta || next === target) return;
      event.preventDefault();
      target = next;
      wake();
    }
    function down(event: PointerEvent) {
      if (event.button !== 0 || !event.isPrimary || items.length < 2) return;
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        start: current,
        previousX: event.clientX,
        previousTime: event.timeStamp,
        velocity: 0,
        moved: false,
      };
    }
    function pointerMove(event: PointerEvent) {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x,
        dy = event.clientY - drag.y;
      if (!drag.moved) {
        if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
          drag = null;
          return;
        }
        if (Math.abs(dx) < 7) return;
        drag.moved = true;
        el!.setPointerCapture(event.pointerId);
        el!.dataset.dragging = "true";
      }
      const elapsed = Math.max(8, event.timeStamp - drag.previousTime);
      drag.velocity = clamp((drag.previousX - event.clientX) / elapsed, -2, 2);
      drag.previousX = event.clientX;
      drag.previousTime = event.timeStamp;
      target = bounded(drag.start - dx);
      wake();
    }
    function up(event: PointerEvent) {
      if (!drag || event.pointerId !== drag.id) return;
      const moved = drag.moved;
      if (moved) {
        suppressClickUntil.current = performance.now() + 400;
        const velocity =
          event.timeStamp - drag.previousTime < 100 &&
          event.type !== "pointercancel"
            ? drag.velocity
            : 0;
        target = bounded(target + (reduced.matches ? 0 : velocity * 110));
      }
      drag = null;
      delete el!.dataset.dragging;
      if (el!.hasPointerCapture(event.pointerId))
        el!.releasePointerCapture(event.pointerId);
      if (moved) snap();
    }
    function visibility() {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else wake();
    }
    const observer = new ResizeObserver(resize);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
    observer.observe(el);
    intersection.observe(el);
    resize();
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", pointerMove);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    document.addEventListener("visibilitychange", visibility);
    reduced.addEventListener("change", wake);
    return () => {
      disposed = true;
      controller.current = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      intersection.disconnect();
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", pointerMove);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      document.removeEventListener("visibilitychange", visibility);
      reduced.removeEventListener("change", wake);
    };
  }, [items, bend, borderRadius, scrollEase]);

  if (!items.length)
    return (
      <div className="empty-state">
        这一页，留给下一次灵感。<small>该分类暂无已发布作品。</small>
      </div>
    );
  return (
    <div
      className="circular-gallery"
      style={{ "--gallery-text": textColor } as CSSProperties}
    >
      <div className="circular-gallery-topline">
        <span>THE CREATIVE ORBIT</span>
        <span>创作，在此相遇</span>
      </div>
      <div
        ref={viewport}
        className="circular-gallery-viewport"
        role="region"
        aria-roledescription="轮播画廊"
        aria-label="精选作品弧形画廊"
        aria-describedby={hintId}
        tabIndex={0}
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
            return;
          event.preventDefault();
          if (event.key === "Home") controller.current?.go(0);
          else if (event.key === "End")
            controller.current?.go(items.length - 1);
          else controller.current?.move(event.key === "ArrowRight" ? 1 : -1);
          // Keep keyboard focus on the stable viewport as cards move.
          event.currentTarget.focus({ preventScroll: true });
        }}
        onClickCapture={(event) => {
          if (
            event.detail > 0 &&
            performance.now() < suppressClickUntil.current
          ) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
      >
        {items.map((item, index) => (
          <a
            key={item.id}
            ref={(node) => {
              cards.current[index] = node;
            }}
            className="circular-gallery-card"
            data-active={index === active}
            href={item.href}
            tabIndex={index === active ? 0 : -1}
            draggable={false}
            aria-label={`${index + 1} / ${items.length}，${item.text}，${item.category}，查看项目`}
            aria-describedby={`${hintId}-intro-${index}`}
            onClick={() => onItemClick?.(item, index)}
          >
            <img
              src={item.image}
              alt={item.text}
              style={{ objectFit: item.fit || "contain" }}
              draggable={false}
              loading={
                index < 3 || index === items.length - 1 ? "eager" : "lazy"
              }
              decoding="async"
            />
            {item.sample && (
              <span className="circular-gallery-sample">示例作品</span>
            )}
            <div className="circular-gallery-overlay">
              <div className="circular-gallery-labels">
                <span className="circular-gallery-category">
                  {String(index + 1).padStart(2, "0")} / {item.category}
                </span>
                <span className="circular-gallery-open">
                  查看项目<span aria-hidden="true">＋</span>
                </span>
              </div>
              <h3>{item.text}</h3>
              <p id={`${hintId}-intro-${index}`}>{item.description}</p>
            </div>
          </a>
        ))}
      </div>
      <div className="circular-gallery-footer">
        <div>
          <p id={hintId}>滚轮浏览 · 按住拖拽</p>
          <span
            className="circular-gallery-count"
            aria-live="polite"
            aria-atomic="true"
          >
            {String(active + 1).padStart(2, "0")}{" "}
            <span>/ {String(items.length).padStart(2, "0")} 个作品</span>
          </span>
        </div>
        <div className="circular-gallery-progress" aria-hidden="true">
          <i style={{ width: `${((active + 1) / items.length) * 100}%` }} />
        </div>
        <div className="circular-gallery-controls">
          <button
            type="button"
            disabled={items.length < 2 || active === 0}
            onClick={() => controller.current?.move(-1)}
          >
            上一件
          </button>
          <button
            type="button"
            disabled={items.length < 2 || active === items.length - 1}
            onClick={() => controller.current?.move(1)}
          >
            下一件
          </button>
        </div>
      </div>
    </div>
  );
}
