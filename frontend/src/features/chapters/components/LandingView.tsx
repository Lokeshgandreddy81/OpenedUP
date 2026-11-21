import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  siGooglecalendar,
  siGmail,
  siGithub,
  siFigma,
  siSupabase,
  siAnthropic,
  siGooglegemini,
  siDeepseek,
  siMeta,
  siX,
} from "simple-icons";
import { usePrefersReducedMotion } from "../../../app/hooks/usePrefersReducedMotion";
import { LandingNavbar } from "./landing/LandingNavbar";
import { SaraFooter } from "./landing/SaraFooter";
import { LandingAgentSection } from "./landing/LandingAgentSection";
import { HeroInteractiveMockup } from "./landing/HeroInteractiveMockup";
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

    const sectionIds = ["top", "what", "production", "questions", "writing", "careers"];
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
    const prompt = [
      "Hi Sara, introduce yourself completely as the unified AI engineering workspace.",
      "Explain your core mission and what you can currently do across frontier models, document analysis, and tools.",
      "Detail your architecture: privacy-first zero data retention, BYOK keys, and secure sandbox execution.",
      "Share your roadmap and what you are building towards over the next 2 to 5 years.",
      "Give me an interactive walkthrough of your capabilities and suggest three workflows we can start right now."
    ].join("\n");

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

      {/* Supermemory.ai Exact Dual Layout Grid: 208px rail + 108px gap + 640px col */}
      <div className="relative mx-auto flex w-full max-w-[956px] justify-center px-4 sm:px-6 lg:px-0 lg:grid lg:grid-cols-[208px_minmax(0,640px)] lg:gap-x-[108px] items-start">
        {/* Exact Hairline Divider centered in the 108px gap: 208px rail + 56px = 264px */}
        <div
          aria-hidden="true"
          className="hidden lg:block pointer-events-none absolute inset-y-0 left-[264px] w-px bg-[#0b10151a]"
        />

        {/* Left Column: Triggers & Navigation Rail (exact 208px sticky sidebar) */}
        <LandingLeftRail
          activeSection={activeSection}
          onSectionClick={scrollToSection}
          onGetStarted={handleStart}
        />

        {/* Right Column: Main Content & Video (exact 640px main column) */}
        <main id="top" className="w-full max-w-[640px] pt-16 pb-24 select-none pointer-events-auto">
          {/* Hero Section */}
          <section className="relative w-full">
            <div className="flex flex-col items-start text-left">
              {/* Sara Announcement Tag: invisible outer border, #f4f4f6 bg, 6px green dot, white bordered CTA */}
              <div className="mb-[36px] inline-flex items-center rounded-none bg-[#f4f4f6] py-[3px] pr-[3px] pl-[14px] gap-[14px] text-[13.5px] leading-[1.5]">
                <div className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#00c763] shrink-0" />
                  <span className="text-[#0b1015]/75 font-normal">Built for zero data retention</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/features")}
                  className="inline-flex h-8 items-center gap-1.5 rounded-none border border-[#dfdfdf] bg-white px-3 text-[13px] font-medium text-[#0b1015] hover:bg-neutral-50 transition-colors cursor-pointer"
                >
                  <span>Explore architecture</span>
                  <span className="text-[12px] text-[#0b1015]/60">↗</span>
                </button>
              </div>

              <h1
                className="text-[36px] sm:text-[42px] lg:text-[43px] font-normal tracking-[-0.03em] text-[#0b1015] leading-[1.12] antialiased [text-wrap:balance]"
                style={{ fontWeight: 400 }}
              >
                sara is building the unified workspace for frontier intelligence and autonomous engineering.
              </h1>

              <p
                className="mt-[24px] text-[17px] sm:text-[19px] text-[#0b1015ad] tracking-[-0.008em] leading-[1.6] max-w-[32em] font-normal antialiased"
                style={{ fontWeight: 400 }}
              >
                Available across leading frontier models, custom skills, and connected workflows.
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
                  <span className="flex-1 text-center font-medium">BUILD WITH SARA</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/features")}
                  className="relative inline-flex h-[46px] items-center justify-center gap-3 rounded-none bg-[#0562ef12] px-[14px] py-[1px] text-[12.5px] font-medium uppercase tracking-[0.06em] text-[#0b1015] hover:bg-[#0562ef1c] transition-colors cursor-pointer select-none"
                  style={{ fontFamily: 'var(--font-mono, "Geist Mono", monospace)' }}
                >
                  <span>EXPLORE FEATURES</span>
                  <span className="text-[12px]">↗</span>
                </button>
              </div>

              {/* Monospace Prompt Setup Bar */}
              <button
                type="button"
                onClick={handleCopyPrompt}
                title="Click to copy quickstart prompt for Sara"
                aria-label="Copy Sara 5-line quickstart prompt to clipboard"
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
                  <span>{isCopied ? "PROMPT COPIED TO CLIPBOARD" : "COPY QUICKSTART PROMPT"}</span>
                </span>
                <span className={`text-[10.5px] ${isCopied ? "text-neutral-300 font-semibold" : "text-[#0b101566]"}`}>
                  {isCopied ? "PASTE IN CHAT" : "BYOK • ZERO DATA RETENTION"}
                </span>
              </button>

              {/* Works With Provider Logos Row */}
              <div
                className="mt-[28px] flex flex-wrap items-center gap-[20px] text-[11.5px] font-medium uppercase tracking-[0.06em] text-[#0b101573] select-none"
                style={{ fontFamily: 'var(--font-mono, "Geist Mono", monospace)' }}
              >
                <span>WORKS WITH</span>
                <div className="flex items-center gap-4.5 text-[#0b1015ad]">
                  {[
                    {
                      name: "OpenAI",
                      title: "OpenAI (GPT-4o, o1, o3)",
                      type: "img" as const,
                      src: "/img/logos/openai.svg",
                    },
                    {
                      name: "Anthropic",
                      title: "Anthropic (Claude 3.5 Sonnet, Claude 3 Opus)",
                      type: "si" as const,
                      si: siAnthropic,
                    },
                    {
                      name: "Google Gemini",
                      title: "Google Gemini (Gemini 2.0 Flash, 1.5 Pro)",
                      type: "si" as const,
                      si: siGooglegemini,
                    },
                    {
                      name: "DeepSeek",
                      title: "DeepSeek (DeepSeek V3, R1)",
                      type: "si" as const,
                      si: siDeepseek,
                    },
                    {
                      name: "xAI",
                      title: "xAI (Grok 2)",
                      type: "si" as const,
                      si: siX,
                    },
                    {
                      name: "Meta",
                      title: "Meta (Llama 3.3)",
                      type: "si" as const,
                      si: siMeta,
                    },
                    {
                      name: "Mistral",
                      title: "Mistral AI (Mistral Large, Codestral)",
                      type: "img" as const,
                      src: "/img/logos/mistral.svg",
                    },
                    {
                      name: "Qwen",
                      title: "Qwen / Alibaba (Qwen 2.5)",
                      type: "img" as const,
                      src: "/img/logos/alibaba.svg",
                    },
                  ].map((provider) => (
                    <div
                      key={provider.name}
                      title={provider.title}
                      className="group relative flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                    >
                      {provider.type === "si" ? (
                        <svg
                          role="img"
                          viewBox="0 0 24 24"
                          className="h-[18px] w-[18px] fill-current text-neutral-900 opacity-60 grayscale group-hover:opacity-100 group-hover:grayscale-0 transition-all"
                          aria-label={provider.name}
                        >
                          <path d={provider.si.path} />
                        </svg>
                      ) : (
                        <img
                          src={provider.src}
                          alt={provider.name}
                          className="h-[18px] w-[18px] object-contain opacity-60 grayscale group-hover:opacity-100 group-hover:grayscale-0 transition-all"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* The Video (Right column hero asset matching supermemory.ai field video: aspect 2.4, outline-offset -1px, blue tint) */}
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
                {/* Deep blue multiply tint overlay matching supermemory.ai .field .tint */}
                <div className="absolute inset-0 bg-[#0562ef] mix-blend-multiply opacity-55 pointer-events-none" />
              </figure>

              {/* Editorial Mission Statement matching supermemory.ai cadence */}
              <div className="mt-2 mb-10 text-left">
                <p className="text-[17px] sm:text-[18px] leading-[1.65] text-[#0b1015ad] tracking-[-0.006em] max-w-[34em]">
                  The path to autonomous engineering is unified intelligence across every tool, repository, and frontier model. Move faster with privacy-first zero data retention and Bring-Your-Own-Key control.
                </p>
              </div>

              {/* Hero Interactive Mockup - What we do section */}
              <div id="what" className="w-full mb-12 scroll-mt-16">
                <HeroInteractiveMockup />
              </div>
            </div>
          </section>

          {/* Pricing & Tier Section - Writing */}
          <section
            id="writing"
            className="relative scroll-mt-16 bg-white pt-16 pb-20 font-sans select-none"
          >
            <div id="pricing" />
            <div className="w-full">
              <div className="text-left">
                <h2 className="font-serif text-[32px] sm:text-[40px] font-medium text-black tracking-[-0.035em] leading-tight">
                  Get started
                </h2>
                <p className="mt-2 text-[15px] text-neutral-600 tracking-[-0.01em]">
                  Switch models freely without breaking your workflow.
                </p>
              </div>
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-5 items-stretch">
                <div className="relative flex h-full flex-col justify-between rounded-2xl border border-neutral-200/60 bg-white p-6 shadow-[0_4px_24px_rgba(0,0,0,0.03),0_1px_3px_rgba(0,0,0,0.02)]">
                  <div>
                    <h3 className="font-serif text-[20px] font-medium tracking-[-0.02em] text-neutral-950">
                      Closed Source
                    </h3>
                    <p className="mt-2 text-[13px] text-neutral-600 leading-[1.6]">
                      Connect your API keys to access leading commercial frontier models with zero setup.
                    </p>
                  </div>

                  <div className="mt-8 pt-5 border-t border-neutral-200/60 flex flex-col">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[28px] font-semibold tracking-[-0.03em] text-neutral-950 tabular-nums">
                        BYOK
                      </span>
                      <span className="text-[12px] text-neutral-500 font-normal">/ Cloud API</span>
                    </div>

                    <div className="mt-3 flex items-center gap-2 text-[11.5px] text-neutral-500">
                      <span className="inline-block text-neutral-400">Includes</span>
                      <span className="font-medium text-neutral-700">
                        ChatGPT Astra, Opus 5.5, and Argon
                      </span>
                    </div>
                  </div>
                </div>

                <div className="relative flex h-full flex-col justify-between rounded-2xl border border-neutral-200/60 bg-white p-6 shadow-[0_4px_24px_rgba(0,0,0,0.03),0_1px_3px_rgba(0,0,0,0.02)]">
                  <div>
                    <h3 className="font-serif text-[20px] font-medium tracking-[-0.02em] text-neutral-950">
                      Open Weight
                    </h3>
                    <p className="mt-2 text-[13px] text-neutral-600 leading-[1.6]">
                      Connect your OpenRouter API key to access leading open weights with unified routing.
                    </p>
                  </div>

                  <div className="mt-8 pt-5 border-t border-neutral-200/60 flex flex-col">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[28px] font-semibold tracking-[-0.03em] text-neutral-950 tabular-nums">
                        OpenRouter
                      </span>
                      <span className="text-[12px] text-neutral-500 font-normal">/ BYOK Key</span>
                    </div>

                    <div className="mt-3 flex items-center gap-2 text-[11.5px] text-neutral-500">
                      <span className="inline-block text-neutral-400">Includes</span>
                      <span className="font-medium text-neutral-700">
                        Nemotron, Flint v1, and Llama 3
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Agents Section - In Production */}
          <div id="production" className="scroll-mt-16 w-full">
            <div id="agents" />
            <LandingAgentSection />
          </div>

          {/* Workflows & Integrations Section - Questions */}
          <section id="questions" className="scroll-mt-16 bg-white py-16 w-full">
            <div id="workflows" />
            <div className="flex flex-col items-start text-left">
              <h2 className="m-0 text-[32px] sm:text-[40px] font-medium leading-[1.10] tracking-[-0.03em] text-neutral-950">
                Bring Sara directly to your workflows
              </h2>
              <p className="mt-3 max-w-[560px] text-[15px] text-neutral-600 leading-[1.65]">
                Connect your tools and add specialized capabilities with plugins. Give Sara the
                context and access it needs to take action across your apps and do more of the work
                for you.
              </p>
              <div className="mt-10 grid grid-cols-5 items-center justify-items-start gap-8 sm:gap-12 w-full">
                {[
                  {
                    si: siGooglecalendar,
                    color: `#${siGooglecalendar.hex}`,
                    label: "Google Calendar",
                  },
                  { si: siGmail, color: `#${siGmail.hex}`, label: "Gmail" },
                  { si: siGithub, color: `#${siGithub.hex}`, label: "GitHub" },
                  { si: siFigma, color: `#${siFigma.hex}`, label: "Figma" },
                  { si: siSupabase, color: `#${siSupabase.hex}`, label: "Supabase" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-center p-2 rounded-lg hover:bg-neutral-50 transition-colors"
                    title={item.label}
                  >
                    <svg
                      role="img"
                      viewBox="0 0 24 24"
                      className="h-6 w-6 sm:h-7 sm:w-7"
                      fill={item.color}
                      aria-label={item.label}
                    >
                      <path d={item.si.path} />
                    </svg>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Bottom Call to Action Section - Careers */}
          <section
            id="careers"
            className="relative isolate overflow-hidden rounded-2xl border border-neutral-200/80 bg-neutral-900 text-white min-h-[320px] flex flex-col items-center justify-center px-6 py-16 text-center select-none my-12 scroll-mt-16"
          >
            <div className="relative z-10 flex flex-col items-center justify-center max-w-lg mx-auto">
              <h2 className="m-0 text-[32px] sm:text-[40px] font-medium tracking-[-0.035em] text-white leading-[1.12]">
                Start building with Sara
              </h2>
              <p className="mt-3 text-[14.5px] text-neutral-300 font-normal tracking-[-0.01em]">
                Now available in the Sara app.
              </p>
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
