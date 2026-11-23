import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LandingNavbar } from "../components/landing/LandingNavbar";
import { DocsHero } from "../components/docs/DocsHero";
import { DocsGettingStarted } from "../components/docs/DocsGettingStarted";
import { DocsConcepts } from "../components/docs/DocsConcepts";
import { DocsByok } from "../components/docs/DocsByok";
import { DocsFaq } from "../components/docs/DocsFaq";
import { DocsReference } from "../components/docs/DocsReference";
import { DocsCta } from "../components/docs/DocsCta";

const sectionLinks = [
  { label: "Quickstart", id: "quickstart" },
  { label: "What Sara does", id: "concepts" },
  { label: "Keys & privacy", id: "security" },
  { label: "API reference", id: "reference" },
  { label: "FAQ", id: "faq" },
];

interface SectionNavigationProps {
  onSelect: (id: string) => void;
  layout: "horizontal" | "vertical";
  activeId: string;
}

const SectionNavigation: React.FC<SectionNavigationProps> = ({ onSelect, layout, activeId }) => (
  <nav
    aria-label="Documentation sections"
    className={
      layout === "horizontal"
        ? "mb-7 -mx-5 flex flex-wrap justify-center gap-2 border-y border-neutral-200 bg-neutral-50/70 px-5 py-3 text-[13px] font-medium sm:-mx-8 sm:px-8 lg:hidden"
        : "hidden space-y-1 text-[13px] font-medium lg:block"
    }
  >
    {sectionLinks.map((link) => (
      <button
        key={link.id}
        type="button"
        onClick={() => onSelect(link.id)}
        aria-current={activeId === link.id ? "location" : undefined}
        className={
          layout === "horizontal"
            ? `relative whitespace-nowrap cursor-pointer rounded-full border px-3.5 py-2 text-left text-[14px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-purple ${activeId === link.id ? "border-brand-purple/20 bg-brand-blue-light text-brand-purple" : "border-transparent text-neutral-500 hover:border-neutral-200 hover:bg-white hover:text-neutral-900"}`
            : `relative block w-full cursor-pointer border-l-2 py-2 pl-3 text-left text-[14px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-purple ${activeId === link.id ? "-ml-px border-brand-purple text-neutral-950" : "border-transparent text-neutral-500 hover:text-neutral-900"}`
        }
      >
        {link.label}
      </button>
    ))}
  </nav>
);

export const DocsPage: React.FC = () => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeSection, setActiveSection] = useState(sectionLinks[0].id);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const targets = sectionLinks
      .map(({ id }) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { root, rootMargin: "-18% 0px -68% 0px", threshold: 0 },
    );
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  const scrollToSection = useCallback((id: string) => {
    const container = containerRef.current;
    const target = document.getElementById(id);

    if (container && target) {
      const top = target.getBoundingClientRect().top + container.scrollTop - 88;
      container.scrollTo({ top, behavior: "smooth" });
    }

    window.history.pushState(null, "", `#${id}`);
  }, []);

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash || !document.getElementById(hash)) return;

    const timeoutId = window.setTimeout(() => scrollToSection(hash), 120);
    return () => window.clearTimeout(timeoutId);
  }, [scrollToSection]);

  const handleStart = () => navigate("/chat");

  return (
    <div
      ref={containerRef}
      className="openedup-home h-dvh w-full overflow-y-auto overflow-x-hidden bg-white font-sans text-neutral-900 selection:bg-neutral-900 selection:text-white"
    >
      <LandingNavbar onGetStarted={handleStart} />

      <div className="mx-auto flex w-full max-w-[1120px] items-start gap-12 px-5 pt-24 pb-24 sm:px-8 sm:pt-28 lg:px-10">
        <aside className="hidden w-[184px] shrink-0 pt-1 lg:sticky lg:top-28 lg:block">
          <p className="mb-4 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500">In this guide</p>
          <SectionNavigation layout="vertical" onSelect={scrollToSection} activeId={activeSection} />
        </aside>

        <main className="min-w-0 w-full max-w-[740px] flex-1">
          <DocsHero />
          <SectionNavigation layout="horizontal" onSelect={scrollToSection} activeId={activeSection} />
          <DocsGettingStarted />
          <DocsConcepts />
          <DocsByok />
          <DocsReference />
          <DocsFaq />
          <DocsCta />
        </main>
      </div>
    </div>
  );
};

export default DocsPage;
