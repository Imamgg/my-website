"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import Image from "next/image";
import {
  LiquidCarouselEngine,
  type LiquidCarouselItem,
} from "./liquidCarouselEngine";
import { prefersReducedMotion } from "@/lib/reducedMotion";

interface LiquidCarouselProps {
  items: LiquidCarouselItem[];
}

function OdometerDigit({ digit }: { digit: number }) {
  return (
    <span
      className="inline-block h-[1.25em] overflow-hidden align-top leading-[1.25em]"
      aria-hidden="true"
    >
      <span
        className="flex flex-col transition-transform duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
        style={{ transform: `translateY(-${digit * 10}%)` }}
      >
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <span key={n} className="block h-[1.25em] leading-[1.25em]">
            {n}
          </span>
        ))}
      </span>
    </span>
  );
}

const LiquidCarousel = ({ items }: LiquidCarouselProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<LiquidCarouselEngine | null>(null);
  const fallbackScrollerRef = useRef<HTMLDivElement>(null);

  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const [activeIndex, setActiveIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [cursorMode, setCursorMode] = useState<
    "grab" | "grabbing" | "zoom-in" | "zoom-out"
  >("grab");
  const [useFallback, setUseFallback] = useState(false);

  const activeItem = items[activeIndex] ?? items[0];

  // Initialize WebGL2 engine (unless reduced motion or unsupported)
  useEffect(() => {
    if (prefersReducedMotion()) {
      setUseFallback(true);
      return;
    }

    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || !items.length) return;

    const engine = new LiquidCarouselEngine(
      canvas,
      items,
      {
        onActiveChange: (idx) => setActiveIndex(idx),
        onZoomChange: (zoomed) => setIsZoomed(zoomed),
        onLiftChange: (lift) => {
          container.style.setProperty("--gallery-lift", lift.toFixed(4));
        },
        onHoverCursorChange: (cursor) => setCursorMode(cursor),
        onReadyChange: (supported) => {
          if (!supported) setUseFallback(true);
        },
      },
      document.documentElement.classList.contains("dark")
    );

    engineRef.current = engine;

    const resizeObserver = new ResizeObserver(() => {
      engine.resize();
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        engine.setVisible(entry.isIntersecting);
      },
      { threshold: 0.15 }
    );
    intersectionObserver.observe(container);

    const onPointerDown = (e: PointerEvent) => {
      if (canvas.setPointerCapture) {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // ignore if capture unavailable
        }
      }
      engine.handlePointerDown(e);
    };
    const onPointerMove = (e: PointerEvent) => engine.handlePointerMove(e);
    const onPointerUp = (e: PointerEvent) => engine.handlePointerUp(e);
    const onPointerLeave = () => engine.handlePointerLeave();
    const onWheel = (e: WheelEvent) => engine.handleWheel(e);

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerLeave);
    canvas.addEventListener("pointerleave", onPointerLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerLeave);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("wheel", onWheel);
      engine.destroy();
      engineRef.current = null;
    };
  }, [items]);

  // Keep engine synced with Light/Dark theme toggle
  useEffect(() => {
    engineRef.current?.setTheme(isDark);
  }, [isDark]);

  // Fallback scroller active index tracking (reduced motion / no WebGL2)
  useEffect(() => {
    if (!useFallback) return;
    const scroller = fallbackScrollerRef.current;
    if (!scroller) return;

    const handleScroll = () => {
      const cards = Array.from(
        scroller.querySelectorAll<HTMLElement>(".fallback-gallery-card")
      );
      if (!cards.length) return;
      const center = scroller.scrollLeft + scroller.clientWidth / 2;
      let closest = 0;
      let minDist = Infinity;
      cards.forEach((card, i) => {
        const dist = Math.abs(card.offsetLeft + card.offsetWidth / 2 - center);
        if (dist < minDist) {
          minDist = dist;
          closest = i;
        }
      });
      setActiveIndex(closest);
    };

    scroller.addEventListener("scroll", handleScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", handleScroll);
  }, [useFallback]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const engine = engineRef.current;
    if (!engine) return;

    switch (e.key) {
      case "ArrowRight":
      case "ArrowDown":
        e.preventDefault();
        engine.step(1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        e.preventDefault();
        engine.step(-1);
        break;
      case "Home":
        e.preventDefault();
        engine.goToIndex(0);
        break;
      case "End":
        e.preventDefault();
        engine.goToIndex(items.length - 1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        engine.toggleZoom();
        break;
      case "Escape":
        if (isZoomed) {
          e.preventDefault();
          engine.exitZoom();
        }
        break;
    }
  };

  const cursorClass =
    cursorMode === "grabbing"
      ? "cursor-grabbing"
      : cursorMode === "zoom-in"
      ? "cursor-zoom-in"
      : cursorMode === "zoom-out"
      ? "cursor-zoom-out"
      : "cursor-grab";

  const currentStr = String(activeIndex + 1).padStart(2, "0");
  const totalStr = String(items.length).padStart(2, "0");

  if (useFallback) {
    return (
      <div className="w-full">
        <div
          ref={fallbackScrollerRef}
          className="flex gap-5 overflow-x-auto snap-x snap-mandatory px-6 md:px-16 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item) => (
            <div
              key={item.id}
              className="fallback-gallery-card shrink-0 w-[82vw] sm:w-[420px] snap-center"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[18px] border border-border/70 bg-card shadow-md">
                <Image
                  src={item.image}
                  alt={item.title}
                  fill
                  sizes="(max-width: 640px) 82vw, 420px"
                  className="object-cover"
                />
              </div>
            </div>
          ))}
        </div>

        {activeItem && (
          <div className="mx-auto mt-4 max-w-xl px-6 text-center">
            <p className="hidden md:block text-[15px] font-medium text-foreground line-clamp-1">
              {activeItem.title}
            </p>
            <p className="text-[15px] font-medium text-foreground/85 md:mt-0.5 md:text-sm md:font-normal md:text-muted-foreground line-clamp-1">
              {activeItem.subtitle}
            </p>
            <p className="mt-2 text-xs font-mono tabular-nums text-muted-foreground/70">
              {currentStr} / {totalStr}
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Visual gallery carousel"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onFocus={() => engineRef.current?.setFocused(true)}
      onBlur={() => engineRef.current?.setFocused(false)}
      style={{ "--gallery-lift": "1" } as React.CSSProperties}
      className="relative w-full h-[540px] md:h-[640px] select-none outline-none focus-visible:ring-2 focus-visible:ring-brand/60 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
    >
      {/* WebGL2 S-Curve Liquid Lens Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`block h-full w-full touch-pan-y ${cursorClass}`}
      />

      {/* Dynamic Caption + Odometer Reel Counter */}
      {activeItem && (
        <div
          aria-hidden="true"
          style={{
            top: "calc(50% + 27.5% * var(--gallery-lift, 1) + 22px)",
          }}
          className="pointer-events-none absolute left-1/2 w-[min(90vw,540px)] -translate-x-1/2 text-center transition-[opacity] duration-300"
        >
          <div
            key={activeItem.id}
            className="gallery-caption-enter"
          >
            <p className="hidden md:block text-[15px] font-medium leading-[1.35] text-foreground line-clamp-1">
              {activeItem.title}
            </p>
            <p className="text-[15px] font-medium leading-[1.35] text-foreground/85 md:mt-0.5 md:text-[14px] md:font-normal md:text-foreground/60 line-clamp-1">
              {activeItem.subtitle}
            </p>
          </div>

          <div
            className={`mt-2 inline-flex items-center justify-center gap-1 text-[12px] font-mono tabular-nums text-foreground/50 transition-all duration-300 ${
              isZoomed
                ? "opacity-0 -translate-y-1"
                : "opacity-100 translate-y-0"
            }`}
          >
            <span className="inline-flex">
              <OdometerDigit digit={Number(currentStr[0])} />
              <OdometerDigit digit={Number(currentStr[1])} />
            </span>
            <span className="mx-0.5">/</span>
            <span>{totalStr}</span>
          </div>
        </div>
      )}

      {/* Screen-reader live region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {activeItem
          ? `${currentStr} of ${totalStr}: ${activeItem.title} — ${activeItem.subtitle}${
              isZoomed ? " (zoomed in, press Escape to exit)" : ""
            }`
          : ""}
      </div>
    </div>
  );
};

export default LiquidCarousel;
