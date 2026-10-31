import React, { useEffect } from "react";
import { X } from "lucide-react";

export interface ProjectsIntroModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProjectsIntroModal: React.FC<ProjectsIntroModalProps> = ({
  isOpen,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Auto-dismiss after 4 seconds
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Projects - Structure for Deep Work"
      className="fixed inset-0 z-50 flex items-end justify-end p-5 sm:p-6"
      onClick={onClose}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500&display=swap');
        @keyframes introSlideIn {
          0% { opacity: 0; transform: translateY(24px) scale(0.96); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      {/* Compact Card */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-[280px] sm:w-[310px] rounded-3xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.7)] isolate flex flex-col p-5 sm:p-6 select-none cursor-pointer"
        style={{
          animation: "introSlideIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards",
          background: `
            radial-gradient(ellipse 84% 45% at 101% -4%, rgba(149,188,203,.88) 0%, rgba(97,131,148,.66) 31%, rgba(46,66,79,.34) 59%, transparent 83%),
            radial-gradient(ellipse 104% 62% at -5% 107%, rgba(255,116,72,.98) 0%, rgba(238,84,50,.88) 29%, rgba(172,55,37,.55) 54%, rgba(65,30,25,.19) 74%, transparent 87%),
            radial-gradient(ellipse 76% 49% at 59% 95%, rgba(112,51,39,.24) 0%, transparent 77%),
            linear-gradient(145deg, #030506 0%, #020304 55%, #090b0d 100%)
          `,
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter") onClose(); }}
      >
        {/* Grain Texture Overlay */}
        <div
          className="absolute inset-0 pointer-events-none z-0 opacity-60 mix-blend-soft-light"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 160 160' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='grain'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.92' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23grain)' opacity='.34'/%3E%3C/svg%3E")`,
            backgroundSize: "160px 160px",
          }}
        />

        {/* Vignette */}
        <div className="absolute inset-0 pointer-events-none z-0 bg-gradient-to-b from-black/15 via-transparent to-black/35" />

        {/* Top: Brand + Close */}
        <div className="relative z-10 flex items-center justify-between w-full mb-6">
          <img
            src="/logos/sara-wordmark.png"
            alt="SARA"
            className="h-4 w-auto opacity-80"
            onError={(e) => {
              e.currentTarget.style.display = "none";
              const fb = e.currentTarget.parentElement?.querySelector("[data-fallback]") as HTMLElement;
              if (fb) fb.style.display = "flex";
            }}
          />
          <div
            data-fallback
            className="hidden items-center gap-1.5 text-white/80 font-semibold text-xs tracking-widest uppercase"
          >
            SARA
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-6 h-6 rounded-full flex items-center justify-center text-white/50 hover:text-white/90 transition-colors cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>

        {/* Content */}
        <div className="relative z-10 text-left">
          <h1
            className="text-2xl sm:text-3xl font-normal text-[#f7f9ff] tracking-[-0.03em]"
            style={{ fontFamily: "'Outfit', 'Helvetica Neue', Arial, sans-serif" }}
          >
            Projects
          </h1>
          <p
            className="mt-1.5 text-xs sm:text-sm font-light tracking-[0.03em] text-white/70"
            style={{ fontFamily: "'Outfit', 'Helvetica Neue', Arial, sans-serif" }}
          >
            Structure for Deep Work
          </p>
        </div>
      </div>
    </div>
  );
};

export default ProjectsIntroModal;
