"use client";

import { useEffect, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import ProjectHeader from "./projectHeader";
import ProjectList from "./projectList";
import { projects } from "@/data/projects";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const INITIAL_VISIBLE_COUNT = 4;

const Projects = () => {
  const [showAll, setShowAll] = useState(false);
  const hasMore = projects.length > INITIAL_VISIBLE_COUNT;

  // Refresh downstream ScrollTriggers (Gallery pin & Experience progress) when grid height changes
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => cancelAnimationFrame(id);
  }, [showAll]);

  return (
    <section
      id="projects"
      className="relative w-full py-24 md:py-32 border-t border-border/50 bg-muted/30 dark:bg-background"
    >
      <div className="mx-auto max-w-6xl px-6">
        <ProjectHeader
          showAll={showAll}
          hasMore={hasMore}
          totalCount={projects.length}
          onToggleShowAll={() => setShowAll((prev) => !prev)}
        />
        <ProjectList
          projects={showAll ? projects : projects.slice(0, INITIAL_VISIBLE_COUNT)}
        />
      </div>
    </section>
  );
};

export default Projects;
