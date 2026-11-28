"use client";

import { useEffect, useId, useRef } from "react";
import {
  sampleTrail,
  trailPlacement,
  type TrailPoint,
} from "../lib/image-trail-motion";
import "./image-trail.css";

type Props = {
  items: string[];
  labels?: string[];
  size?: number;
  threshold?: number;
  appearScale?: number;
  zoom?: number;
  flash?: number;
  onItemClick?: (index: number) => void;
};

export default function ImageTrail({
  items,
  labels,
  size = 190,
  threshold = 80,
  appearScale = 0,
  zoom = 2.4,
  flash = 0.6,
  onItemClick,
}: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const slots = useRef<(HTMLSpanElement | null)[]>([]);
  const descriptionId = useId();

  useEffect(() => {
    const el = stage.current;
    if (!el || !items.length) return;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let anchor: TrailPoint | null = null,
      pending: TrailPoint | null = null;
    let frame = 0,
      sequence = 0,
      cursor = 0,
      touch: number | null = null;
    let visible = true,
      preloaded = false;
    const animations: (Animation[] | undefined)[] = [];
    const preloads: HTMLImageElement[] = [];

    function preload() {
      if (preloaded) return;
      preloaded = true;
      items.forEach((src) => {
        const image = new Image();
        image.src = src;
        preloads.push(image);
      });
    }
    function clear() {
      cancelAnimationFrame(frame);
      frame = 0;
      pending = null;
      anchor = null;
      touch = null;
      animations.forEach((group) =>
        group?.forEach((animation) => {
          animation.onfinish = null;
          animation.cancel();
        }),
      );
      slots.current.forEach((slot) => {
        if (slot) slot.style.opacity = "0";
      });
      delete el!.dataset.active;
    }
    function stamp(point: TrailPoint) {
      if (!visible || document.hidden) return;
      const slotIndex = cursor++ % slots.current.length;
      const slot = slots.current[slotIndex];
      const image = slot?.querySelector("img");
      if (!slot || !image) return;
      animations[slotIndex]?.forEach((animation) => {
        animation.onfinish = null;
        animation.cancel();
      });
      const placement = trailPlacement(
        point,
        el!.clientWidth,
        el!.clientHeight,
        size,
      );
      image.src = items[sequence % items.length];
      const tilt = ((sequence * 7) % 23) - 11;
      sequence++;
      slot.style.left = `${placement.x}px`;
      slot.style.top = `${placement.y}px`;
      slot.style.width = slot.style.height = `${placement.size}px`;
      slots.current.forEach((node, index) => {
        if (node)
          node.style.zIndex = String(
            ((index - (cursor % slots.current.length) + slots.current.length) %
              slots.current.length) +
              1,
          );
      });
      el!.dataset.active = "true";
      if (preference.matches || typeof slot.animate !== "function") {
        slot.style.opacity = "1";
        slot.style.transform = `translate(-50%,-50%) rotate(${tilt}deg)`;
        image.style.transform = "none";
        image.style.filter = "none";
        animations[slotIndex] = [];
        return;
      }
      slot.style.opacity = "0";
      const outer = slot.animate(
        [
          {
            opacity: 0,
            transform: `translate(-50%,-50%) rotate(${tilt - 4}deg) scale(${Math.max(0, appearScale)})`,
            offset: 0,
          },
          {
            opacity: 1,
            transform: `translate(-50%,-50%) rotate(${tilt}deg) scale(1)`,
            offset: 0.14,
          },
          {
            opacity: 1,
            transform: `translate(-50%,-50%) rotate(${tilt}deg) scale(1)`,
            offset: 0.56,
          },
          {
            opacity: 0,
            transform: `translate(-50%,calc(-50% + 22px)) rotate(${tilt + 3}deg) scale(.9)`,
            offset: 1,
          },
        ],
        { duration: 1500, easing: "cubic-bezier(.2,.7,.3,1)", fill: "both" },
      );
      const inner = image.animate(
        [
          {
            transform: `scale(${Math.max(1, zoom)})`,
            filter: `brightness(${1 + Math.max(0, Math.min(flash, 1))})`,
          },
          { transform: "scale(1)", filter: "brightness(1)" },
        ],
        { duration: 560, easing: "cubic-bezier(.15,.75,.25,1)", fill: "both" },
      );
      animations[slotIndex] = [outer, inner];
      outer.onfinish = () => {
        slot.style.opacity = "0";
        outer.cancel();
        inner.cancel();
      };
    }
    function position(event: PointerEvent) {
      const rect = el!.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }
    function flush() {
      frame = 0;
      if (!pending) return;
      const point = pending;
      pending = null;
      if (!anchor) {
        stamp(point);
        anchor = point;
        return;
      }
      const result = sampleTrail(
        anchor,
        point,
        Math.min(threshold, el!.clientWidth / 5),
      );
      result.points.forEach(stamp);
      anchor = result.anchor;
    }
    function move(event: PointerEvent) {
      if (
        !event.isPrimary ||
        (event.pointerType === "touch" && touch !== event.pointerId)
      )
        return;
      preload();
      pending = position(event);
      if (!frame) frame = requestAnimationFrame(flush);
    }
    function down(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0) return;
      preload();
      pending = null;
      cancelAnimationFrame(frame);
      frame = 0;
      touch = event.pointerType === "touch" ? event.pointerId : null;
      anchor = position(event);
      stamp(anchor);
    }
    function leave() {
      anchor = null;
      pending = null;
      touch = null;
      cancelAnimationFrame(frame);
      frame = 0;
    }
    function end(event: PointerEvent) {
      if (event.pointerId === touch) leave();
    }
    function key(event: KeyboardEvent) {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      preload();
      const angle = sequence * 2.4;
      stamp({
        x: el!.clientWidth * (0.5 + Math.cos(angle) * 0.23),
        y: el!.clientHeight * (0.5 + Math.sin(angle) * 0.23),
      });
    }
    function visibility() {
      if (document.hidden) clear();
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) clear();
    });
    observer.observe(el);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", visibility);
    preference.addEventListener("change", clear);
    return () => {
      clear();
      observer.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
      el.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", visibility);
      preference.removeEventListener("change", clear);
    };
  }, [items, size, threshold, appearScale, zoom, flash]);

  return (
    <div className="image-trail">
      <div
        ref={stage}
        className="image-trail-stage"
        tabIndex={0}
        role="region"
        aria-label="表情包图片拖尾画布"
        aria-describedby={descriptionId}
      >
        <div className="image-trail-idle" aria-hidden="true">
          <div className="image-trail-idle-art">
            {[0, 3, 7]
              .filter((index) => index < items.length)
              .map((index, i) => (
                <img
                  key={index}
                  className={`trail-welcome-${i}`}
                  src={items[index]}
                  alt=""
                  loading="lazy"
                  draggable={false}
                />
              ))}
          </div>
          <p className="image-trail-motto">
            PLAY MORE.
            <br />
            <em>WORRY LESS.</em>
          </p>
          <span className="image-trail-note">
            允许一切
            <br />
            有趣的事发生。
          </span>
        </div>
        <div className="image-trail-stamps" aria-hidden="true">
          {Array.from({ length: Math.min(items.length, 14) }, (_, index) => (
            <span
              className="image-trail-stamp"
              key={index}
              ref={(node) => {
                slots.current[index] = node;
              }}
            >
              <img src={items[index]} alt="" draggable={false} loading="lazy" />
            </span>
          ))}
        </div>
        <span className="image-trail-hint" id={descriptionId}>
          移动鼠标 / 轻触画布 / 按空格留下表情
        </span>
      </div>
      <details className="image-trail-collection">
        <summary>
          查看全部表情<span>{items.length} 张</span>
        </summary>
        <div className="image-trail-grid">
          {items.map((src, index) => (
            <a
              href={src}
              key={src}
              target="_blank"
              rel="noreferrer"
              aria-label={`查看${labels?.[index] || `表情 ${index + 1}`}`}
              onClick={(event) => {
                if (
                  onItemClick &&
                  !event.metaKey &&
                  !event.ctrlKey &&
                  !event.shiftKey &&
                  !event.altKey
                ) {
                  event.preventDefault();
                  onItemClick(index);
                }
              }}
            >
              <img
                src={src}
                alt={labels?.[index] || `表情 ${index + 1}`}
                loading="lazy"
              />
            </a>
          ))}
        </div>
      </details>
    </div>
  );
}
