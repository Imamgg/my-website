"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Award } from "lucide-react";
import { certificates, galleryCertificates } from "@/data/certificates";
import LiquidCarousel from "./liquidCarousel";
import type { LiquidCarouselItem } from "./liquidCarouselEngine";
import { GlassButton } from "@/components/liquid-glass";

const Gallery = () => {
  const carouselItems = useMemo<LiquidCarouselItem[]>(
    () =>
      galleryCertificates.map((cert) => ({
        id: cert.image,
        image: cert.image,
        title: cert.title,
        subtitle: cert.date ? `${cert.issuer} · ${cert.date}` : cert.issuer,
      })),
    []
  );

  return (
    <section
      id="gallery"
      className="relative w-full py-24 md:py-32 border-t border-border/50 bg-background overflow-hidden"
    >
      {/* Header */}
      <div className="mx-auto w-full max-w-6xl px-6 mb-8 md:mb-10">
        <div className="flex items-center gap-2 mb-5">
          <Award size={15} className="text-brand" />
          <span className="text-xs md:text-sm text-muted-foreground font-mono tracking-wider">
            ~/gallery
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <h2 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-foreground leading-[1.05]">
              Visual{" "}
              <span className="italic font-semibold text-brand">Gallery</span>
            </h2>
            <p className="mt-4 max-w-lg text-sm md:text-base leading-relaxed text-muted-foreground">
              Curated certifications, technical milestones, and continuous
              learning highlights. Drag, swipe, or click any frame to inspect.
            </p>
          </div>

          <GlassButton
            asChild
            material="tinted"
            size="lg"
            className="self-start sm:self-auto bg-neutral-900 text-white dark:bg-white dark:text-neutral-950"
            icon={<ArrowRight />}
          >
            <Link href="/certificates">
              View All Certificates ({certificates.length})
            </Link>
          </GlassButton>
        </div>
      </div>

      {/* Full-bleed WebGL2 Liquid S-Curve Carousel */}
      <LiquidCarousel items={carouselItems} />
    </section>
  );
};

export default Gallery;
