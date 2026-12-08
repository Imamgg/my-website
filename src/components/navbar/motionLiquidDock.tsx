"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Briefcase,
  ChevronDown,
  FolderOpen,
  Home,
  Mail,
  Sparkles,
  User,
} from "lucide-react";
import { prefersReducedMotion } from "@/lib/reducedMotion";
import { GlassButton } from "@/components/liquid-glass";
import ThemeToggle from "./themeToggle";
import {
  MotionLiquidDockEngine,
  type DockIconKind,
  type DockSlot,
} from "./motionLiquidDockEngine";

interface DockActionItem extends DockSlot {
  target: string; // "#section"
}

const PAD = 28; // Must match engine.pad
const TRAY_W = 58;
const TRAY_H = 308; // 6 crisp vertical slots

function FallbackIcon({ kind }: { kind: DockIconKind }) {
  switch (kind) {
    case "home":
      return <Home size={18} />;
    case "about":
      return <User size={18} />;
    case "projects":
      return <FolderOpen size={18} />;
    case "gallery":
      return <Sparkles size={18} />;
    case "experience":
      return <Briefcase size={18} />;
    case "contact":
      return <Mail size={18} />;
    default:
      return null;
  }
}

export default function MotionLiquidDock() {
  const router = useRouter();
  const pathname = usePathname();
  const { resolvedTheme } = useTheme();

  const [mounted, setMounted] = useState(false);
  // Default open on Desktop (>= 768px), collapsed on Mobile (< 768px)
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [activeTarget, setActiveTarget] = useState<string>("#hero");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [useFallback, setUseFallback] = useState(false);
  const [scroll, setScroll] = useState<LocomotiveScroll | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<MotionLiquidDockEngine | null>(null);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setIsExpanded(false);
    }
  }, []);

  const isDark = mounted ? resolvedTheme === "dark" : false;

  const items = useMemo<DockActionItem[]>(
    () => [
      { id: "home", label: "Home", icon: "home", target: "#hero" },
      { id: "about", label: "About", icon: "about", target: "#about" },
      { id: "projects", label: "Projects", icon: "projects", target: "#projects" },
      { id: "gallery", label: "Gallery", icon: "gallery", target: "#gallery" },
      {
        id: "experience",
        label: "Experience",
        icon: "experience",
        target: "#experience",
      },
      { id: "contact", label: "Contact", icon: "contact", target: "#contact" },
    ],
    []
  );

  const activeIndex = useMemo(() => {
    const idx = items.findIndex((item) => item.target === activeTarget);
    return idx >= 0 ? idx : 0;
  }, [items, activeTarget]);

  useEffect(() => {
    import("locomotive-scroll").then((mod) => {
      setScroll(new mod.default());
    });
  }, []);

  useEffect(() => {
    if (pathname !== "/") {
      setActiveTarget("#hero");
      return;
    }

    const sectionIds = [
      "#hero",
      "#about",
      "#projects",
      "#gallery",
      "#experience",
      "#contact",
    ];

    const updateActive = () => {
      const markerY = window.innerHeight * 0.35;
      let current = "#hero";
      for (const id of sectionIds) {
        const el = document.querySelector(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= markerY) {
          current = id;
        }
      }
      setActiveTarget(current);
    };

    updateActive();
    window.addEventListener("scroll", updateActive, { passive: true });
    return () => window.removeEventListener("scroll", updateActive);
  }, [pathname]);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setUseFallback(true);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new MotionLiquidDockEngine(
      canvas,
      items,
      document.documentElement.classList.contains("dark"),
      activeIndex,
      (supported) => {
        if (!supported) setUseFallback(true);
      }
    );
    engineRef.current = engine;

    const ro = new ResizeObserver(() => engine.resize());
    ro.observe(canvas);

    return () => {
      ro.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setConfig(items, isDark, activeIndex);
  }, [items, isDark, activeIndex]);

  const handleAction = (item: DockActionItem) => {
    engineRef.current?.triggerPress();

    // Auto-collapse after clicking a menu item on Mobile only; keep open on Desktop
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setIsExpanded(false);
    }

    if (pathname !== "/") {
      sessionStorage.setItem("scrollTarget", item.target);
      router.push("/");
      return;
    }

    setActiveTarget(item.target);
    if (scroll) {
      scroll.scrollTo(item.target, {
        duration: prefersReducedMotion() ? 0 : 1.1,
      });
    } else {
      document.querySelector(item.target)?.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isExpanded) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    engineRef.current?.setPointerY(e.clientY - rect.top);
  };

  const handlePointerLeave = () => {
    setHoveredIdx(null);
    engineRef.current?.setPointerY(null);
  };

  return (
    <div
      role="navigation"
      aria-label="Motion liquid dock navigation"
      className="pointer-events-auto fixed right-3 md:right-5 top-1/2 -translate-y-1/2 z-[999] flex flex-col items-center gap-2.5 select-none"
    >
      {/* Top Circular Liquid Glass Collapse/Expand Toggle Button */}
      <GlassButton
        material="clear"
        pull={false}
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        aria-label={isExpanded ? "Collapse navigation dock" : "Expand navigation dock"}
        className="size-10 p-0 rounded-full"
      >
        <span
          className={`inline-flex items-center justify-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isExpanded ? "rotate-180" : "rotate-0"
          }`}
        >
          <ChevronDown size={18} />
        </span>
      </GlassButton>

      {/* Collapsible Vertical Dock (6 sections) */}
      {useFallback ? (
        <div
          className={`transition-[max-height,opacity,transform] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden ${
            isExpanded
              ? "max-h-[340px] opacity-100 scale-100 pointer-events-auto"
              : "max-h-0 opacity-0 scale-90 pointer-events-none"
          }`}
        >
          <div className="flex flex-col items-center gap-1 rounded-full border border-border/80 bg-background/80 px-1.5 py-2.5 shadow-xl backdrop-blur-xl">
            {items.map((item, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  tabIndex={isExpanded ? 0 : -1}
                  onClick={() => handleAction(item)}
                  aria-label={item.label}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex size-10 items-center justify-center rounded-full transition-colors cursor-pointer ${
                    isActive
                      ? "bg-brand/15 text-brand"
                      : "text-foreground/75 hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <FallbackIcon kind={item.icon} />
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="relative flex items-center justify-center transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: `${TRAY_W}px`,
            height: isExpanded ? `${TRAY_H}px` : "0px",
          }}
        >
          <div
            className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[opacity,transform] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isExpanded
                ? "opacity-100 scale-100 pointer-events-auto"
                : "opacity-0 scale-75 pointer-events-none"
            }`}
            style={{
              width: `${TRAY_W + PAD * 2}px`,
              height: `${TRAY_H + PAD * 2}px`,
            }}
          >
            {/* Real page backdrop blur aligned precisely with the vertical dock capsule */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute rounded-full backdrop-blur-xl backdrop-saturate-150 shadow-[0_14px_40px_rgba(0,0,0,0.12)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.52)]"
              style={{
                inset: `${PAD}px`,
              }}
            />

            {/* WebGL2 Vertical Convex Refraction & Chromatic Dispersion Canvas */}
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 block h-full w-full"
            />

            {/* Semantic Interactive Button Hit Targets */}
            <div
              className="absolute flex flex-col items-center"
              style={{
                inset: `${PAD}px`,
                paddingBlock: "10px",
              }}
            >
              {items.map((item, idx) => {
                const isActive = idx === activeIndex;
                const isHovered = hoveredIdx === idx;

                return (
                  <div
                    key={item.id}
                    className="relative flex flex-1 w-full items-center justify-center"
                  >
                    {/* Floating tooltip pill to the left of the hovered item */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute right-full mr-3.5 top-1/2 -translate-y-1/2 rounded-full border border-border/80 bg-background/90 px-3 py-1 text-[11px] font-medium tracking-wide text-foreground shadow-md backdrop-blur-md whitespace-nowrap transition-all duration-200 ${
                        isHovered && isExpanded
                          ? "opacity-100 translate-x-0"
                          : "opacity-0 translate-x-1.5"
                      }`}
                    >
                      {item.label}
                    </span>

                    <button
                      type="button"
                      tabIndex={isExpanded ? 0 : -1}
                      onClick={() => handleAction(item)}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() =>
                        setHoveredIdx((prev) => (prev === idx ? null : prev))
                      }
                      onFocus={() => {
                        setHoveredIdx(idx);
                        const canvas = canvasRef.current;
                        if (!canvas) return;
                        const cRect = canvas.getBoundingClientRect();
                        const usableH = cRect.height - PAD * 2;
                        const innerPad = Math.min(14, usableH * 0.035);
                        const step = (usableH - innerPad * 2) / items.length;
                        engineRef.current?.setPointerY(
                          PAD + innerPad + step * (idx + 0.5)
                        );
                      }}
                      onBlur={() => {
                        setHoveredIdx((prev) => (prev === idx ? null : prev));
                        engineRef.current?.setPointerY(null);
                      }}
                      aria-label={item.label}
                      aria-current={isActive ? "page" : undefined}
                      className="h-full w-full rounded-full bg-transparent cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-brand/80"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Separate Circular Liquid Glass Theme Toggle */}
      <ThemeToggle />
    </div>
  );
}
