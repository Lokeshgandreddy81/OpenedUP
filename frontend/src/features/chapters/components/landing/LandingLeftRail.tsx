import React from "react";
import { useNavigate } from "react-router-dom";

export interface LandingLeftRailProps {
  activeSection: string;
  onSectionClick: (sectionId: string) => void;
  onGetStarted: () => void;
}

export const LandingLeftRail: React.FC<LandingLeftRailProps> = ({
  activeSection,
  onSectionClick,
  onGetStarted,
}) => {
  const navigate = useNavigate();

  const sections = [
    { id: "top", label: "Mission" },
    { id: "what", label: "What we do" },
    { id: "production", label: "In production" },
    { id: "questions", label: "Questions" },
    { id: "writing", label: "Writing" },
    { id: "careers", label: "Careers" },
  ];

  return (
    <aside className="rail rail-toc hidden lg:flex w-[208px] shrink-0 sticky top-0 flex-col pt-16 pb-12 select-none">
      {/* Brand Logo & Wordmark matching supermemory.ai .brand */}
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onSectionClick("top");
        }}
        className="group inline-flex items-center gap-2.5 text-[#0b1015] no-underline transition select-none"
        aria-label="Sara Home"
      >
        <img
          src="/logos/brand-logo.png"
          alt="Sara"
          className="h-6 w-6 object-contain shrink-0"
        />
        <span
          className="text-[23px] font-bold tracking-[-0.04em] text-[#0b1015] leading-none"
          style={{ fontFamily: '"Geist", "Geist Fallback", sans-serif' }}
        >
          sara
        </span>
      </a>

      {/* Human / Agent Format Switcher matching supermemory.ai .format-switch */}
      <div className="mt-5 inline-flex w-fit items-center rounded-[7px] border border-[#0b10151a] bg-[#f4f4f6] p-[3px] gap-[2px] text-[11px] font-medium leading-[16px]">
        <button
          type="button"
          className="h-7 rounded-[4px] bg-white px-[11px] text-[#0b1015] font-semibold shadow-[0_1px_3px_#0b10151f] cursor-default transition-all flex items-center justify-center"
        >
          Human
        </button>
        <button
          type="button"
          onClick={() => navigate("/docs")}
          className="h-7 rounded-[4px] px-[11px] text-[#0b1015ad] hover:bg-[#0562ef1c] hover:text-[#0562ef] transition-colors cursor-pointer flex items-center justify-center"
          title="View Agent and API documentation"
        >
          Agent
        </button>
      </div>

      {/* Main Site Navigation matching supermemory.ai .nav (.rail .nav:first-of-type mt-10, gap-4, text-[15px]) */}
      <nav className="mt-10 relative flex flex-col items-start gap-4 text-[15px] leading-[1.4] tracking-[-0.006em] font-normal text-[#0b1015ad]">
        {/* Active blue square indicator (.nav-mark) positioned in gutter at left: -16px */}
        <span
          aria-hidden="true"
          className="absolute -left-4 top-[7px] h-1.5 w-1.5 rounded-[1px] bg-[#0562ef] pointer-events-none"
        />

        <button
          type="button"
          onClick={() => onSectionClick("top")}
          className="text-[#0b1015] font-medium transition-colors text-left cursor-pointer"
        >
          Home
        </button>
        <button
          type="button"
          onClick={() => navigate("/features")}
          className="text-[#0b1015ad] hover:text-[#0b1015] transition-colors text-left cursor-pointer"
        >
          Product
        </button>
        <button
          type="button"
          onClick={() => navigate("/blog")}
          className="text-[#0b1015ad] hover:text-[#0b1015] transition-colors text-left cursor-pointer"
        >
          Blog
        </button>
        <button
          type="button"
          onClick={() => navigate("/changelog")}
          className="text-[#0b1015ad] hover:text-[#0b1015] transition-colors text-left cursor-pointer"
        >
          Changelog
        </button>
        <button
          type="button"
          onClick={() => onSectionClick("writing")}
          className="text-[#0b1015ad] hover:text-[#0b1015] transition-colors text-left cursor-pointer"
        >
          Pricing
        </button>
        <button
          type="button"
          onClick={() => navigate("/insights")}
          className="text-[#0b1015ad] hover:text-[#0b1015] transition-colors text-left cursor-pointer"
        >
          Research
        </button>
        <button
          type="button"
          onClick={() => navigate("/docs")}
          className="inline-flex items-center gap-1.5 text-[#0b1015ad] hover:text-[#0b1015] transition-colors text-left cursor-pointer"
        >
          <span>Docs</span>
          <span className="text-[12px] opacity-60">↗</span>
        </button>
        <button
          type="button"
          onClick={onGetStarted}
          className="inline-flex items-center gap-1.5 text-[#0b1015ad] hover:text-[#0b1015] transition-colors text-left cursor-pointer"
        >
          <span>Console</span>
          <span className="text-[12px] opacity-60">↗</span>
        </button>
      </nav>

      {/* Dashed Rule matching supermemory.ai .rail-rule (my-6, 1px) */}
      <div
        className="my-6 h-px w-full"
        style={{
          background: "repeating-linear-gradient(90deg, #0b10151a 0 4px, transparent 4px 8px)",
        }}
      />

      {/* ON THIS PAGE Scrollspy with Millimeter Ruler Scale matching supermemory.ai .nav-here */}
      <div className="relative flex flex-col items-start w-full">
        <span className="font-mono text-[11px] font-medium tracking-[0.06em] uppercase text-[#0b101599] leading-[14px] mb-4">
          On this page
        </span>

        <div className="relative flex flex-col w-full gap-4">
          {sections.map((sec, idx) => {
            const isActive = activeSection === sec.id;
            return (
              <div key={sec.id} className="relative w-full">
                <button
                  type="button"
                  onClick={() => onSectionClick(sec.id)}
                  className="group relative flex items-center w-full text-[14px] leading-5 transition-colors cursor-pointer text-left pl-[37px]"
                >
                  {/* Primary Item Tick: Active is 24px solid blue, Inactive is 12px subtle gray */}
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-[9px] h-[2px] w-[24px] rounded-[1px] bg-[#0562ef] transition-all"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-[9.5px] h-[1.5px] w-[12px] rounded-[1px] bg-[#0b101538] group-hover:bg-[#0b101580] transition-all"
                    />
                  )}

                  <span
                    className={`transition-colors ${
                      isActive
                        ? "text-[#0b1015] font-medium"
                        : "text-[#0b1015ad] group-hover:text-[#0b1015] font-normal"
                    }`}
                  >
                    {sec.label}
                  </span>
                </button>

                {/* Micro ruler ticks (4 equidistant ticks between consecutive items) */}
                {idx < sections.length - 1 && (
                  <div className="pointer-events-none" aria-hidden="true">
                    <span
                      className="absolute left-0 top-[17px] h-[1px] w-[6px] rounded-[0.5px] bg-[#0b101524]"
                    />
                    <span
                      className="absolute left-0 top-[24px] h-[1px] w-[6px] rounded-[0.5px] bg-[#0b101524]"
                    />
                    <span
                      className="absolute left-0 top-[31px] h-[1px] w-[6px] rounded-[0.5px] bg-[#0b101524]"
                    />
                    <span
                      className="absolute left-0 top-[38px] h-[1px] w-[6px] rounded-[0.5px] bg-[#0b101524]"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
