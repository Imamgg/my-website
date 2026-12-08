"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { prefersReducedMotion } from "@/lib/reducedMotion";

interface PreloaderProps {
  onComplete: () => void;
}

interface PhysicsState {
  ox: number;
  oy: number;
  oa: number;
  vx: number;
  vy: number;
  va: number;
  impactGlow: number;
}

interface AutoEval {
  lift: number;
  sx: number;
  sy: number;
  angle: number;
  xNudge: number;
  impact: number;
}

const LETTERS = ["H", "E", "L", "L", "O", "!"] as const;
const PEAK_HEIGHTS = [96, 118, 104, 124, 110, 100];
const AIR_TILTS = [-0.14, 0.11, -0.13, 0.14, -0.11, 0.13];

// Choreographed splash duration (s): gravity arcs + 2 bounces + domino wave -> exit
const SPLASH_DURATION_SEC = 3.5;
const EXIT_MS = 480;
const FAILSAFE_MS = 6500;

function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function evalAutoBlock(i: number, p: number, sc: number): AutoEval {
  const H = PEAK_HEIGHTS[i] * sc;
  const baseTilt = AIR_TILTS[i];

  let lift = 0;
  let sx = 1;
  let sy = 1;
  let angle = 0;
  let xNudge = 0;
  let impact = 0;

  // Staggered gravity launch + 2 elastic bounces + damped settle
  const t0 = 0.03 + i * 0.032;
  const span = 0.54;
  const u = (p - t0) / span;

  if (u >= 0 && u <= 1) {
    if (u < 0.09) {
      // Anticipation crouch
      const c = Math.sin((u / 0.09) * Math.PI);
      sy = 1 - 0.13 * c;
      sx = 1 + 0.1 * c;
      angle = -baseTilt * 0.25 * c;
    } else if (u < 0.38) {
      // Primary gravity parabola
      const t = (u - 0.09) / 0.29;
      lift = 4 * t * (1 - t) * H;
      const stretch = Math.abs(1 - 2 * t) * 0.11;
      sy = 1 + stretch;
      sx = 1 - stretch * 0.65;
      angle = baseTilt * Math.sin(t * Math.PI);
    } else if (u < 0.58) {
      // Bounce #1 (36% peak)
      const t = (u - 0.38) / 0.2;
      lift = 4 * t * (1 - t) * (H * 0.36);
      const imp = Math.exp(-t * 9.5);
      impact = Math.max(impact, imp);
      sy = 1 - 0.18 * imp + 0.05 * Math.abs(1 - 2 * t) * (1 - imp);
      sx = 1 + 0.14 * imp - 0.03 * Math.abs(1 - 2 * t) * (1 - imp);
      angle = -baseTilt * 0.58 * Math.sin(t * Math.PI);
      xNudge = (i % 2 === 0 ? -2.2 : 2.2) * sc * Math.sin(t * Math.PI);
    } else if (u < 0.72) {
      // Bounce #2 (11% peak)
      const t = (u - 0.58) / 0.14;
      lift = 4 * t * (1 - t) * (H * 0.11);
      const imp = Math.exp(-t * 11.0);
      impact = Math.max(impact, imp * 0.55);
      sy = 1 - 0.09 * imp;
      sx = 1 + 0.07 * imp;
      angle = baseTilt * 0.28 * Math.sin(t * Math.PI);
    } else {
      // Damped settle
      const t = (u - 0.72) / 0.28;
      const env = Math.exp(-6.5 * t) * (1 - smootherstep(0.75, 1.0, t));
      const osc = Math.cos(t * Math.PI * 3.5);
      sy = 1 - 0.055 * env * osc;
      sx = 1 + 0.045 * env * osc;
      angle = -baseTilt * 0.22 * env * Math.sin(t * Math.PI * 3.0);
      impact = Math.max(impact, Math.exp(-t * 14) * 0.25);
    }
  }

  // Domino nudge wave rippling across H → E → L → L → O → !
  const wStart = 0.72 + i * 0.028;
  const wSpan = 0.12;
  const wt = (p - wStart) / wSpan;
  if (wt >= 0 && wt <= 1) {
    const env = Math.sin(wt * Math.PI) * Math.exp(-wt * 2.2);
    xNudge += 4.5 * sc * env;
    angle += 0.085 * env;
    lift += 3.5 * sc * Math.sin(wt * Math.PI);
    impact = Math.max(impact, env * 0.45);
  }

  return { lift, sx, sy, angle, xNudge, impact };
}

