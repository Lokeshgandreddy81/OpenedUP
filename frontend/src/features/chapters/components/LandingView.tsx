import React, { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, KeyRound, Cpu, BookOpen, BarChart3, Check, Sparkles } from "lucide-react";
import { usePrefersReducedMotion } from "../../../app/hooks/usePrefersReducedMotion";
import { LandingNavbar } from "./landing/LandingNavbar";
import { SaraFooter } from "./landing/SaraFooter";
import { LandingAgentSection } from "./landing/LandingAgentSection";
import { HeroInteractiveMockup } from "./landing/HeroInteractiveMockup";

export interface LandingViewProps {
  onGetStarted?: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({ onGetStarted }) => {
  const navigate = useNavigate();
  const reducedMotion = usePrefersReducedMotion();
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [isScrolled, setIsScrolled] = React.useState(false);

  React.useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = true;
      videoRef.current.defaultMuted = true;
      videoRef.current.play().catch(() => {});
    }
  }, []);

  // The landing page scrolls inside its own container, so hash links from other
  // routes (for example /features → /#pricing) need to be resolved manually.
  React.useEffect(() => {
    const scrollToHash = () => {
      const hash = window.location.hash.replace("#", "");
      const container = containerRef.current;
      if (!hash || !container) return;

      const target = container.querySelector<HTMLElement>(`#${CSS.escape(hash)}`);
      if (!target) return;

      requestAnimationFrame(() => {
        target.scrollIntoView({
          behavior: reducedMotion ? "auto" : "smooth",
          block: "start",
        });
      });
    };

    scrollToHash();
    window.addEventListener("hashchange", scrollToHash);
    return () => window.removeEventListener("hashchange", scrollToHash);
  }, [reducedMotion]);

  const handleStart = useCallback(() => {
    if (onGetStarted) {
      onGetStarted();
    } else {
      navigate("/chat");
    }
  }, [navigate, onGetStarted]);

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
      <LandingNavbar isScrolled={isScrolled} onGetStarted={handleStart} />

      <main id="top">
        <section className="relative isolate min-h-screen w-full overflow-hidden bg-white pb-20 sm:pb-28">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[78vh] sm:h-[88vh] lg:h-[96vh] -z-20 overflow-hidden"
          >
            <video
              ref={videoRef}
              autoPlay
              loop
              muted
              playsInline
              poster="/videos/hero-poster.jpg"
              className="h-full w-full object-cover object-top scale-110 blur-[48px] saturate-[1.38] brightness-[1.26]"
            >
              <source src="/videos/hero-bg.mp4" type="video/mp4" />
            </video>

            <img
              src="/hero-gradient.png"
              alt=""
              className="absolute inset-0 h-full w-full object-cover object-top opacity-90 mix-blend-multiply"
            />

            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "radial-gradient(circle at 82% 18%, rgba(182, 175, 254, 0.70) 0%, rgba(131, 141, 255, 0.42) 36%, rgba(162, 180, 250, 0.18) 55%, transparent 75%)",
              }}
            />

            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "radial-gradient(circle at 24% 36%, rgba(80, 159, 255, 0.58) 0%, rgba(107, 185, 255, 0.36) 42%, rgba(146, 191, 255, 0.15) 60%, transparent 75%)",
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent via-65% to-white" />
          </div>

          <div className="relative z-10 flex flex-col items-center justify-center text-center px-4 pt-[13vh] sm:pt-[14vh] lg:pt-[15vh] w-full max-w-[1360px] mx-auto select-none pointer-events-auto font-sans">
            <div className="w-full max-w-5xl mx-auto flex flex-col items-center">
              <div className="mb-5 sm:mb-6 flex items-center justify-center">
                <img
                  src="/logos/brand-logo.png"
                  alt="Logo"
                  className="h-[76px] w-[76px] sm:h-[88px] sm:w-[88px] lg:h-[98px] lg:w-[98px] object-contain transition-transform duration-200"
                />
              </div>
              <h1
                className="text-[38px] sm:text-[54px] md:text-[64px] lg:text-[72px] font-medium tracking-[-0.03em] text-black leading-[1.08] sm:whitespace-nowrap"
                style={{ fontWeight: 500 }}
              >
                One place for every possibility
              </h1>
              <p
                className="mt-3.5 sm:mt-4 text-[16px] sm:text-[18px] md:text-[19px] text-neutral-800 tracking-[-0.01em] max-w-2xl"
                style={{ fontWeight: 400 }}
              >
                Move faster, go further, and bring your biggest ideas to life.
              </p>
              <div className="mt-5 sm:mt-6 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleStart}
                  className="inline-flex h-[38px] sm:h-[42px] items-center justify-center rounded-full bg-black hover:bg-neutral-850 px-5 sm:px-6 text-[13.5px] sm:text-[14.5px] font-medium text-white transition-all shadow-xs hover:shadow-sm cursor-pointer whitespace-nowrap active:scale-[0.98]"
                >
                  Get Started
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/features")}
                  className="inline-flex h-[38px] sm:h-[42px] items-center justify-center rounded-full border border-black/15 bg-white/45 px-5 sm:px-6 text-[13.5px] sm:text-[14.5px] font-medium text-black transition-colors hover:bg-white/75 cursor-pointer whitespace-nowrap"
                >
                  Features
                </button>
              </div>
            </div>

            <div className="mt-8 sm:mt-10 inline-flex flex-wrap items-center justify-center gap-2.5 sm:gap-4 rounded-full border border-neutral-200/90 bg-white/85 px-4 sm:px-5 py-2 shadow-2xs backdrop-blur-xs text-[11.5px] sm:text-[12px] text-neutral-600">
              <span className="flex items-center gap-1.5 text-neutral-900 font-medium">
                <ShieldCheck size={14} className="text-neutral-900 stroke-[2.2]" />
                Zero Data Retention
              </span>
              <span className="text-neutral-300 hidden sm:inline">•</span>
              <span className="flex items-center gap-1.5 text-neutral-900 font-medium">
                <KeyRound size={13} className="text-neutral-900 stroke-[2.2]" />
                Direct BYOK Architecture
              </span>
              <span className="text-neutral-300 hidden sm:inline">•</span>
              <span className="flex items-center gap-1.5 text-neutral-900 font-medium">
                <Cpu size={14} className="text-neutral-900 stroke-[2.2]" />
                Unified Frontier Routing
              </span>
            </div>

            <div className="relative mt-12 sm:mt-14 w-full max-w-[1320px] mx-auto px-1 sm:px-3 lg:px-4">
              <HeroInteractiveMockup />
            </div>
          </div>
        </section>

        <section
          id="pricing"
          className="relative scroll-mt-20 bg-white pt-12 pb-24 sm:pb-32 px-5 sm:px-8 lg:px-12 font-sans select-none"
        >
          <div className="mx-auto max-w-[1200px]">
            <div className="text-center">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-[11px] font-medium text-neutral-700 mb-3">
                <KeyRound size={12} className="text-neutral-900" />
                <span>Transparent Model Access</span>
              </div>
              <h2
                className="text-[38px] sm:text-[46px] md:text-[52px] font-semibold text-neutral-950 tracking-[-0.035em] leading-tight"
                style={{ fontWeight: 600 }}
              >
                Zero markup. Direct provider keys.
              </h2>
              <p className="mt-3.5 text-[15px] sm:text-[16px] text-neutral-600 tracking-[-0.01em] max-w-xl mx-auto">
                Connect your existing API keys to access leading frontier models and open weights
                with unified routing and zero middleman fees.
              </p>
            </div>
            <div className="mt-12 sm:mt-14 mx-auto grid max-w-[920px] grid-cols-1 md:grid-cols-2 gap-6 sm:gap-7 items-stretch">
              {/* Card 1: Commercial Frontier */}
              <div className="relative flex h-full flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-7 sm:p-8 shadow-xs hover:border-neutral-300 transition-colors">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium text-neutral-800">
                      Direct Provider API
                    </span>
                    <span className="text-[11px] font-mono text-neutral-400">Zero markup</span>
                  </div>
                  <h3 className="mt-4 text-[22px] sm:text-[24px] font-semibold tracking-[-0.02em] text-neutral-950">
                    Commercial Frontier
                  </h3>
                  <p className="mt-2 text-[13px] text-neutral-600 leading-relaxed">
                    Connect your API keys from OpenAI, Anthropic, or Google with zero setup. Pay the
                    provider directly at cost.
                  </p>

                  <div className="mt-6 space-y-2.5 pt-4 border-t border-neutral-100">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                      Included Capabilities
                    </div>
                    {[
                      "Claude 3.7 Sonnet (Thinking & Regular)",
                      "GPT-4o, o1, and o3-mini reasoning",
                      "Gemini 2.5 Pro with multimodal analysis",
                      "Full thinking effort and reasoning depth control",
                    ].map((feature) => (
                      <div
                        key={feature}
                        className="flex items-start gap-2 text-[12.5px] text-neutral-700"
                      >
                        <Check
                          size={14}
                          className="text-neutral-900 shrink-0 mt-0.5 stroke-[2.5]"
                        />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-neutral-100 flex flex-col gap-3">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-neutral-950 font-mono">
                      BYOK
                    </span>
                    <span className="text-[12.5px] text-neutral-500 font-normal">
                      / Provider Direct
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("/chat")}
                    className="flex h-10 w-full items-center justify-center rounded-xl bg-neutral-900 hover:bg-black text-[13px] font-medium text-white transition-colors cursor-pointer border-0 shadow-xs"
                  >
                    Connect Frontier Keys
                  </button>
                </div>
              </div>

              {/* Card 2: Open Weight & OpenRouter */}
              <div className="relative flex h-full flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-7 sm:p-8 shadow-xs hover:border-neutral-300 transition-colors">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium text-neutral-800">
                      Unified Gateway
                    </span>
                    <span className="text-[11px] font-mono text-neutral-400">Pay per token</span>
                  </div>
                  <h3 className="mt-4 text-[22px] sm:text-[24px] font-semibold tracking-[-0.02em] text-neutral-950">
                    Open Weight & OpenRouter
                  </h3>
                  <p className="mt-2 text-[13px] text-neutral-600 leading-relaxed">
                    One OpenRouter API key to route across all leading open architectures with
                    unified prompt caching and fallback.
                  </p>

                  <div className="mt-6 space-y-2.5 pt-4 border-t border-neutral-100">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                      Included Capabilities
                    </div>
                    {[
                      "DeepSeek R1 & V3 reasoning models",
                      "Meta Llama 3.3 70B & Llama 3.1 405B",
                      "NVIDIA Nemotron & Qwen 2.5 Coder",
                      "Streaming token responses with live metrics",
                    ].map((feature) => (
                      <div
                        key={feature}
                        className="flex items-start gap-2 text-[12.5px] text-neutral-700"
                      >
                        <Check
                          size={14}
                          className="text-neutral-900 shrink-0 mt-0.5 stroke-[2.5]"
                        />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-neutral-100 flex flex-col gap-3">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-neutral-950 font-mono">
                      OpenRouter
                    </span>
                    <span className="text-[12.5px] text-neutral-500 font-normal">/ BYOK Key</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("/chat")}
                    className="flex h-10 w-full items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-[13px] font-medium text-neutral-900 transition-colors cursor-pointer"
                  >
                    Connect OpenRouter Key
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <LandingAgentSection />

        <section className="bg-white px-5 py-24 sm:px-8 sm:py-32 lg:px-12 border-t border-neutral-100">
          <div className="mx-auto max-w-[1440px]">
            <div className="text-center max-w-2xl mx-auto">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-[11px] font-medium text-neutral-700 mb-3">
                <Sparkles size={12} className="text-neutral-900" />
                <span>Unified Intelligence Architecture</span>
              </div>
              <h2 className="text-[36px] sm:text-[46px] md:text-[54px] font-medium leading-[1.10] tracking-[-0.03em] text-neutral-950">
                Engineered for serious <br className="hidden sm:inline" />
                software development
              </h2>
              <p className="mt-4 text-[15px] sm:text-[16px] text-neutral-600 leading-[1.65]">
                Everything you need to orchestrate frontier intelligence, review complex codebases,
                and maintain complete privacy.
              </p>
            </div>

            <div className="mt-16 sm:mt-20 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  title: "Multi-Model Switching",
                  desc: "Switch between Claude 3.7 Thinking, GPT-4o, and Gemini 2.5 Pro dynamically in the same conversation without losing context.",
                  badge: "Frontier Routing",
                  icon: Cpu,
                },
                {
                  title: "Zero Data Retention",
                  desc: "Direct-to-provider BYOK architecture ensures your proprietary codebase and prompts never train third-party public models.",
                  badge: "Private & Local",
                  icon: ShieldCheck,
                },
                {
                  title: "Chapter Document Retrieval",
                  desc: "Index project documentation, APIs, and RFCs into clean chapters with semantic citations and instant retrieval.",
                  badge: "Deep Context",
                  icon: BookOpen,
                },
                {
                  title: "Verified Benchmarks",
                  desc: "Compare real-world coding latency, reasoning accuracy, and token throughput with transparent benchmark data.",
                  badge: "Evaluated",
                  icon: BarChart3,
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-neutral-200 bg-neutral-50/50 p-6 flex flex-col justify-between transition-all hover:bg-neutral-50 hover:border-neutral-300"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-white border border-neutral-200 flex items-center justify-center text-neutral-900 shadow-2xs">
                        <item.icon size={18} strokeWidth={2} />
                      </div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                        {item.badge}
                      </span>
                    </div>
                    <h3 className="mt-4 text-[16px] font-semibold text-neutral-950 tracking-tight">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-[12.5px] leading-relaxed text-neutral-600">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="relative isolate overflow-hidden bg-white min-h-[420px] sm:min-h-[460px] flex flex-col items-center justify-center px-4 py-24 sm:py-32 select-none border-t border-neutral-100">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-20 overflow-hidden"
          >
            <video
              autoPlay
              loop
              muted
              playsInline
              poster="/videos/hero-poster.jpg"
              className="absolute inset-0 h-full w-full object-cover object-bottom scale-110 blur-[44px] saturate-[1.38] brightness-[1.24] opacity-55"
            >
              <source src="/videos/hero-bg.mp4" type="video/mp4" />
            </video>

            <img
              src="/hero-gradient.png"
              alt=""
              className="absolute inset-0 h-full w-full object-cover object-bottom opacity-85 mix-blend-multiply"
            />

            <div
              className="absolute inset-0"
              style={{
                background:
                  "radial-gradient(circle at 85% 90%, rgba(182, 175, 254, 0.75) 0%, rgba(131, 141, 255, 0.45) 36%, rgba(162, 180, 250, 0.20) 55%, transparent 75%)",
              }}
            />

            <div
              className="absolute inset-0"
              style={{
                background:
                  "radial-gradient(circle at 15% 85%, rgba(80, 159, 255, 0.65) 0%, rgba(47, 145, 253, 0.40) 36%, rgba(146, 191, 255, 0.18) 60%, transparent 75%)",
              }}
            />
            <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-white via-white/85 to-transparent" />
          </div>

          <div className="relative z-10 flex flex-col items-center justify-center text-center max-w-3xl mx-auto px-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white/80 px-3.5 py-1 text-[11px] font-medium text-neutral-800 backdrop-blur-xs shadow-2xs mb-4">
              <span className="h-1.5 w-1.5 rounded-full bg-neutral-900" />
              <span>Full Intelligence Suite Available</span>
            </div>
            <h2
              className="m-0 text-[38px] sm:text-[48px] md:text-[56px] font-medium tracking-[-0.035em] text-neutral-950 leading-[1.08]"
              style={{ fontWeight: 500 }}
            >
              Start building with Sara
            </h2>
            <p className="mt-3.5 sm:mt-4 text-[15px] sm:text-[16px] text-neutral-700 font-normal tracking-[-0.01em] max-w-lg">
              Bring your hardest engineering problems to life with frontier reasoning and unified
              model control.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center justify-center rounded-full bg-neutral-950 hover:bg-black text-white px-6 py-2.5 text-[13.5px] font-medium shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer border-0"
              >
                Launch Workspace
              </button>
              <button
                type="button"
                onClick={() => navigate("/benchmarks")}
                className="inline-flex items-center justify-center rounded-full border border-neutral-200 bg-white/90 hover:bg-white text-neutral-900 px-6 py-2.5 text-[13.5px] font-medium shadow-2xs transition-colors cursor-pointer"
              >
                Explore Benchmarks
              </button>
            </div>
          </div>
        </section>
      </main>

      <SaraFooter />
    </div>
  );
};
