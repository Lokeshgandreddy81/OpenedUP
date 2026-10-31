import React, { useEffect } from "react";
import { X, ArrowRight } from "lucide-react";

export interface CustomizeIntroModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CustomizeIntroModal: React.FC<CustomizeIntroModalProps> = ({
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

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customize - Skills, Plugins, Providers"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500&display=swap');
      `}</style>

      {/* Main Luxury Card Lockup */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[480px] aspect-[4/5] rounded-2xl overflow-hidden shadow-[0_34px_100px_rgba(0,0,0,0.85)] border border-white/15 isolate flex flex-col justify-between p-6 sm:p-9 select-none"
        style={{
          background: `
            radial-gradient(ellipse 64% 60% at -4% 76%, rgba(255,242,217,.96) 0%, rgba(220,205,181,.75) 25%, rgba(104,105,119,.40) 52%, transparent 78%),
            radial-gradient(ellipse 76% 62% at 2% 108%, rgba(20,190,235,.98) 0%, rgba(17,126,207,.82) 32%, rgba(14,72,150,.45) 61%, transparent 84%),
            radial-gradient(ellipse 80% 62% at 57% 109%, rgba(22,93,184,.90) 0%, rgba(18,66,145,.68) 38%, rgba(16,42,103,.34) 66%, transparent 87%),
            radial-gradient(ellipse 64% 58% at 105% 107%, rgba(128,225,30,.98) 0%, rgba(85,179,34,.78) 33%, rgba(44,111,55,.42) 62%, transparent 85%),
            radial-gradient(ellipse 55% 38% at 100% 59%, rgba(53,33,60,.22) 0%, transparent 78%),
            linear-gradient(155deg, #030405 0%, #020304 56%, #06101b 100%)
          `,
        }}
      >
        {/* Grain Texture Overlay */}
        <div
          className="absolute inset-0 pointer-events-none z-0 opacity-90 mix-blend-soft-light"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 160 160' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='grain'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.92' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23grain)' opacity='.34'/%3E%3C/svg%3E")`,
            backgroundSize: "160px 160px",
          }}
        />

        {/* Subtle Vignette Overlay */}
        <div className="absolute inset-0 pointer-events-none z-0 bg-gradient-to-b from-black/10 via-transparent to-black/30" />

        {/* Top Header: Brand Wordmark + Close Button */}
        <div className="relative z-10 flex items-center justify-between w-full">
          <div className="flex items-center gap-2">
            <img
              src="/logos/sara-wordmark.png"
              alt="SARA"
              className="h-5 sm:h-6 w-auto drop-shadow-[0_0_10px_rgba(190,225,255,0.2)]"
              onError={(e) => {
                e.currentTarget.style.display = "none";
                const fallback = document.getElementById("sara-customize-wordmark-fallback");
                if (fallback) fallback.style.display = "flex";
              }}
            />
            <div
              id="sara-customize-wordmark-fallback"
              className="hidden items-center gap-2 text-white font-semibold text-sm tracking-widest uppercase"
            >
              <svg className="w-4 h-4 fill-white" viewBox="-48 -48 96 96">
                <g transform="scale(0.97) rotate(-12.5)">
                  <path d="M 21.39 -42.00 C 25.60 -41.83, 21.81 -35.60, 20.35 -31.04 C 18.89 -26.48, 18.06 -23.64, 14.09 -19.22 C 10.12 -14.80, 4.10 -12.37, 0.52 -8.96 C -3.06 -5.55, -2.02 -1.72, -3.83 -2.17 C -5.64 -2.62, -7.55 -7.43, -8.52 -11.22 C -9.49 -15.01, -9.12 -18.14, -8.70 -21.13 C -8.28 -24.12, -8.03 -24.01, -6.43 -26.17 C -4.83 -28.33, -6.26 -28.74, -0.70 -31.91 C 4.86 -35.08, 17.18 -42.17, 21.39 -42.00 Z" />
                  <path d="M 21.39 -42.00 C 25.60 -41.83, 21.81 -35.60, 20.35 -31.04 C 18.89 -26.48, 18.06 -23.64, 14.09 -19.22 C 10.12 -14.80, 4.10 -12.37, 0.52 -8.96 C -3.06 -5.55, -2.02 -1.72, -3.83 -2.17 C -5.64 -2.62, -7.55 -7.43, -8.52 -11.22 C -9.49 -15.01, -9.12 -18.14, -8.70 -21.13 C -8.28 -24.12, -8.03 -24.01, -6.43 -26.17 C -4.83 -28.33, -6.26 -28.74, -0.70 -31.91 C 4.86 -35.08, 17.18 -42.17, 21.39 -42.00 Z" transform="rotate(90)" />
                  <path d="M 21.39 -42.00 C 25.60 -41.83, 21.81 -35.60, 20.35 -31.04 C 18.89 -26.48, 18.06 -23.64, 14.09 -19.22 C 10.12 -14.80, 4.10 -12.37, 0.52 -8.96 C -3.06 -5.55, -2.02 -1.72, -3.83 -2.17 C -5.64 -2.62, -7.55 -7.43, -8.52 -11.22 C -9.49 -15.01, -9.12 -18.14, -8.70 -21.13 C -8.28 -24.12, -8.03 -24.01, -6.43 -26.17 C -4.83 -28.33, -6.26 -28.74, -0.70 -31.91 C 4.86 -35.08, 17.18 -42.17, 21.39 -42.00 Z" transform="rotate(180)" />
                  <path d="M 21.39 -42.00 C 25.60 -41.83, 21.81 -35.60, 20.35 -31.04 C 18.89 -26.48, 18.06 -23.64, 14.09 -19.22 C 10.12 -14.80, 4.10 -12.37, 0.52 -8.96 C -3.06 -5.55, -2.02 -1.72, -3.83 -2.17 C -5.64 -2.62, -7.55 -7.43, -8.52 -11.22 C -9.49 -15.01, -9.12 -18.14, -8.70 -21.13 C -8.28 -24.12, -8.03 -24.01, -6.43 -26.17 C -4.83 -28.33, -6.26 -28.74, -0.70 -31.91 C 4.86 -35.08, 17.18 -42.17, 21.39 -42.00 Z" transform="rotate(270)" />
                </g>
              </svg>
              <span>SARA</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white bg-white/10 hover:bg-white/20 border border-white/15 backdrop-blur-md transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Center: Hero Customize Typography */}
        <div className="relative z-10 text-center my-auto px-4">
          <h1
            className="text-4xl sm:text-5xl md:text-6xl font-normal text-[#f7f9ff] tracking-[-0.04em] drop-shadow-[0_0_24px_rgba(179,211,255,0.16)]"
            style={{ fontFamily: "'Outfit', 'Helvetica Neue', Arial, sans-serif" }}
          >
            Customize
          </h1>
          <p
            className="mt-3 sm:mt-4 text-sm sm:text-base md:text-lg font-light tracking-[0.04em] text-white/85 drop-shadow-[0_0_16px_rgba(170,204,255,0.14)]"
            style={{ fontFamily: "'Outfit', 'Helvetica Neue', Arial, sans-serif" }}
          >
            Skills, Plugins, Providers
          </p>
        </div>

        {/* Bottom Action: Explore Button */}
        <div className="relative z-10 flex justify-center pb-2">
          <button
            type="button"
            onClick={onClose}
            className="group flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium tracking-wide text-white/90 bg-white/10 hover:bg-white/20 border border-white/20 hover:border-white/35 backdrop-blur-md transition-all shadow-[0_8px_24px_rgba(0,0,0,0.4)] hover:shadow-cyan-500/20 active:scale-95 cursor-pointer"
          >
            <span>Explore Customize</span>
            <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default CustomizeIntroModal;
