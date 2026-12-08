"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import Link from "next/link";
import { ExternalLink, X, ChevronLeft, ChevronRight } from "lucide-react";
import { certificates, Certificate } from "@/data/certificates";
import { prefersReducedMotion } from "@/lib/reducedMotion";
import { GlassButton, GlassCard } from "@/components/liquid-glass";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export default function CertificateGrid() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const selected: Certificate | null =
    selectedIndex !== null ? certificates[selectedIndex] ?? null : null;

  useEffect(() => {
    if (!containerRef.current || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const cards = containerRef.current?.querySelectorAll(".cert-card");

      cards?.forEach((card, i) => {
        gsap.fromTo(
          card,
          { opacity: 0, y: 40, scale: 0.96 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.6,
            ease: "power3.out",
            delay: i * 0.06,
            scrollTrigger: {
              trigger: card,
              start: "top 90%",
              once: true,
            },
          }
        );
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (selectedIndex === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % certificates.length
        );
      } else if (e.key === "ArrowLeft") {
        setSelectedIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + certificates.length) % certificates.length
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedIndex]);

  return (
    <>
      <div
        ref={containerRef}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
      >
        {certificates.map((cert, i) => (
          <GlassCard
            key={cert.image}
            className="cert-card h-full rounded-[24px] p-0 transition-transform duration-300 hover:-translate-y-1 group"
          >
            <button
              type="button"
              onClick={() => setSelectedIndex(i)}
              className="flex h-full w-full flex-col text-left cursor-pointer"
              aria-label={`Inspect certificate: ${cert.title}`}
            >
              {/* Image */}
              <div className="relative h-44 w-full overflow-hidden rounded-t-[24px] bg-muted">
                <Image
                  src={cert.image}
                  alt={cert.title}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                  priority={i < 3}
                />
              </div>

              <div className="p-4 flex flex-1 flex-col">
                <h3 className="text-sm font-semibold leading-snug mb-2 group-hover:text-brand transition-colors duration-300 line-clamp-2">
                  {cert.title}
                </h3>
                <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                  <p className="text-xs opacity-70 truncate">{cert.issuer}</p>
                  {cert.date && (
                    <span className="text-[11px] font-mono opacity-75 shrink-0 bg-current/[0.06] px-2 py-0.5 rounded-full">
                      {cert.date}
                    </span>
                  )}
                </div>
              </div>
            </button>
          </GlassCard>
        ))}
      </div>

      {/* Liquid Glass Certificate Lightbox Dialog */}
      <GlassDialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedIndex(null);
        }}
      >
        <GlassDialogContent className="w-[min(56rem,calc(100%-2rem))] p-0 rounded-[32px]">
          {selected && selectedIndex !== null && (
            <div className="flex flex-col">
              {/* Top Bar */}
              <div className="flex items-center justify-between gap-4 border-b border-current/10 px-5 py-3.5">
                <span className="text-xs font-mono tracking-widest opacity-65">
                  {String(selectedIndex + 1).padStart(2, "0")} /{" "}
                  {String(certificates.length).padStart(2, "0")}
                </span>

                <div className="flex items-center gap-2">
                  <GlassButton
                    material="clear"
                    size="sm"
                    pull={false}
                    className="size-9 p-0 rounded-full"
                    aria-label="Previous certificate"
                    onClick={() =>
                      setSelectedIndex(
                        (selectedIndex - 1 + certificates.length) %
                          certificates.length
                      )
                    }
                  >
                    <ChevronLeft size={17} />
                  </GlassButton>
                  <GlassButton
                    material="clear"
                    size="sm"
                    pull={false}
                    className="size-9 p-0 rounded-full"
                    aria-label="Next certificate"
                    onClick={() =>
                      setSelectedIndex((selectedIndex + 1) % certificates.length)
                    }
                  >
                    <ChevronRight size={17} />
                  </GlassButton>
                  <GlassDialogClose
                    aria-label="Close certificate preview"
                    className="h-9 w-9 p-0"
                  >
                    <X size={16} />
                  </GlassDialogClose>
                </div>
              </div>

              {/* Image */}
              <div className="relative w-full aspect-[16/10] bg-black/5 dark:bg-white/5">
                <Image
                  src={selected.image}
                  alt={selected.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 900px"
                  className="object-contain p-3 sm:p-5"
                  priority
                />
              </div>

              {/* Info Footer */}
              <div className="p-5 md:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-current/10">
                <div className="min-w-0">
                  <GlassDialogTitle className="text-base md:text-lg font-semibold leading-snug">
                    {selected.title}
                  </GlassDialogTitle>
                  <GlassDialogDescription className="mt-1 text-sm opacity-70">
                    {selected.issuer}
                    {selected.date && ` · ${selected.date}`}
                  </GlassDialogDescription>
                </div>

                {selected.credential && (
                  <GlassButton
                    asChild
                    material="tinted"
                    size="md"
                    className="bg-brand text-white shrink-0"
                    icon={<ExternalLink />}
                    iconPosition="start"
                  >
                    <Link
                      href={selected.credential}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Verify
                    </Link>
                  </GlassButton>
                )}
              </div>
            </div>
          )}
        </GlassDialogContent>
      </GlassDialog>
    </>
  );
}
