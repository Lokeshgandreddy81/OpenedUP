import React, { useEffect } from "react";
import { X } from "lucide-react";

export const SARA_WORDMARK_LOGO =
  "data:image/png;base64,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";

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
          className="absolute inset-0 pointer-events-none z-0 opacity-60 mix-blend-soft-light"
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
            src={SARA_WORDMARK_LOGO}
            alt="SARA"
            className="h-5 sm:h-[22px] w-auto opacity-95 drop-shadow-[0_0_8px_rgba(255,255,255,0.25)] object-contain"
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