const Preloader: React.FC<PreloaderProps> = ({ onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();
  const isDarkRef = useRef(false);

  const [fadingOut, setFadingOut] = useState(false);
  const [progress, setProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  const completedRef = useRef(false);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failsafeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    isDarkRef.current =
      resolvedTheme === "dark" ||
      (typeof document !== "undefined" &&
        document.documentElement.classList.contains("dark"));
  }, [resolvedTheme]);

  const finishSplash = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setProgress(100);
    setFadingOut(true);
    exitTimerRef.current = setTimeout(() => {
      onComplete();
    }, EXIT_MS);
  }, [onComplete]);

  useEffect(() => {
    const reduced = prefersReducedMotion();
    setReducedMotion(reduced);

    // Failsafe guarantees the visitor is never stuck on splash
    failsafeTimerRef.current = setTimeout(finishSplash, FAILSAFE_MS);

    if (reduced) {
      const quickTimer = setTimeout(finishSplash, 900);
      return () => {
        clearTimeout(quickTimer);
        if (failsafeTimerRef.current) clearTimeout(failsafeTimerRef.current);
        if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
      };
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const physics: PhysicsState[] = LETTERS.map(() => ({
      ox: 0,
      oy: 0,
      oa: 0,
      vx: 0,
      vy: 0,
      va: 0,
      impactGlow: 0,
    }));

    let width = 1;
    let height = 1;
    let dpr = 1;
    let sc = 1;
    let tileW = 68;
    let tileH = 74;
    let gap = 11;
    let tileR = 14;
    let startX = 0;
    let groundY = 0;
    let railL = 0;
    let railR = 0;

    const updateMetrics = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      // Keep tiles generously scaled on desktop and cleanly fitted on mobile
      const logicalW = Math.min(width, height * 1.6, 860);
      sc = Math.max(0.48, logicalW / 640);
      tileW = 68 * sc;
      tileH = 74 * sc;
      gap = 11 * sc;
      tileR = 14 * sc;

      const totalW = tileW * LETTERS.length + gap * (LETTERS.length - 1);
      startX = (width - totalW) * 0.5 + tileW * 0.5;
      groundY = height * 0.62;
      railL = Math.max(24, (width - totalW) * 0.5 - 48 * sc);
      railR = Math.min(width - 24, (width + totalW) * 0.5 + 48 * sc);
    };

    updateMetrics();
    const ro = new ResizeObserver(updateMetrics);
    ro.observe(canvas);

    let prevPx: number | null = null;
    let prevPy: number | null = null;

    const applyPointerImpulse = (
      px: number,
      py: number,
      dvx: number,
      dvy: number,
      clickBoost: number
    ) => {
      const radius = tileW * 1.15;
      for (let i = 0; i < LETTERS.length; i++) {
        const pState = physics[i];
        const bx = startX + i * (tileW + gap) + pState.ox;
        const by = groundY - tileH * 0.5 + pState.oy;
        const dx = bx - px;
        const dy = by - py;
        const dist = Math.hypot(dx, dy);
        if (dist >= radius) continue;

        const w = 1 - dist / radius;
        const pushX =
          (dvx * 0.48 + (dx >= 0 ? 1 : -1) * clickBoost * 165 * sc) * w;
        const pushY =
          (dvy * 0.35 - (Math.abs(dvx) * 0.28 + clickBoost * 240 * sc)) * w;

        pState.vx = Math.max(-420 * sc, Math.min(420 * sc, pState.vx + pushX));
        pState.vy = Math.max(-460 * sc, Math.min(240 * sc, pState.vy + pushY));
        pState.va = Math.max(
          -7,
          Math.min(7, pState.va + (pushX / (tileW * 2.2)) * 1.6)
        );
        pState.impactGlow = Math.min(1, pState.impactGlow + 0.65 * w);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (prevPx !== null && prevPy !== null) {
        applyPointerImpulse(px, py, (px - prevPx) * 26, (py - prevPy) * 22, 0);
      }
      prevPx = px;
      prevPy = py;
    };

    const onPointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      applyPointerImpulse(px, py, 0, -140 * sc, 1.0);
      prevPx = px;
      prevPy = py;
    };

    const onPointerLeave = () => {
      prevPx = null;
      prevPy = null;
    };

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointerleave", onPointerLeave);

    let elapsed = 0;
    let lastTime = performance.now();
    let lastReportedPct = -1;
    let rafId = 0;

    const stepPhysics = (dt: number) => {
      const safeDt = Math.min(dt, 0.033);

      for (let i = 0; i < LETTERS.length; i++) {
        const p = physics[i];
        const ax = -52 * p.ox - 8.5 * p.vx;
        let ay = -64 * p.oy - 9.0 * p.vy;
        if (p.oy < -0.5) ay += 980 * sc;
        const aa = -56 * p.oa - 8.2 * p.va;

        p.vx += ax * safeDt;
        p.vy += ay * safeDt;
        p.va += aa * safeDt;

        p.ox += p.vx * safeDt;
        p.oy += p.vy * safeDt;
        p.oa += p.va * safeDt;

        if (p.oy > 0) {
          p.oy = 0;
          if (p.vy > 28 * sc) {
            p.impactGlow = Math.min(
              1,
              p.impactGlow + Math.min(0.9, Math.abs(p.vy) / (180 * sc))
            );
            p.vy = -p.vy * 0.42;
          } else {
            p.vy = 0;
          }
        }

        p.impactGlow *= Math.exp(-5.5 * safeDt);
      }

      // 2-pass elastic neighbor collision transfer
      const minCenterDist = tileW + gap * 0.35;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < LETTERS.length - 1; i++) {
          const a = physics[i];
          const b = physics[i + 1];
          const cxA = startX + i * (tileW + gap) + a.ox;
          const cxB = startX + (i + 1) * (tileW + gap) + b.ox;
          const overlap = minCenterDist - (cxB - cxA);
          if (overlap > 0) {
            a.ox -= overlap * 0.5;
            b.ox += overlap * 0.5;
            const relV = a.vx - b.vx;
            if (relV > 0) {
              const j = relV * 0.78;
              a.vx -= j;
              b.vx += j;
              a.va -= j / (tileW * 2.5);
              b.va += j / (tileW * 2.5);
              a.impactGlow = Math.min(1, a.impactGlow + 0.3);
              b.impactGlow = Math.min(1, b.impactGlow + 0.4);
            }
          }
        }
      }
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const phase = Math.min(1, elapsed / SPLASH_DURATION_SEC);
      const pct = Math.min(100, Math.round(phase * 100));
      if (pct !== lastReportedPct) {
        lastReportedPct = pct;
        setProgress(pct);
      }

      stepPhysics(dt);

      const isDark = isDarkRef.current;

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Stage Background
      ctx.fillStyle = isDark ? "#090B10" : "#F8F9FB";
      ctx.fillRect(0, 0, width, height);

      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.42,
        20 * sc,
        width * 0.5,
        height * 0.5,
        width * 0.65
      );
      if (isDark) {
        bgGrad.addColorStop(0, "rgba(30, 41, 59, 0.32)");
        bgGrad.addColorStop(1, "rgba(9, 11, 16, 0)");
      } else {
        bgGrad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
        bgGrad.addColorStop(1, "rgba(241, 245, 249, 0.52)");
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Soft Architectural Floor Band & Hairline Baseline
      const floorGrad = ctx.createLinearGradient(0, groundY, 0, groundY + 46 * sc);
      if (isDark) {
        floorGrad.addColorStop(0, "rgba(56, 189, 248, 0.055)");
        floorGrad.addColorStop(0.35, "rgba(148, 163, 184, 0.015)");
        floorGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      } else {
        floorGrad.addColorStop(0, "rgba(15, 23, 42, 0.045)");
        floorGrad.addColorStop(0.35, "rgba(15, 23, 42, 0.014)");
        floorGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      }
      ctx.fillStyle = floorGrad;
      ctx.fillRect(railL, groundY, railR - railL, 46 * sc);

      const lineGrad = ctx.createLinearGradient(railL, groundY, railR, groundY);
      const lineColor = isDark
        ? "rgba(226, 232, 240, 0.16)"
        : "rgba(15, 23, 42, 0.16)";
      lineGrad.addColorStop(0, "rgba(15, 23, 42, 0)");
      lineGrad.addColorStop(0.1, lineColor);
      lineGrad.addColorStop(0.9, lineColor);
      lineGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = Math.max(1, 1.15 * sc);
      ctx.beginPath();
      ctx.moveTo(railL, groundY);
      ctx.lineTo(railR, groundY);
      ctx.stroke();

      // Compute composite state for each tile
      const blocks = LETTERS.map((char, i) => {
        const auto = evalAutoBlock(i, phase, sc);
        const pState = physics[i];

        const lift = Math.max(0, auto.lift - pState.oy);
        const cx = startX + i * (tileW + gap) + auto.xNudge + pState.ox;
        const angle = Math.max(-0.45, Math.min(0.45, auto.angle + pState.oa));
        const pStretch = Math.min(0.12, Math.abs(pState.vy) / (1200 * sc));
        const sx = auto.sx * (1 - 0.5 * pStretch);
        const sy = auto.sy * (1 + 0.65 * pStretch);
        const impact = Math.min(1, Math.max(auto.impact, pState.impactGlow));

        return { char, i, cx, lift, sx, sy, angle, impact };
      });

      // 3. Ground Contact Shadows & Cold-Blue Landing Glints
      for (const b of blocks) {
        const heightFactor = 1 / (1 + b.lift / (90 * sc));
        const shadowW = tileW * (0.48 + 0.08 * heightFactor) * b.sx;
        const shadowH = (4.2 + 2.5 * (1 - heightFactor)) * sc;
        const shadowAlpha = (isDark ? 0.45 : 0.22) * heightFactor * heightFactor;

        ctx.save();
        ctx.translate(b.cx, groundY + 1.5 * sc);
        ctx.scale(1, shadowH / Math.max(1, shadowW));
        const sGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, shadowW);
        const sRgb = isDark ? "0, 0, 0" : "15, 23, 42";
        sGrad.addColorStop(0, `rgba(${sRgb}, ${shadowAlpha})`);
        sGrad.addColorStop(0.65, `rgba(${sRgb}, ${shadowAlpha * 0.35})`);
        sGrad.addColorStop(1, `rgba(${sRgb}, 0)`);
        ctx.fillStyle = sGrad;
        ctx.beginPath();
        ctx.arc(0, 0, shadowW, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Cold-blue contact glint on floor impact
        if (b.impact > 0.04 && b.lift < 16 * sc) {
          const glintW = tileW * (0.55 + (1 - b.impact) * 0.45);
          const gGrad = ctx.createLinearGradient(
            b.cx - glintW * 0.5,
            groundY,
            b.cx + glintW * 0.5,
            groundY
          );
          gGrad.addColorStop(0, "rgba(56, 189, 248, 0)");
          gGrad.addColorStop(
            0.5,
            `rgba(${isDark ? "56, 189, 248" : "37, 99, 235"}, ${(
              0.85 * b.impact
            ).toFixed(3)})`
          );
          gGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
          ctx.strokeStyle = gGrad;
          ctx.lineWidth = Math.max(1.5, 2.0 * sc);
          ctx.beginPath();
          ctx.moveTo(b.cx - glintW * 0.5, groundY);
          ctx.lineTo(b.cx + glintW * 0.5, groundY);
          ctx.stroke();
        }
      }

      // 4. Sculptural Charcoal Letter Tiles (anchored bottom-center on groundY)
      const x0 = -tileW * 0.5;
      const y0 = -tileH;

      for (const b of blocks) {
        ctx.save();
        ctx.translate(b.cx, groundY - b.lift);
        ctx.rotate(b.angle);
        ctx.scale(b.sx, b.sy);

        // Ambient drop shadow + body gradient
        ctx.save();
        const shadowBoost = Math.min(1, b.lift / (60 * sc));
        ctx.shadowColor = isDark
          ? `rgba(0, 0, 0, ${(0.42 + 0.16 * shadowBoost).toFixed(3)})`
          : `rgba(15, 23, 42, ${(0.12 + 0.06 * shadowBoost).toFixed(3)})`;
        ctx.shadowBlur = (12 + b.lift * 0.18) * sc;
        ctx.shadowOffsetY = (6 + b.lift * 0.12) * sc;

        const bodyGrad = ctx.createLinearGradient(0, y0, 0, 0);
        if (isDark) {
          bodyGrad.addColorStop(0, "#232B3D");
          bodyGrad.addColorStop(0.2, "#151A26");
          bodyGrad.addColorStop(1, "#0C0F17");
        } else {
          bodyGrad.addColorStop(0, "#1C2230");
          bodyGrad.addColorStop(0.18, "#11141C");
          bodyGrad.addColorStop(1, "#0B0D13");
        }

        drawRoundedRect(ctx, x0, y0, tileW, tileH, tileR);
        ctx.fillStyle = bodyGrad;
        ctx.fill();
        ctx.restore();

        // Clipped interior bevel sheens & bottom cold-blue reflection
        ctx.save();
        drawRoundedRect(ctx, x0, y0, tileW, tileH, tileR);
        ctx.clip();

        // Top chamfer sheen (top 38%)
        const sheenGrad = ctx.createLinearGradient(0, y0, 0, y0 + tileH * 0.38);
        sheenGrad.addColorStop(
          0,
          `rgba(224, 242, 254, ${(0.14 + 0.16 * b.impact).toFixed(3)})`
        );
        sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(x0, y0, tileW, tileH * 0.38);

        // Cold-blue landing reflection (bottom 35%)
        if (b.impact > 0.03) {
          const refY = -tileH * 0.35;
          const refGrad = ctx.createLinearGradient(0, refY, 0, 0);
          refGrad.addColorStop(0, "rgba(56, 189, 248, 0)");
          refGrad.addColorStop(
            1,
            `rgba(56, 189, 248, ${(0.28 * b.impact).toFixed(3)})`
          );
          ctx.fillStyle = refGrad;
          ctx.fillRect(x0, refY, tileW, tileH * 0.35);
        }
        ctx.restore();

        // 1px Specular Rim Border
        drawRoundedRect(ctx, x0, y0, tileW, tileH, tileR);
        ctx.lineWidth = Math.max(1, 1.1 * sc);
        ctx.strokeStyle =
          b.impact > 0.15
            ? `rgba(56, 189, 248, ${(0.25 + 0.55 * b.impact).toFixed(3)})`
            : isDark
              ? "rgba(255, 255, 255, 0.16)"
              : "rgba(255, 255, 255, 0.12)";
        ctx.stroke();

        // Top-left index (01–06)
        ctx.font = `500 ${Math.max(6.8, 7.2 * sc)}px 'JetBrains Mono', 'SF Mono', ui-monospace, Menlo, monospace`;
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillStyle =
          b.impact > 0.25 ? "#38BDF8" : "rgba(148, 163, 184, 0.56)";
        ctx.fillText(
          String(b.i + 1).padStart(2, "0"),
          x0 + 8 * sc,
          y0 + 7 * sc
        );

        // Top-right status dot
        ctx.beginPath();
        ctx.arc(
          x0 + tileW - 9 * sc,
          y0 + 10.5 * sc,
          1.8 * sc,
          0,
          Math.PI * 2
        );
        ctx.fillStyle =
          b.impact > 0.15 || b.lift > 8 * sc
            ? "#38BDF8"
            : "rgba(148, 163, 184, 0.28)";
        ctx.fill();

        // Main bold sculptural glyph (H E L L O !)
        ctx.font = `700 ${40 * sc}px 'Inter', 'Helvetica Neue', -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#F8FAFC";
        ctx.fillText(b.char, 0, -tileH * 0.47);

        ctx.restore();
      }

      ctx.restore();

      if (phase >= 1) {
        finishSplash();
        return;
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      if (failsafeTimerRef.current) clearTimeout(failsafeTimerRef.current);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    };
  }, [finishSplash]);

  return (
    <div
      role="progressbar"
      aria-valuenow={progress}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Loading portfolio"
      className={`fixed inset-0 z-[1000] h-dvh w-full overflow-hidden bg-[#F8F9FB] dark:bg-[#090B10] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        fadingOut ? "opacity-0 scale-[1.02] pointer-events-none" : "opacity-100 scale-100"
      }`}
    >
      {reducedMotion ? (
        <div className="flex h-full w-full flex-col items-center justify-center px-6">
          <div className="flex items-center gap-2 sm:gap-3">
            {LETTERS.map((char, idx) => (
              <div
                key={`${char}-${idx}`}
                className="relative flex h-16 w-14 sm:h-20 sm:w-[72px] items-center justify-center rounded-2xl border border-white/15 bg-gradient-to-b from-[#1C2230] via-[#11141C] to-[#0B0D13] shadow-xl"
              >
                <span className="absolute left-2 top-1.5 font-mono text-[9px] text-slate-400/60">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <span className="absolute right-2 top-2 size-1 rounded-full bg-sky-400/70" />
                <span className="text-3xl sm:text-4xl font-bold text-slate-50">
                  {char}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="block h-full w-full cursor-grab active:cursor-grabbing touch-none"
        />
      )}

      {/* Minimal Monospace Footer Hint */}
      <div className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 z-10 flex items-center gap-3 text-xs font-mono tracking-widest text-slate-500 dark:text-slate-400">
        <span className="tabular-nums">{String(progress).padStart(2, "0")}%</span>
        <span aria-hidden="true" className="opacity-40">
          ·
        </span>
        <span>imamgg-dev</span>
      </div>
    </div>
  );
};

export default Preloader;
