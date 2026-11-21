import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePrefersReducedMotion } from "../../../app/hooks/usePrefersReducedMotion";
import { LandingNavbar } from "./landing/LandingNavbar";
import { SaraFooter } from "./landing/SaraFooter";
import { LandingLeftRail } from "./landing/LandingLeftRail";

export interface LandingViewProps {
  onGetStarted?: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({ onGetStarted }) => {
  const navigate = useNavigate();
  const reducedMotion = usePrefersReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState("top");
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = true;
      videoRef.current.defaultMuted = true;
      videoRef.current.play().catch(() => {});
    }
  }, []);

  const scrollToSection = useCallback(
    (id: string) => {
      const container = containerRef.current;
      if (!container) return;
      const target = container.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
      if (!target) return;

      requestAnimationFrame(() => {
        target.scrollIntoView({
          behavior: reducedMotion ? "auto" : "smooth",
          block: "start",
        });
      });
    },
    [reducedMotion]
  );

  // Scrollspy to update active section in the left rail
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const sectionIds = ["top", "what", "production", "questions", "writing"];
    const handleScrollSpy = () => {
      const scrollPos = container.scrollTop + 160;
      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const id = sectionIds[i];
        const el = container.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
        if (el) {
          const top = el.offsetTop;
          if (scrollPos >= top) {
            setActiveSection(id);
            break;
          }
        }
      }
    };

    container.addEventListener("scroll", handleScrollSpy, { passive: true });
    handleScrollSpy();
    return () => container.removeEventListener("scroll", handleScrollSpy);
  }, []);

  // Hash link resolver
  useEffect(() => {
    const scrollToHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (!hash) return;
      scrollToSection(hash);
    };

    scrollToHash();
    window.addEventListener("hashchange", scrollToHash);
    return () => window.removeEventListener("hashchange", scrollToHash);
  }, [scrollToSection]);

  const handleStart = useCallback(() => {
    if (onGetStarted) {
      onGetStarted();
    } else {
      navigate("/chat");
    }
  }, [navigate, onGetStarted]);

  const handleCopyPrompt = useCallback(() => {
    const prompt = "Summarize this document and answer my question using page citations.";

    const fallbackCopy = (text: string) => {
      const textArea = document.createElement("textarea");
      textArea.value = text;
      textArea.style.position = "fixed";
      textArea.style.opacity = "0";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        document.execCommand("copy");
      } catch {
        // Fallback catch
      }
      document.body.removeChild(textArea);
    };

    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(prompt).catch(() => {
        fallbackCopy(prompt);
      });
    } else {
      fallbackCopy(prompt);
    }

    setIsCopied(true);
    setTimeout(() => {
      setIsCopied(false);
    }, 2400);
  }, []);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setIsScrolled(e.currentTarget.scrollTop > 20);
  };

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="openedup-home h-dvh w-full overflow-y-auto overflow-x-hidden bg-white text-neutral-900 selection:bg-neutral-900 selection:text-white"
      style={{ scrollBehavior: reducedMotion ? "auto" : "smooth" }}
    >
      {/* Mobile Top Navbar (visible on mobile / tablet, hidden on desktop where left rail is present) */}
      <div className="lg:hidden">
        <LandingNavbar isScrolled={isScrolled} onGetStarted={handleStart} />
      </div>

      {/* Two-column home layout */}
      <div className="relative mx-auto flex w-full max-w-[956px] justify-center px-4 sm:px-6 lg:px-0 lg:grid lg:grid-cols-[208px_minmax(0,640px)] lg:gap-x-[108px] items-start">
      {/* Column divider */}
        <div
          aria-hidden="true"
          className="hidden lg:block pointer-events-none absolute inset-y-0 left-[264px] w-px bg-[#0b10151a]"
        />

        {/* Page navigation */}
        <LandingLeftRail
          activeSection={activeSection}
          onSectionClick={scrollToSection}
        />

        {/* Home content */}
        <main id="top" className="w-full max-w-[640px] pt-16 pb-24 select-none pointer-events-auto">
          {/* Hero Section */}
          <section className="relative w-full">
            <div className="flex flex-col items-start text-left">
              {/* Short product descriptor and route to the product details. */}
              <div className="mb-[36px] inline-flex items-center rounded-none bg-[#f4f4f6] py-[3px] pr-[3px] pl-[14px] gap-[14px] text-[13.5px] leading-[1.5]">
                <div className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0562ef] shrink-0" />
                  <span className="text-[#0b1015]/75 font-normal">AI for documents, decisions, and code</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/features")}
                  className="inline-flex h-8 items-center gap-1.5 rounded-none border border-[#dfdfdf] bg-white px-3 text-[13px] font-medium text-[#0b1015] hover:bg-neutral-50 transition-colors cursor-pointer"
                >
                  <span>Explore Sara</span>
                  <span className="text-[12px] text-[#0b1015]/60">↗</span>
                </button>
              </div>

              <h1
                className="text-[36px] sm:text-[42px] lg:text-[43px] font-normal tracking-[-0.03em] text-[#0b1015] leading-[1.12] antialiased [text-wrap:balance]"
                style={{ fontWeight: 400 }}
              >
                AI gives you answers. The rest of the work is still scattered.
              </h1>

              <p
                className="mt-[24px] text-[17px] sm:text-[19px] text-[#0b1015ad] tracking-[-0.008em] leading-[1.6] max-w-[32em] font-normal antialiased"
                style={{ fontWeight: 400 }}
              >
                Sources in PDFs. Ideas in chats. Plans in roadmaps. Outputs in files. Sara brings those pieces into one workspace, then helps you explore, organize, and continue the work.
              </p>

              <div className="mt-[32px] flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={handleStart}
                  className="relative inline-flex h-[46px] min-w-[218px] items-center gap-3.5 rounded-none bg-[#0562ef] p-[2px] pr-[14px] text-[12.5px] font-medium uppercase tracking-[0.06em] text-[#fffbf5] transition-transform active:scale-[0.985] cursor-pointer select-none"
                  style={{ fontFamily: 'var(--font-mono, "Geist Mono", monospace)' }}
                >
                  <span className="flex h-[40px] w-[40px] shrink-0 items-center justify-center bg-white text-[#0562ef]">
                    <img src="/logos/brand-logo.png" alt="Sara" className="h-4 w-4 object-contain" />
                  </span>
                  <span className="flex-1 text-center font-medium">TRY SARA</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("what")}
                  className="relative inline-flex h-[46px] items-center justify-center gap-3 rounded-none bg-[#0562ef12] px-[14px] py-[1px] text-[12.5px] font-medium uppercase tracking-[0.06em] text-[#0b1015] hover:bg-[#0562ef1c] transition-colors cursor-pointer select-none"
                  style={{ fontFamily: 'var(--font-mono, "Geist Mono", monospace)' }}
                >
                  <span>SEE WHAT SARA DOES</span>
                </button>
              </div>

              {/* Monospace Prompt Setup Bar */}
              <button
                type="button"
                onClick={handleCopyPrompt}
                title="Click to copy quickstart prompt for Sara"
                aria-label="Copy a prompt to summarize a document with source citations"
                className={`mt-[16px] flex h-[36px] w-full max-w-[460px] items-center justify-between rounded-none px-3.5 text-[11.5px] font-medium uppercase tracking-[0.06em] select-none cursor-pointer border-none transition-all duration-150 ${
                  isCopied
                    ? "bg-[#0b1015] text-white"
                    : "bg-[#f4f4f6] text-[#0b1015ad] hover:bg-[#ececf0] active:scale-[0.99]"
                }`}
                style={{ fontFamily: 'var(--font-mono, "Geist Mono", monospace)' }}
              >
                <span className="flex items-center gap-2">
                  <span className={isCopied ? "text-[#00c763]" : "text-[#0562ef]"}>
                    {isCopied ? "✓" : "›"}
                  </span>
                  <span>{isCopied ? "PROMPT COPIED TO CLIPBOARD" : "TRY A DOCUMENT QUESTION"}</span>
                </span>
                <span className={`text-[10.5px] ${isCopied ? "text-neutral-300 font-semibold" : "text-[#0b101566]"}`}>
                  {isCopied ? "PASTE IN CHAT" : "WITH PAGE CITATIONS"}
                </span>
              </button>

              <p className="mt-6 text-[13px] leading-6 text-[#0b1015ad]">
                Use a supported model provider with your own key. Saved keys are encrypted at rest and decrypted only for outbound requests.
              </p>

              {/* Product video */}
              <figure className="mt-[56px] mb-[48px] overflow-hidden rounded-none bg-[#0562ef] aspect-[16/9] sm:aspect-[2.4] w-full relative" style={{ outline: '1px solid rgba(0,0,0,0.1)', outlineOffset: '-1px' }}>
                <video
                  ref={videoRef}
                  autoPlay
                  loop
                  muted
                  playsInline
                  poster="/videos/hero-poster.jpg"
                  className="h-full w-full object-cover"
                >
                  <source src="/videos/hero-bg.mp4" type="video/mp4" />
                </video>
                {/* Brand tint */}
                <div className="absolute inset-0 bg-[#0562ef] mix-blend-multiply opacity-55 pointer-events-none" />
              </figure>

              {/* Sara's problem statement and product promise. */}
              <div className="mt-2 mb-10 text-left">
                <p className="text-[17px] sm:text-[18px] leading-[1.65] text-[#0b1015ad] tracking-[-0.006em] max-w-[34em]">
                  We’re building Sara for the whole arc after the first answer: understanding long material, seeing the shape of an idea, making a plan, testing work, and returning to it later. Our aim is a workspace that feels clear at every step, adapts to the work in front of you, and keeps the sources and context close as the work takes shape.
                </p>
              </div>

              <section id="what" className="w-full mb-12 scroll-mt-16" aria-labelledby="what-heading">
                <div className="mb-7">
                  <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-neutral-500">What Sara does</p>
                  <h2 id="what-heading" className="m-0 text-[30px] sm:text-[36px] font-medium tracking-[-0.035em] leading-[1.12] text-neutral-950">
                    Keep the work and its context together.
                  </h2>
                  <p className="mt-3 max-w-[560px] text-[15px] leading-[1.65] text-neutral-600">
                    Move from a question to a source-grounded answer, a reviewed expense, or a code change in the same workspace.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    { title: "Model chat", description: "Switch between supported providers while keeping each conversation, its files, and its sources together." },
                    { title: "Chapters for long documents", description: "Break PDFs into searchable chapters, ask questions in context, and follow answers back to source pages." },
                    { title: "Receipt review", description: "Extract receipt details, compare expenses, and flag likely duplicates with links to the source receipts." },
                    { title: "Intelligent UI", description: "Turn suitable answers into diagrams, charts, tables, timelines, and other structured views you can inspect." },
                    { title: "Projects", description: "Keep project instructions, working files, and multiple chat sessions together around the same work." },
                    { title: "Artifacts", description: "Create and refine reusable code or document outputs, keep versions, and bring them back into chat." },
                    { title: "Roadmaps", description: "Explore role and skill paths, or turn a document into a learning route with topics and progress checkpoints." },
                    { title: "Scheduled tasks", description: "Set recurring prompts, choose when they run, and review their run history." },
                    { title: "Benchmarks", description: "Compare models and coding agents against a curated snapshot of published evaluations and their sources." },
                    { title: "Skills and plugins", description: "Extend Sara with specialized skills and plugins for the work you need to do." },
                  ].map((capability) => (
                    <article key={capability.title} className="border border-neutral-200 px-5 py-5">
                      <h3 className="m-0 text-[16px] font-medium tracking-[-0.02em] text-neutral-950">{capability.title}</h3>
                      <p className="mb-0 mt-2 text-[13.5px] leading-[1.65] text-neutral-600">{capability.description}</p>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          </section>

          <section id="production" className="scroll-mt-16 w-full border-y border-neutral-200 py-12" aria-labelledby="production-heading">
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-neutral-500">In production</p>
            <h2 id="production-heading" className="m-0 text-[28px] sm:text-[34px] font-medium tracking-[-0.035em] leading-[1.12] text-neutral-950">
              Work from the source. See the structure. Keep going.
            </h2>
            <p className="mb-0 mt-3 max-w-[560px] text-[15px] leading-[1.65] text-neutral-600">
              In Sara today, a long PDF can become a source-linked conversation, a suitable answer can become an interactive diagram or comparison, and the work can continue in a project or a scheduled task. Each view is shaped around what you are trying to understand or do next.
            </p>
            <div className="mt-6 grid gap-5 sm:grid-cols-3">
              {[
                { title: "Read the source", description: "Open a long PDF, explore it by chapter, and follow answers back to their source pages." },
                { title: "See the structure", description: "Turn suitable answers into diagrams, charts, timelines, or comparison tables you can inspect." },
                { title: "Keep the thread", description: "Bring files and sessions into a project, return to that work, or schedule a prompt and review its runs." },
              ].map((workflow) => (
                <article key={workflow.title} className="border-t border-neutral-300 pt-4">
                  <h3 className="m-0 text-[14px] font-medium text-neutral-950">{workflow.title}</h3>
                  <p className="mb-0 mt-2 text-[13px] leading-[1.65] text-neutral-600">{workflow.description}</p>
                </article>
              ))}
            </div>
          </section>

          <section id="questions" className="scroll-mt-16 bg-white py-16 w-full" aria-labelledby="questions-heading">
            <div className="flex flex-col items-start text-left">
              <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-neutral-500">Questions</p>
              <h2 id="questions-heading" className="m-0 text-[30px] sm:text-[36px] font-medium tracking-[-0.035em] leading-[1.12] text-neutral-950">
                Clear answers about how Sara works.
              </h2>
              <div className="mt-7 w-full divide-y divide-neutral-200 border-y border-neutral-200">
                {[
                  { question: "What can I use Sara for?", answer: "Chat across models; work from long PDFs and receipts; explore visual answers, projects, artifacts, roadmaps, scheduled tasks, benchmarks, and coding workflows." },
                  { question: "Can I use my own model keys?", answer: "Yes. Saved provider keys are encrypted at rest and decrypted only for outbound requests." },
                  { question: "How does Sara handle documents?", answer: "Text PDFs are parsed locally when possible. Scanned pages may be sent to your selected vision provider. Sara does not use uploaded documents to train foundation models." },
                ].map((item) => (
                  <article key={item.question} className="py-5">
                    <h3 className="m-0 text-[15px] font-medium text-neutral-950">{item.question}</h3>
                    <p className="mb-0 mt-2 text-[13.5px] leading-[1.65] text-neutral-600">{item.answer}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>

          <section id="writing" className="scroll-mt-16 bg-white py-16 w-full" aria-labelledby="story-heading">
            <div className="flex flex-col items-start text-left">
              <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-neutral-500">Writing</p>
              <h2 id="story-heading" className="m-0 text-[30px] sm:text-[36px] font-medium tracking-[-0.035em] leading-[1.12] text-neutral-950">
                Sara began with a simple question: how do you find the right thing to learn?
              </h2>
              <p className="mt-4 max-w-[560px] text-[15px] leading-[1.7] text-neutral-600">
                The first Sara helped students find the right reading for a subject and module. That grew into a larger idea: give people a place to bring the material they work with, ask better questions of it, and keep useful context close as they learn and build.
              </p>
            </div>
          </section>

          {/* Bottom Call to Action Section */}
          <section
            className="relative isolate overflow-hidden rounded-2xl border border-neutral-200/80 bg-neutral-900 text-white min-h-[320px] flex flex-col items-center justify-center px-6 py-16 text-center select-none my-12"
          >
            <video
              aria-hidden="true"
              autoPlay={!reducedMotion}
              loop={!reducedMotion}
              muted
              playsInline
              poster="/videos/hero-poster.jpg"
              className="absolute inset-0 h-full w-full object-cover"
            >
              <source src="/videos/hero-bg.mp4" type="video/mp4" />
            </video>
            <div aria-hidden="true" className="absolute inset-0 bg-black/65" />
            <div className="relative z-10 flex flex-col items-center justify-center max-w-lg mx-auto">
              <h2 className="m-0 text-[32px] sm:text-[40px] font-medium tracking-[-0.035em] text-white leading-[1.12]">
                Start building with Sara
              </h2>
              <div className="mt-6 flex items-center justify-center">
                <button
                  type="button"
                  onClick={handleStart}
                  className="inline-flex items-center justify-center rounded-full bg-white hover:bg-neutral-100 text-black px-6 py-2.5 text-[13.5px] font-medium shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                >
                  Get Started
                </button>
              </div>
            </div>
          </section>

          {/* Footer Component */}
          <div className="mt-16 border-t border-neutral-200/80 pt-8">
            <SaraFooter />
          </div>
        </main>
      </div>
    </div>
  );
};
