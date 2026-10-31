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
  autoDismissMs = 4500,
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
      aria-modal="true"
      aria-label={`${title} - ${subtitle}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px] transition-opacity duration-300 pointer-events-auto"
      onClick={onClose}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500&display=swap');
        @keyframes introCardPopIn {
          0% {
            opacity: 0;
            transform: scale(0.92) translateY(14px);
          }
          100% {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
      `}</style>

      {/* Optimized Vertical Poster Card */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="relative w-[320px] sm:w-[350px] aspect-[4/5] rounded-[28px] overflow-hidden shadow-[0_28px_80px_rgba(0,0,0,0.85)] isolate flex flex-col p-6 sm:p-7 select-none cursor-pointer border-0 outline-none"
        style={{
          animation: "introCardPopIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards",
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

        {/* Top Bar: Brand Logo & Subtle Close */}
        <div className="relative z-10 flex items-center justify-between w-full">
          <img
            src={SARA_WORDMARK_LOGO}
            alt="SARA"
            className="h-4 sm:h-[18px] w-auto opacity-90 drop-shadow-[0_0_8px_rgba(255,255,255,0.2)] object-contain"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label="Close"
            className="w-7 h-7 rounded-full flex items-center justify-center text-white/40 hover:text-white/95 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Vertically & Horizontally Centered Content */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-4">
          <h1
            className="text-3xl sm:text-[38px] font-normal text-[#f7f9ff] tracking-[-0.035em] leading-tight"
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
