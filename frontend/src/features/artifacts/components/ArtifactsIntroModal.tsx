import React, { useEffect } from "react";
import { X, ArrowRight } from "lucide-react";

export interface ArtifactsIntroModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ArtifactsIntroModal: React.FC<ArtifactsIntroModalProps> = ({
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
      aria-label="Artifacts - Ideas, Made Tangible"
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
            radial-gradient(ellipse 58% 50% at 106% 92%, rgba(216,241,255,.96) 0%, rgba(133,214,238,.83) 21%, rgba(80,158,223,.60) 42%, transparent 73%),
            radial-gradient(ellipse 69% 66% at 100% 62%, rgba(61,83,227,.88) 0%, rgba(49,49,190,.73) 37%, rgba(38,35,127,.42) 65%, transparent 86%),
            radial-gradient(ellipse 74% 73% at 89% 103%, rgba(101,71,204,.72) 0%, rgba(75,47,162,.48) 42%, transparent 75%),
            radial-gradient(ellipse 48% 45% at 72% 44%, rgba(14,29,87,.28) 0%, transparent 78%),
            linear-gradient(105deg, #030405 0%, #040508 43%, #070b1a 70%, #101a34 100%)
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
                const fallback = document.getElementById("sara-artifacts-wordmark-fallback");
                if (fallback) fallback.style.display = "flex";
              }}
            />
            <div
              id="sara-artifacts-wordmark-fallback"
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

        {/* Center: Hero Artifacts Typography */}
        <div className="relative z-10 text-center my-auto px-4">
          <h1
            className="text-4xl sm:text-5xl md:text-6xl font-normal text-[#f7f9ff] tracking-[-0.04em] drop-shadow-[0_0_24px_rgba(179,211,255,0.16)]"
            style={{ fontFamily: "'Outfit', 'Helvetica Neue', Arial, sans-serif" }}
          >
            Artifacts
          </h1>
          <p
            className="mt-3 sm:mt-4 text-sm sm:text-base md:text-lg font-light tracking-[0.04em] text-white/85 drop-shadow-[0_0_16px_rgba(170,204,255,0.14)]"
            style={{ fontFamily: "'Outfit', 'Helvetica Neue', Arial, sans-serif" }}
          >
            Ideas, Made Tangible
          </p>
        </div>

        {/* Bottom Action: Explore Button */}
        <div className="relative z-10 flex justify-center pb-2">
          <button
            type="button"
            onClick={onClose}
            className="group flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium tracking-wide text-white/90 bg-white/10 hover:bg-white/20 border border-white/20 hover:border-white/35 backdrop-blur-md transition-all shadow-[0_8px_24px_rgba(0,0,0,0.4)] hover:shadow-cyan-500/20 active:scale-95 cursor-pointer"
          >
            <span>Explore Artifacts</span>
            <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ArtifactsIntroModal;
