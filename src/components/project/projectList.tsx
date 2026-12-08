"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ExternalLink, Github, Lock, X } from "lucide-react";
import type { Project } from "@/data/projects";
import { prefersReducedMotion } from "@/lib/reducedMotion";
import { GlassBadge, GlassButton, GlassCard } from "@/components/liquid-glass";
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

interface ProjectListProps {
  projects: Project[];
}

const ProjectList = ({ projects }: ProjectListProps) => {
  const gridRef = useRef<HTMLDivElement>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);

  useEffect(() => {
    if (!gridRef.current || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const cards = gridRef.current?.querySelectorAll(".project-bento-card");
      if (!cards?.length) return;

      gsap.fromTo(
        cards,
        { opacity: 0, y: 36 },
        {
          opacity: 1,
          y: 0,
          duration: 0.7,
          stagger: 0.1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: gridRef.current,
            start: "top 85%",
            once: true,
          },
        }
      );
    }, gridRef);

    return () => ctx.revert();
  }, []);

  return (
    <>
      <div
        ref={gridRef}
        className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8"
      >
        {projects.map((project) => (
          <GlassCard
            key={project.title}
            className="project-bento-card group relative flex flex-col p-4 sm:p-5 rounded-[28px] transition-transform duration-500 hover:-translate-y-1"
          >
            {project.featured && (
              <GlassBadge className="absolute right-6 top-6 z-10 w-24 bg-brand text-white">
                Featured
              </GlassBadge>
            )}

            <button
              type="button"
              onClick={() => setSelectedProject(project)}
              className="flex h-full w-full flex-col text-left cursor-pointer focus-visible:outline-none"
              aria-label={`View details for ${project.title}`}
            >
              {/* Thumbnail */}
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-muted mb-5 border border-border/40">
                <Image
                  src={project.image}
                  alt={project.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/15 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
              </div>

              {/* Tags */}
              <div className="flex flex-wrap gap-2 mb-4">
                {project.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-foreground/10 bg-foreground/[0.04] px-3 py-1 text-xs font-medium opacity-75"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              {/* Title & Action Indicator */}
              <div className="mt-auto flex items-end justify-between gap-4 pt-1">
                <div className="min-w-0">
                  <h3 className="text-xl sm:text-2xl font-semibold tracking-tight leading-snug transition-colors duration-300 group-hover:text-brand">
                    {project.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-1 text-sm opacity-70">
                    {project.description}
                  </p>
                </div>

                <span
                  aria-hidden="true"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-all duration-300 group-hover:bg-brand group-hover:text-brand-foreground group-hover:scale-105"
                >
                  <ArrowRight
                    size={18}
                    className="transition-transform duration-300 group-hover:-rotate-45"
                  />
                </span>
              </div>
            </button>
          </GlassCard>
        ))}
      </div>

      {/* Liquid Glass Project Detail Dialog */}
      <GlassDialog
        open={selectedProject !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedProject(null);
        }}
      >
        <GlassDialogContent className="w-[min(42rem,calc(100%-2rem))] p-0 rounded-[32px]">
          {selectedProject && (
            <div className="relative flex flex-col">
              {/* Top-right Close */}
              <GlassDialogClose
                aria-label="Close project details"
                className="absolute right-4 top-4 z-10 h-10 w-10 p-0 bg-black/50 text-white hover:bg-black/70 backdrop-blur-md"
              >
                <X size={18} />
              </GlassDialogClose>

              {/* Full Preview Image */}
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-t-[32px] bg-muted">
                <Image
                  src={selectedProject.image}
                  alt={selectedProject.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 672px"
                  className="object-cover"
                />
              </div>

              {/* Details Body */}
              <div className="p-6 sm:p-8 flex flex-col gap-4">
                <div className="flex flex-wrap gap-2">
                  {selectedProject.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-current/12 bg-current/[0.05] px-3 py-1 text-xs font-medium opacity-80"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <GlassDialogTitle className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
                  {selectedProject.title}
                </GlassDialogTitle>

                <GlassDialogDescription className="mt-0 text-sm sm:text-base leading-relaxed opacity-75">
                  {selectedProject.description}
                </GlassDialogDescription>

                {/* Liquid Glass Action Buttons */}
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {selectedProject.demo && (
                    <GlassButton
                      asChild
                      material="tinted"
                      size="md"
                      className="bg-brand text-white"
                      icon={<ExternalLink />}
                      iconPosition="start"
                    >
                      <Link
                        href={selectedProject.demo}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Live Demo
                      </Link>
                    </GlassButton>
                  )}

                  {selectedProject.sourceCode && (
                    <GlassButton
                      asChild
                      material="clear"
                      size="md"
                      icon={<Github />}
                      iconPosition="start"
                    >
                      <Link
                        href={selectedProject.sourceCode}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Source Code
                      </Link>
                    </GlassButton>
                  )}

                  {!selectedProject.demo && !selectedProject.sourceCode && (
                    <span className="inline-flex items-center gap-2 rounded-full border border-current/15 bg-current/[0.05] px-4 py-2 text-xs font-medium opacity-75">
                      <Lock size={13} />
                      <span>Private / Showcase Only</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </GlassDialogContent>
      </GlassDialog>
    </>
  );
};

export default ProjectList;
