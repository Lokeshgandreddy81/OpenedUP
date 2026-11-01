import React, { useEffect } from "react";
import { X } from "lucide-react";

export interface FeatureIntroCardProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  backgroundGradient: string;
  autoDismissMs?: number;
}

export const FeatureIntroCard: React.FC<FeatureIntroCardProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  backgroundGradient,
  autoDismissMs = 5000,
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

  // Auto-dismiss timer
  useEffect(() => {
    if (!isOpen || autoDismissMs <= 0) return;
    const timer = setTimeout(onClose, autoDismissMs);
    return () => clearTimeout(timer);
  }, [isOpen, onClose, autoDismissMs]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={`${title} - ${subtitle}`}
      className="fixed inset-0 z-50 flex items-end justify-end p-5 sm:p-7 pointer-events-none"
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500&display=swap');
        @keyframes introSlideIntoScreen {
          0% {
            opacity: 0;
            transform: translateY(28px) scale(0.95);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>

      {/* In-Screen Non-blocking Portrait Spectacle Card */}
      <div
        onClick={onClose}
        className="pointer-events-auto relative w-[285px] sm:w-[315px] aspect-[4/5] rounded-[26px] overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.75)] isolate flex flex-col p-5 sm:p-6 select-none cursor-pointer border-0 outline-none"
        style={{
          animation: "introSlideIntoScreen 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards",
          background: backgroundGradient,
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") onClose();
        }}
      >
        {/* Grain Texture Overlay */}
        <div
          className="absolute inset-0 pointer-events-none z-0 opacity-30 mix-blend-soft-light"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 160 160' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='grain'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.92' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23grain)' opacity='.34'/%3E%3C/svg%3E")`,
            backgroundSize: "160px 160px",
          }}
        />

        {/* Soft Vignette Overlay */}
        <div className="absolute inset-0 pointer-events-none z-0 bg-gradient-to-b from-black/10 via-transparent to-black/35" />

        {/* Top Bar: SARA Brand Logo & Subtle Close */}
        <div className="relative z-10 flex items-center justify-between w-full">
          <img
            src="/logos/sara.png"
            alt="SARA"
            className="h-7 sm:h-8 w-auto max-w-[132px] object-contain brightness-0 invert drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label="Close"
            className="w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-white/40 hover:text-white/95 hover:bg-white/10 transition-colors cursor-pointer border-0"
          >
            <X size={14} />
          </button>
        </div>

        {/* Centered Content: Title & Subtitle */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-3">
          <h1
            className="text-2xl sm:text-[30px] font-normal text-[#f7f9ff] tracking-[-0.035em] leading-tight"
            style={{
              fontFamily: "'Outfit', 'Helvetica Neue', Arial, sans-serif",
              textShadow: "0 1px 0 rgba(255,255,255,0.25), 0 0 24px rgba(179,211,255,0.18)",
            }}
          >
            {title}
          </h1>
          <p
            className="mt-2 text-xs sm:text-[13px] font-light tracking-[0.035em] text-white/75"
            style={{
              fontFamily: "'Outfit', 'Helvetica Neue', Arial, sans-serif",
              textShadow: "0 0 16px rgba(170,204,255,0.14)",
            }}
          >
            {subtitle}
          </p>
        </div>
      </div>
    </div>
  );
};

export default FeatureIntroCard;
