"use client";
import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import {
  advanceMotion,
  clamp,
  constrainMotion,
  isResting,
  makeRig,
  restingMotion,
  type Motion,
  type Rig,
} from "../lib/lanyard-motion";
import "./lanyard.css";

type Props = {
  frontImage: string;
  backImage?: string;
  strapImage?: string;
  name?: string;
  role?: string;
};
type Drag = {
  id: number;
  offsetX: number;
  offsetY: number;
  startX: number;
  startY: number;
  moved: boolean;
  lastTime: number;
};

export default function Lanyard({
  frontImage,
  backImage,
  strapImage,
  name = "罗晓彤",
  role = "会展策划与管理",
}: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const badge = useRef<HTMLButtonElement>(null);
  const paths = useRef<Array<SVGPathElement | null>>([]);
  const shadow = useRef<HTMLDivElement>(null);
  const rig = useRef<Rig>(makeRig(400, 600));
  const motion = useRef<Motion>(restingMotion(rig.current));
  const drag = useRef<Drag | null>(null);
  const wake = useRef<() => void>(() => {});
  const paint = useRef<() => void>(() => {});
  const reduced = useRef(false);
  const [flipped, setFlipped] = useState(false);
  const [dragging, setDragging] = useState(false);
  const uid = useId().replace(/:/g, "");
  const pathId = "lanyard-path-" + uid;
  const patternId = "lanyard-weave-" + uid;
  const hintId = "lanyard-hint-" + uid;

  useEffect(() => {
    const host = stage.current;
    if (!host) return;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      previous = 0,
      visible = true,
      disposed = false,
      measured = false;
    const draw = () => {
      const r = rig.current,
        s = motion.current;
      const slack = Math.max(0, r.length - Math.hypot(s.x - r.anchorX, s.y));
      const dx = s.x - r.anchorX;
      const d = `M ${r.anchorX} -12 C ${r.anchorX - dx * 0.16} ${s.y * 0.38 + slack * 0.4}, ${s.x + dx * 0.12} ${s.y * 0.7}, ${s.x} ${s.y + 9}`;
      paths.current.forEach((p) => p?.setAttribute("d", d));
      if (badge.current) {
        const clearance = Math.max(
          0,
          Math.min(s.x, r.width - s.x) - r.cardWidth / 2 - 6,
        );
        const angleLimit = Math.min(
          12,
          (Math.atan(clearance / r.cardHeight) * 180) / Math.PI,
        );
        badge.current.style.transform = `translate3d(${s.x - r.cardWidth / 2}px, ${s.y + 24}px, 0) rotate(${clamp(s.angle, -angleLimit, angleLimit)}deg)`;
      }
      if (shadow.current)
        shadow.current.style.transform = `translateX(${dx * 0.5}px) scale(${clamp(1 + (s.y - r.length) / 200, 0.6, 1.2)})`;
    };
    const tick = (now: number) => {
      frame = 0;
      if (disposed || !visible) return;
      const dt = previous ? (now - previous) / 1000 : 1 / 60;
      previous = now;
      if (!drag.current)
        motion.current = reduced.current
          ? restingMotion(rig.current)
          : advanceMotion(motion.current, rig.current, dt);
      draw();
      if (drag.current || !isResting(motion.current, rig.current))
        frame = requestAnimationFrame(tick);
      else previous = 0;
    };
    const start = () => {
      if (!frame && visible && !disposed) {
        previous = 0;
        frame = requestAnimationFrame(tick);
      }
    };
    wake.current = start;
    paint.current = draw;
    const resize = () => {
      const bounds = host.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      rig.current = makeRig(bounds.width, bounds.height);
      motion.current = restingMotion(rig.current);
      if (!measured && !preference.matches) motion.current.vx = 65;
      measured = true;
      if (drag.current) {
        const id = drag.current.id;
        drag.current = null;
        if (badge.current?.hasPointerCapture(id))
          badge.current.releasePointerCapture(id);
        setDragging(false);
      }
      host.style.setProperty("--badge-width", rig.current.cardWidth + "px");
      host.style.setProperty("--badge-height", rig.current.cardHeight + "px");
      draw();
      start();
    };
    const changePreference = () => {
      reduced.current = preference.matches;
      if (reduced.current) motion.current = restingMotion(rig.current);
      draw();
      start();
    };
    reduced.current = preference.matches;
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    const visibility = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) start();
        else {
          cancelAnimationFrame(frame);
          frame = 0;
          previous = 0;
        }
      },
      { rootMargin: "80px" },
    );
    visibility.observe(host);
    preference.addEventListener("change", changePreference);
    resize();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      preference.removeEventListener("change", changePreference);
      wake.current = () => {};
      paint.current = () => {};
    };
  }, []);

  const reset = () => {
    drag.current = null;
    setDragging(false);
    motion.current = restingMotion(rig.current);
    setFlipped(false);
    paint.current();
    wake.current();
  };
  const startDrag = (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button !== 0 || drag.current || !stage.current)
      return;
    e.preventDefault();
    const box = stage.current.getBoundingClientRect(),
      s = motion.current;
    const x = e.clientX - box.left,
      y = e.clientY - box.top;
    drag.current = {
      id: e.pointerId,
      offsetX: s.x - x,
      offsetY: s.y - y,
      startX: x,
      startY: y,
      moved: false,
      lastTime: performance.now(),
    };
    s.vx = 0;
    s.vy = 0;
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    wake.current();
  };
  const moveDrag = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || !stage.current) return;
    const box = stage.current.getBoundingClientRect(),
      s = motion.current;
    const x = e.clientX - box.left,
      y = e.clientY - box.top,
      now = performance.now();
    const dt = clamp((now - d.lastTime) / 1000, 1 / 240, 0.08);
    const previousX = s.x,
      previousY = s.y;
    s.x = x + d.offsetX;
    s.y = y + d.offsetY;
    constrainMotion(s, rig.current);
    s.vx = clamp((s.x - previousX) / dt, -650, 650);
    s.vy = clamp((s.y - previousY) / dt, -650, 650);
    s.angle = reduced.current
      ? 0
      : clamp((s.x - rig.current.anchorX) * 0.1, -10, 10);
    d.moved ||= Math.hypot(x - d.startX, y - d.startY) > 5;
    d.lastTime = now;
    paint.current();
  };
  const endDrag = (e: PointerEvent<HTMLButtonElement>, cancelled = false) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (cancelled || performance.now() - d.lastTime > 120) {
      motion.current.vx = 0;
      motion.current.vy = 0;
    }
    if (!cancelled && !d.moved) setFlipped((v) => !v);
    drag.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
    wake.current();
  };

  return (
    <div className="lanyard-stage" ref={stage}>
      <span className="lanyard-anchor" aria-hidden="true" />
      <svg
        className="lanyard-strap"
        width="100%"
        height="100%"
        aria-hidden="true"
      >
        <defs>
          {strapImage && (
            <pattern
              id={patternId}
              patternUnits="userSpaceOnUse"
              width="24"
              height="48"
            >
              <image href={strapImage} width="24" height="48" />
            </pattern>
          )}
        </defs>
        <path
          ref={(el) => {
            paths.current[0] = el;
          }}
          d="M 200 -12 L 200 190"
          stroke="#17291a"
          strokeWidth="23"
        />
        <path
          ref={(el) => {
            paths.current[1] = el;
          }}
          d="M 200 -12 L 200 190"
          stroke={strapImage ? `url(#${patternId})` : "#b8e95c"}
          strokeWidth="17"
        />
        <path
          id={pathId}
          ref={(el) => {
            paths.current[2] = el;
          }}
          d="M 200 -12 L 200 190"
          stroke="#ffffff60"
          strokeWidth="1"
          strokeDasharray="1 5"
        />
        <text className="lanyard-strap-type">
          <textPath href={`#${pathId}`} startOffset="18">
            LXT · CREATIVE · LXT · CREATIVE ·
          </textPath>
        </text>
      </svg>
      <div className="lanyard-shadow" ref={shadow} aria-hidden="true" />
      <button
        ref={badge}
        type="button"
        className={`lanyard-badge${dragging ? " is-dragging" : ""}`}
        aria-label={`${name}的互动工牌，点击翻面`}
        aria-describedby={hintId}
        aria-pressed={flipped}
        data-cursor="拖动"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={(e) => endDrag(e)}
        onPointerCancel={(e) => endDrag(e, true)}
        onLostPointerCapture={(e) => endDrag(e, true)}
        onClick={(e) => {
          if (e.detail === 0) setFlipped((v) => !v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            reset();
          }
          if (
            ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
          ) {
            e.preventDefault();
            if (reduced.current) return;
            if (e.key === "ArrowLeft") motion.current.vx -= 180;
            if (e.key === "ArrowRight") motion.current.vx += 180;
            if (e.key === "ArrowUp") motion.current.vy -= 180;
            if (e.key === "ArrowDown") motion.current.vy += 180;
            wake.current();
          }
        }}
      >
        <span className="lanyard-clip" aria-hidden="true" />
        <span
          className={`lanyard-card${flipped ? " is-flipped" : ""}`}
          aria-hidden="true"
        >
          <span className="lanyard-face lanyard-front">
            <span className="lanyard-card-header">
              <b>
                LXT<sup>®</sup>
              </b>
              <span>
                CREATIVE
                <br />
                PASS
              </span>
            </span>
            <span className="lanyard-photo">
              <img
                src={frontImage}
                alt={`${name}的照片`}
                draggable={false}
                loading="lazy"
              />
            </span>
            <span className="lanyard-identity">
              <strong>{name}</strong>
              <span>{role}</span>
            </span>
            <span className="lanyard-slot" />
          </span>
          <span className="lanyard-face lanyard-back">
            {backImage ? (
              <img src={backImage} alt="工牌背面" draggable={false} />
            ) : (
              <span className="lanyard-back-copy">
                <b>LXT®</b>
                <strong>
                  灵感
                  <br />
                  不设限。
                </strong>
                <span>
                  LUO XIAOTONG
                  <br />
                  CREATIVE PORTFOLIO
                </span>
              </span>
            )}
            <span className="lanyard-slot" />
          </span>
        </span>
      </button>
      <div className="lanyard-controls">
        <p id={hintId}>
          拖动工牌，松手回摆
          <span className="lanyard-sr-only">
            。方向键摆动，回车翻面，Escape 复位。
          </span>
        </p>
        <div>
          <button type="button" onClick={() => setFlipped((v) => !v)}>
            {flipped ? "查看正面" : "查看背面"}
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" onClick={reset}>
            复位
          </button>
        </div>
      </div>
    </div>
  );
}
