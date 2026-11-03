import React, { useEffect, useRef, useCallback } from "react";
import { X, ArrowRight } from "lucide-react";
import { SaraLogoMark } from "../../benchmarks/components/ui/SaraLogoMark";

export interface WelcomeCinematicModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WelcomeCinematicModal: React.FC<WelcomeCinematicModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [stage, setStage] = React.useState<"video" | "overview">("video");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStage("video");
    }
  }, [isOpen]);

  // References for playback controls to be accessible in the render loop and events
  const playbackRef = useRef({
    paused: false,
    cur: 0,
    offset: 0,
    base: performance.now(),
    seek: (_t: number) => {},
    togglePlay: () => {},
  });

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (stage === "video") {
          setStage("overview");
        } else {
          onClose();
        }
      } else if (e.key === "Enter" && stage === "overview") {
        e.stopPropagation();
        onClose();
      } else if (e.code === "Space" && stage === "video") {
        e.preventDefault();
        playbackRef.current.togglePlay();
      }
    },
    [onClose, stage]
  );

  useEffect(() => {
    if (!isOpen) return;
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleKeyDown]);

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let isDisposed = false;

    // --- CINEMATIC MOTION ENGINE ---
    const W = 1920;
    const H = 1080;
    const LOOP = 10.0;
    const T0 = -0.75;
    const SCENE_END = 15.5;
    const PLAYBACK_RATE = (SCENE_END - T0) / LOOP;

    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const mainCtx: CanvasRenderingContext2D = ctx;

    const TAU = Math.PI * 2;
    const thinkingPetal = new Path2D(
      "M 9.5 -31.5 C 10.5 -31.4, 12.5 -31.2, 13.2 -29.8 C 14.0 -28.2, 14.0 -25.8, 13.8 -24.0 C 13.5 -21.8, 13.0 -19.8, 12.2 -18.0 C 11.2 -16.0, 10.0 -14.5, 8.8 -13.0 C 7.5 -11.4, 6.3 -10.2, 4.8 -9.0 C 3.2 -7.7, 1.8 -6.5, 0.5 -5.5 C -0.8 -4.5, -2.2 -3.2, -3.5 -3.5 C -4.6 -3.8, -5.2 -5.5, -5.8 -7.0 C -6.5 -8.6, -7.0 -10.2, -6.8 -12.0 C -6.7 -14.0, -6.2 -16.0, -5.4 -18.0 C -4.4 -20.2, -3.4 -21.8, -2.0 -23.5 C -0.5 -25.2, 1.2 -26.6, 2.8 -28.0 C 4.5 -29.3, 5.9 -29.9, 7.2 -30.5 C 8.4 -31.1, 8.6 -31.6, 9.5 -31.5 Z"
    );
    const thinkingRing = new Path2D(
      "M 41.1 -10.7 C 42.2 -6.8 43.5 -1.4 43.5 0 C 43.5 8 42 16 39 23.5 C 36 31 31 37.5 25 41.5 C 19 45.5 12 44.5 6 43 C 0 41.5 -7 38.5 -12 35 C -17 31.5 -22 26.5 -26 21 C -30 15.5 -33 9 -34.5 3 C -36 -3 -36 -8.5 -35.5 -10.7 C -35 -12.9 -35.3 -12.5 -34.5 -10 C -33.7 -7.5 -31 -1 -29 3.5 C -27 8 -24 14.5 -20 19.5 C -16 24.5 -11 29.5 -6 32.5 C -1 35.5 5 37.5 11 38.5 C 17 39.5 23 38 28 35 C 33 32 37 27 39.5 22 C 42 17 43 10.5 43 4 C 43 -2.5 42 -7 41.1 -10.7 Z"
    );

    const S = document.createElement("canvas");
    S.width = W;
    S.height = H;
    const sg = S.getContext("2d")!;

    const saraIcon = new Image();
    const saraName = new Image();
    saraIcon.src =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABBCAYAAABhNaJ7AAADkklEQVR42u2bX2hPYRjHP2cN2QWNFiYX2LJllH9Rwi7IMqVcIEXLn5JsF1ZczNAmhBqhFC4oEjUuyET5Mxf+rWSTRXPj3zKhzd/8+bnYq36dzvb7nfM+7+93/vyeu3POe97nfb7ned73+zzve6yvP2NEWbKIuAQRgJ2SnVkBCoG7wGygBxgSFQ+YD/wFYsp4gFdRCIFDyujrgGV71i6pKNtHRo9Vbp6foN2DsHnAWvW1XyZhPMC1sEyCC4EmL2MOQwh0AOP8EHfpAEDH5c5JDybVIaCrbCjQHdRJ8IdAH90ElArvAQZp9rHCxMBSFQISSiwCmgxVC/SRZ2pwqfAAXQUXgGVRBeCDya/v92zwu2nj/QxAB5BDRCtC24ECfFQSG6UGdV/Fc4zeqkyjSmik5I9a6upTiXZ/k2CTCwNPARUak2AlcCQd7mYHYCDwWmPycSIr94CZHgnOamCVyhw/A1fprRZ1mQJgF1AjzNgKgBcO7Z4CJQ73BwDvgOEJ9JRJFEecQmAOcEcYBLuSG8ACh/eeAUUu9HSqOUp0EmwG9moC8Mt2vcmW0dmNL1IgFbnUM9JBl9gk2AmM0FzO6h28wO4dR4GNmoD/VqEjToVjgqGQr5bOWQ7tJgFPNHUdBqqkeUCNYB7wtg/jAVoVWCc1dFWaIEK7BVaaSy7argP2a+j6aIIJ6u7DLQHWuGi/BXjoUVeuWxqdbDp8C5inCcR64ESK0mhLOhkqFQiF44rJ9SU5ivX9l9HobboYKYhIVU+agbm2e+8VBY//eleARSa9IMvDBqaElNmuK+Lyj9Nx98s1dGwzVRIbDHzzOKg2tebHSyHw3CWVFvOCLI+lKgt45GGGthu/0sF4pxieYmpZ1KkIzVBA7AC+ODz/BNSpNpZKZ+PlMnCmj74bbNePPe4L5CZK7NKxPT4VaNFw3zqgNkld54HlfgLgTZKHIJKJ3xLFLcqB8XFzTCNwTNUUfLM1Vg0c8MNWGGk4H9AGTMSnku0jlydsJ0Vv+914kwCUOlBdN9ITdABuar6/IcgA1Ar0cRYf7AyRpvMAi1UWGEgPmCCwZKbMeBMAHNR4t8shWQpcCHjtrBWYHNU/RqrSZbw0E3S7M9MOFIeJCE1Lsl2LSnSKCRkTLEzw/KIyfHpYqXBePwUMC1ga9mxwmO16K7DP78lQtoHT4A3AZgIikjxgDMK/tAU1FyDz62wGgAwAGQCCIv8AE8fRltTKlwAAAAAASUVORK5CYII=";
    saraName.src = "/logos/welcome-sara-wordmark-white-v2.png";

    const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
    const sstep = (a: number, b: number, x: number) => {
      x = clamp((x - a) / (b - a));
      return x * x * (3 - 2 * x);
    };
    const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
    const easeIO = (x: number) => {
      x = clamp(x);
      return x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x);
    };
    const lerp = (a: number, b: number, x: number) => a + (b - a) * x;

    function rng(seed: number) {
      return () => {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    const cv = (w = W, h = H) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      return c;
    };

    const rgba = (c: number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
    const hasFilter = (() => {
      const g = cv(2, 2).getContext("2d")!;
      g.filter = "blur(2px)";
      return g.filter === "blur(2px)";
    })();

    function soft(g: CanvasRenderingContext2D, px: number, fn: () => void) {
      if (hasFilter && px > 0) {
        g.save();
        g.filter = `blur(${px}px)`;
        fn();
        g.restore();
      } else {
        fn();
      }
    }

    function lg(
      g: CanvasRenderingContext2D,
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      stops: [number, string][]
    ) {
      const gr = g.createLinearGradient(x0, y0, x1, y1);
      stops.forEach((s) => gr.addColorStop(s[0], s[1]));
      return gr;
    }

    const LAV = [132, 139, 192];
    const PALE = [210, 222, 238];
    const WHITE = [250, 249, 246];
    const MAG = [166, 142, 190];
    const CYA = [118, 190, 207];
    const AMB = [225, 184, 137];
    const PAL = [WHITE, [190, 205, 226], CYA, MAG, AMB, [143, 153, 198]];

    const PR = (() => {
      const r = rng(99);
      const n = 360;
      const o = {
        n,
        x: new Float32Array(n),
        y: new Float32Array(n),
        z: new Float32Array(n),
        h: new Uint8Array(n),
        p: new Float32Array(n),
        f: new Float32Array(n),
      };
      for (let i = 0; i < n; i++) {
        o.x[i] = r();
        o.y[i] = r();
        o.z[i] = 0.15 + 0.85 * r() * r();
        o.h[i] = Math.floor(r() * PAL.length);
        o.p[i] = r() * TAU;
        o.f[i] = 1 + r() * 4;
      }
      return o;
    })();

    const mod = (x: number, m: number) => ((x % m) + m) % m;

    function dustField(g: CanvasRenderingContext2D, t: number, a: number, mode: number) {
      if (a <= 0) return;
      const n = mode ? 130 : 220;
      for (let i = 0; i < n; i++) {
        const z = PR.z[i];
        const c = PAL[PR.h[i]];
        const tw = 0.55 + 0.45 * Math.sin(t * PR.f[i] + PR.p[i]);
        if (mode === 0) {
          const x = mod(PR.x[i] * W - t * 34 * z, W);
          const y = PR.y[i] * H + Math.sin(t * 0.5 + PR.p[i]) * 8;
          const s = 0.8 + z * 2.4;
          g.fillStyle = rgba(c, 0.75 * tw * z * a);
          g.fillRect(x, y, s, s);
        } else {
          const sp = 420 + z * 1500;
          const span = W * 1.3;
          const x = mod(PR.x[i] * span - t * sp, span) - W * 0.15;
          const y = PR.y[i] * H;
          const len = sp * 0.09 * z + 6;
          g.fillStyle = lg(g, x, 0, x + len, 0, [
            [0, rgba(c, 0)],
            [1, rgba(c, 0.55 * z * tw * a)],
          ]);
          g.fillRect(x, y, len, 1 + z * 1.6);
        }
      }
    }

    function rushStreaks(g: CanvasRenderingContext2D, t: number, a: number) {
      const vx = W / 2;
      const vy = 0.09 * H;
      g.save();
      g.lineCap = "round";
      for (let i = 0; i < 240; i++) {
        const ang = 0.08 * Math.PI + PR.x[i] * 0.84 * Math.PI;
        const z = PR.z[i];
        const c = PAL[PR.h[i]];
        const ph = mod(PR.y[i] + t * (0.16 + z * 0.34), 1);
        const r = ph * ph * 1500 + 8;
        const len = 6 + r * 0.12 * z * 2;
        const x0 = vx + Math.cos(ang) * r;
        const y0 = vy + Math.sin(ang) * r * 0.82;
        const x1 = vx + Math.cos(ang) * (r + len);
        const y1 = vy + Math.sin(ang) * (r + len) * 0.82;
        const al = clamp(ph * 1.6) * (1 - ph * 0.25) * 0.8 * a;
        g.strokeStyle = rgba(c, al);
        g.lineWidth = 0.8 + z * 2.4 * (0.4 + ph);
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
      g.restore();
    }

    function ringBand(
      g: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      w: number,
      a: number,
      c: number[] = [135, 120, 235]
    ) {
      const gr = g.createRadialGradient(x, y, Math.max(0, r - w), x, y, r + w);
      gr.addColorStop(0, rgba(c, 0));
      gr.addColorStop(0.5, rgba(c, a));
      gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r + w, 0, TAU);
      g.fill();
    }

    function godRays(g: CanvasRenderingContext2D, t: number, k: number) {
      if (k <= 0.01) return;
      g.save();
      g.translate(W / 2, H / 2);
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * TAU + t * 0.05 + Math.sin(i * 7.3) * 0.15;
        const wd = 0.035 + 0.03 * Math.abs(Math.sin(i * 3.1));
        const c = PAL[(i * 3) % PAL.length];
        g.save();
        g.rotate(ang);
        const gr = g.createLinearGradient(0, 0, W * 0.75, 0);
        gr.addColorStop(0, rgba(c, 0.1 * k));
        gr.addColorStop(1, rgba(c, 0));
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(W * 0.75, -W * 0.75 * Math.tan(wd));
        g.lineTo(W * 0.75, W * 0.75 * Math.tan(wd));
        g.closePath();
        g.fill();
        g.restore();
      }
      g.restore();
    }

    function shockwaves(g: CanvasRenderingContext2D, t: number, a: number, I: number) {
      if (t < 8.25) return;
      for (let k = 0; k < 3; k++) {
        const ph = mod((t - 8.25) / 2.6 + k / 3, 1);
        const c = k === 0 ? CYA : k === 1 ? MAG : LAV;
        g.save();
        g.translate(W / 2, H / 2);
        g.scale(2, 0.44);
        ringBand(g, 0, 0, ph * 0.62 * W, 18 + ph * 60, (1 - ph) * (1 - ph) * 0.42 * I * a, c);
        g.restore();
      }
    }

    function starFlare(g: CanvasRenderingContext2D, t: number, k: number) {
      if (k <= 0.01) return;
      g.save();
      g.translate(W / 2, H * 0.5);
      const pulse = 0.92 + 0.08 * Math.sin(t * 3.1);
      (
        [
          [0, 0.3 * W, 1.7, WHITE, 0.72],
          [Math.PI / 2, 0.18 * H * 2, 1.3, [210, 220, 235], 0.36],
          [0.5, 0.16 * W, 1.1, CYA, 0.22],
          [-0.5, 0.16 * W, 1.1, MAG, 0.16],
          [Math.PI / 2 + 0.32 + Math.sin(t * 0.4) * 0.1, 0.11 * W, 1.0, AMB, 0.16],
        ] as [number, number, number, number[], number][]
      ).forEach(([ang, len, th, c, al]) => {
        g.save();
        g.rotate(ang);
        const gr = g.createLinearGradient(-len * pulse, 0, len * pulse, 0);
        gr.addColorStop(0, rgba(c, 0));
        gr.addColorStop(0.5, rgba(c, 0.95 * al * k));
        gr.addColorStop(1, rgba(c, 0));
        g.fillStyle = gr;
        g.fillRect(-len * pulse, -th / 2, len * 2 * pulse, th);
        g.restore();
      });
      g.restore();
    }

    function sparks(g: CanvasRenderingContext2D, t: number, a: number, I: number) {
      if (I <= 0.02) return;
      for (let i = 0; i < 150; i++) {
        const z = PR.z[i];
        const c = PAL[PR.h[i]];
        const ph = mod(PR.y[i] + t * (0.07 + z * 0.16), 1);
        const x =
          W / 2 + (PR.x[i] - 0.5) * W * (0.18 + ph * 0.5) + Math.sin(t * 0.8 + PR.p[i]) * 14;
        const y = H * (1.02 - ph * 0.8);
        const al =
          Math.sin(ph * Math.PI) * z * I * a * (0.5 + 0.5 * Math.sin(t * PR.f[i] * 2 + PR.p[i]));
        g.fillStyle = rgba(c, al);
        g.fillRect(x, y, 1 + z * 2.2, 1 + z * 4);
      }
    }

    function crescentFill(
      g: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      R: number,
      t0: number,
      h: number,
      style: string | CanvasGradient
    ) {
      t0 = Math.min(t0, R * (1 + h) * 0.85);
      if (R < 1 || t0 < 0.3) return;
      const d = (2 * R * t0 - t0 * t0) / (2 * R * (1 + h) - 2 * t0);
      const R2 = d + R - t0;
      g.save();
      g.beginPath();
      g.arc(cx, cy, R, 0, TAU);
      g.clip();
      g.beginPath();
      g.rect(cx - R - 60, cy - R - 60, 2 * R + 120, 2 * R + 120);
      g.moveTo(cx + d + R2, cy);
      g.arc(cx + d, cy, R2, 0, TAU);
      g.fillStyle = style;
      g.fill("evenodd");
      g.restore();
    }

    function makeCrescent(
      cw: number,
      ch: number,
      cx: number,
      cy: number,
      R: number,
      t0: number,
      bs: number,
      glowOnly = false,
      hc = 0.55
    ) {
      const c = cv(cw, ch);
      const g = c.getContext("2d")!;
      g.globalCompositeOperation = "lighter";
      const hz = g.createRadialGradient(cx - R * 0.72, cy, 0, cx - R * 0.72, cy, R * 0.85);
      hz.addColorStop(0, "rgba(112,132,190,.34)");
      hz.addColorStop(0.5, "rgba(160,133,188,.09)");
      hz.addColorStop(1, "rgba(78,90,145,0)");
      g.fillStyle = hz;
      g.fillRect(0, 0, cw, ch);
      const layers: [number, number[], number, number][] = [
        [52 * bs, LAV, 0.28, 1.6],
        [20 * bs, [150, 164, 205], 0.46, 1.2],
        [6 * bs, PALE, 0.78, 1.0],
        [0, WHITE, 1, 0.55],
      ];
      const activeLayers: [number, number[], number, number][] = glowOnly
        ? [layers[0], [layers[1][0] * 0.6, layers[1][1], 0.35, 1.2]]
        : layers;
      activeLayers.forEach(([b, col, a, tk]) => {
        const style = lg(g, cx - R, 0, cx + R * 0.62, 0, [
          [0, rgba(col, a)],
          [0.5, rgba(col, a * 0.65)],
          [1, rgba(col, 0)],
        ]);
        soft(g, b, () => crescentFill(g, cx, cy, R, t0 * tk, hc, style));
      });
      if (glowOnly) {
        g.globalCompositeOperation = "destination-out";
        g.fillStyle = "#000";
        g.beginPath();
        g.arc(cx + 6, cy, R - 3, 0, TAU);
        g.fill();
      }
      return c;
    }

    const CRES = { cx: 0.42 * W, cy: 0.47 * H, R: 0.33 * H, t0: 13 };
    const crescentBig = makeCrescent(W, H, CRES.cx, CRES.cy, CRES.R, CRES.t0, 1, true, 0.7);
    const crescentMini = makeCrescent(400, 400, 200, 200, 100, 5, 0.35);

    const SP = (() => {
      const r = rng(11);
      const n = 900;
      const a = {
        u: new Float32Array(n),
        v: new Float32Array(n),
        a: new Float32Array(n),
        f: new Float32Array(n),
        p: new Float32Array(n),
      };
      for (let i = 0; i < n; i++) {
        a.u[i] = r();
        a.v[i] = (r() + r() + r() - 1.5) * 2.4;
        a.a[i] = 0.25 + r() * 0.65;
        a.f[i] = 5 + r() * 9;
        a.p[i] = r() * TAU;
      }
      return a;
    })();

    function drawTrail(
      g: CanvasRenderingContext2D,
      x: number,
      y: number,
      len: number,
      angle: number,
      t: number,
      width = 2,
      alpha = 1,
      speckle = true
    ) {
      if (len < 2) return;
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.fillStyle = lg(g, -len, 0, 0, 0, [
        [0, "rgba(190,188,230,0)"],
        [0.3, `rgba(200,198,238,${0.4 * alpha})`],
        [1, `rgba(240,238,255,${0.9 * alpha})`],
      ]);
      g.fillRect(-len, -width / 2, len, width);
      g.fillStyle = lg(g, -len * 0.7, 0, 0, 0, [
        [0, "rgba(150,90,255,0)"],
        [0.5, `rgba(150,90,255,${0.22 * alpha})`],
        [1, `rgba(100,214,255,${0.5 * alpha})`],
      ]);
      g.fillRect(-len * 0.7, -width * 0.9, len * 0.7, width * 1.8);
      if (speckle) {
        const n = Math.min(SP.u.length, Math.floor(len / 1.6));
        for (let i = 0; i < n; i++) {
          const u = SP.u[i] * len;
          const fl = 0.5 + 0.5 * Math.sin(t * SP.f[i] + SP.p[i]);
          g.fillStyle = `rgba(235,234,255,${
            Math.min(1, SP.a[i] * 1.35) * fl * alpha * (1 - (0.4 * u) / len)
          })`;
          const sp = Math.max(1, width / 2.6);
          g.fillRect(-u, SP.v[i] * sp - 0.5, 1.6, 1.6);
        }
      }
      g.restore();
    }

    function drawThinkingMark(
      g: CanvasRenderingContext2D,
      x: number,
      y: number,
      scale = 1,
      alpha = 1,
      time = 0,
      ringAlpha = 1,
      coreAlpha = 1
    ) {
      if (alpha <= 0) return;
      const unit = (60 * scale) / 80;
      const motionTime = time * 0.2;
      g.save();
      g.globalAlpha *= alpha;
      g.translate(x, y);
      g.scale(unit, unit);
      if (ringAlpha > 0.001) {
        g.save();
        g.rotate((-28 * Math.PI) / 180);
        g.scale(1, 0.62);
        g.rotate((TAU * motionTime) / 0.52);
        g.globalAlpha *= ringAlpha * 0.88;
        g.fillStyle = "#fff";
        g.fill(thinkingRing);
        g.rotate(Math.PI);
        g.fill(thinkingRing);
        g.restore();
      }
      if (coreAlpha > 0.001) {
        g.save();
        g.rotate((TAU * motionTime) / 0.3);
        g.globalAlpha *= coreAlpha;
        g.fillStyle = "#fff";
        for (let i = 0; i < 4; i++) {
          g.fill(thinkingPetal);
          g.rotate(Math.PI / 2);
        }
        g.restore();
      }
      g.restore();
    }

    function drawSettledSaraMark(
      g: CanvasRenderingContext2D,
      x: number,
      y: number,
      scale = 1,
      alpha = 1
    ) {
      if (!saraIcon.complete || !saraIcon.naturalWidth || alpha <= 0) return;
      const size = 60 * scale;
      g.save();
      g.globalAlpha *= alpha;
      g.translate(x, y);
      g.rotate((-12.5 * Math.PI) / 180);
      g.drawImage(saraIcon, -size / 2, -size / 2, size, size);
      g.restore();
    }

    function drawEndCard(g: CanvasRenderingContext2D, t: number) {
      const reveal = sstep(10.35, 11.0, t);
      if (reveal <= 0) return;
      const u = sstep(10.45, 11.75, t);
      const p0 = [W * 0.5, H * 0.408];
      const p1 = [W * 0.37, H * 0.31];
      const p2 = [W * 0.17, H * 0.15];
      const p3 = [W * 0.095, H * 0.09];
      const v = 1 - u;
      const x =
        v * v * v * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0];
      const y =
        v * v * v * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1];
      const iconScale = lerp(1.08, 0.92, easeOut(u));
      const ringFade = 1 - sstep(0.76, 0.98, u);
      const logoResolve = sstep(0.78, 0.99, u);

      g.save();
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = reveal;
      drawThinkingMark(g, x, y, iconScale, 1, t, ringFade, 1 - logoResolve);
      drawSettledSaraMark(g, x, y, iconScale, logoResolve);

      const nameIn = sstep(11.78, 12.04, t);
      if (nameIn > 0 && saraName.complete && saraName.naturalWidth) {
        // Keep the wordmark readable after the 1920px animation canvas is
        // scaled down to the modal's display width.
        const iw = 260;
        const ih = (iw * saraName.naturalHeight) / saraName.naturalWidth;
        g.globalAlpha = reveal * nameIn;
        g.drawImage(saraName, W * 0.095 + 70, H * 0.09 - ih / 2, iw, ih);
      }

      const titleIn = sstep(11.95, 12.62, t);
      if (titleIn > 0) {
        g.globalAlpha = titleIn;
        const titleEase = easeOut(titleIn);
        g.translate(W / 2, H * 0.52 + (1 - titleEase) * 18);
        g.scale(0.985 + 0.015 * titleEase, 0.985 + 0.015 * titleEase);
        g.font = '500 108px Manrope, "Helvetica Neue", system-ui, sans-serif';
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = "rgba(248,248,247,.98)";
        g.shadowColor = "rgba(197,215,229,.10)";
        g.shadowBlur = 3;
        g.fillText("Welcome", 0, 0);
      }
      g.restore();
    }

    const stars = (() => {
      const r = rng(5);
      return Array.from({ length: 26 }, () => [r() * W, r() * H, 0.15 + r() * 0.35]);
    })();

    function drawA(g: CanvasRenderingContext2D, t: number, a: number) {
      if (a <= 0) return;
      g.save();
      g.globalAlpha = a;
      stars.forEach((s) => {
        g.fillStyle = `rgba(220,220,255,${s[2]})`;
        g.fillRect(s[0], s[1], 1.5, 1.5);
      });
      const q = clamp((t - T0) / 2.9);
      const pa = sstep(-0.8, -0.25, t);
      const R = lerp(0.05 * H, CRES.R, easeIO(q));
      const hh = -0.85 + 1.5 * easeIO((t + 0.5) / 3.4);
      const xl = lerp(0.25 * W, 0.234 * W, easeOut(q));
      const cy = lerp(0.52 * H, 0.47 * H, easeOut(q));
      const cx = xl + R;
      const t0 = lerp(34, 7, sstep(0.6, 4.2, t));
      const sgScale = R / CRES.R;

      g.save();
      g.globalAlpha = a * pa * (0.35 + 0.65 * clamp(q * 1.6));
      g.translate(xl - 10 * sgScale, cy);
      g.scale(sgScale, sgScale);
      g.translate(-(CRES.cx - CRES.R), -CRES.cy);
      g.drawImage(crescentBig, 0, 0);
      g.restore();

      g.save();
      g.globalAlpha = a * pa;
      (
        [
          [t0 * 2.1, MAG, 0.045],
          [t0, LAV, 0.12],
          [t0 * 0.6, [150, 166, 207], 0.24],
          [clamp(t0 * 0.35, 4.5, 11), PALE, 0.78],
          [clamp(t0 * 0.2, 2.6, 5.5), WHITE, 1],
        ] as [number, number[], number][]
      ).forEach(([k, col, al]) =>
        crescentFill(
          g,
          cx,
          cy,
          R,
          k,
          hh,
          lg(g, xl, 0, cx + hh * R, 0, [
            [0, rgba(col, al)],
            [0.55, rgba(col, al * 0.85)],
            [0.82, rgba(CYA, al * 0.45)],
            [1, rgba(CYA, 0)],
          ])
        )
      );
      g.restore();

      const f = sstep(1.5, 4.2, t);
      if (f > 0) {
        ringBand(g, 0.905 * W, 0.49 * H, 0.27 * H, 45, 0.075 * f);
        ringBand(g, 1.0 * W, 0.5 * H, 0.42 * H, 60, 0.05 * f);
        const hz = g.createRadialGradient(0.87 * W, 0.52 * H, 0, 0.87 * W, 0.52 * H, 0.22 * H);
        hz.addColorStop(0, `rgba(110,92,230,${0.09 * f})`);
        hz.addColorStop(1, "rgba(110,92,230,0)");
        g.fillStyle = hz;
        g.fillRect(0.6 * W, 0.2 * H, 0.4 * W, 0.6 * H);
        const sb = 0.21 + 0.6 * easeIO((t - 2.4) / 3.2);
        const sm = 0.2 + 0.29 * easeIO((t - 2.6) / 3);
        g.save();
        g.globalAlpha = a * clamp(f * 1.6);
        g.translate(0.87 * W, 0.52 * H);
        g.scale(sb, sb);
        g.drawImage(crescentMini, -200, -200);
        g.restore();
        g.save();
        g.globalAlpha = a * clamp(f * 1.2) * 0.8;
        g.translate(0.72 * W, 0.52 * H);
        g.scale(sm, sm);
        g.drawImage(crescentMini, -200, -200);
        g.restore();

        const ax0 = 0.234 * W;
        const ay0 = 0.5 * H;
        const bx = 0.87 * W;
        const by = 0.52 * H;
        (
          [
            [0.42, 70, CYA, 0.05],
            [0.56, 120, MAG, 0.04],
            [0.68, 44, AMB, 0.07],
            [0.8, 90, LAV, 0.05],
            [0.94, 160, CYA, 0.03],
            [1.08, 60, MAG, 0.05],
          ] as [number, number, number[], number][]
        ).forEach(([u, r, c, al]) => {
          const gx = lerp(ax0, bx, u);
          const gy = lerp(ay0, by, u);
          ringBand(g, gx, gy, r, r * 0.22, al * f, c);
          const gr = g.createRadialGradient(gx, gy, 0, gx, gy, r * 0.9);
          gr.addColorStop(0, rgba(c, al * 0.35 * f));
          gr.addColorStop(1, rgba(c, 0));
          g.fillStyle = gr;
          g.beginPath();
          g.arc(gx, gy, r * 0.9, 0, TAU);
          g.fill();
        });
        ringBand(g, 0.87 * W, 0.52 * H, 0.12 * H, 8, 0.1 * f, MAG);
        ringBand(g, 0.87 * W, 0.52 * H, 0.13 * H, 6, 0.1 * f, CYA);
      }

      dustField(g, t, a, 0);
      const sx = (0.083 + 0.0525 * t) * W;
      const sy = 0.527 * H;
      drawTrail(g, sx, sy, sx, 0, t, 2.6, 1);
      drawThinkingMark(g, sx, sy, 0.82, 1, t);
      g.restore();
    }

    function strand(g: CanvasRenderingContext2D, top: boolean, dx: number, dy: number) {
      g.beginPath();
      if (top) {
        g.moveTo(0.27 * W + dx, -0.03 * H + dy);
        g.bezierCurveTo(
          0.4 * W + dx,
          0.1 * H + dy,
          0.6 * W + dx,
          0.24 * H + dy,
          0.78 * W + dx,
          0.345 * H + dy
        );
      } else {
        g.moveTo(0.19 * W + dx, 1.03 * H + dy);
        g.bezierCurveTo(
          0.38 * W + dx,
          0.86 * H + dy,
          0.6 * W + dx,
          0.68 * H + dy,
          0.77 * W + dx,
          0.57 * H + dy
        );
      }
    }

    function makeArcsB() {
      const c = cv();
      const g = c.getContext("2d")!;
      g.globalCompositeOperation = "lighter";
      g.lineCap = "round";
      [true, false].forEach((top) => {
        const y0 = top ? 0 : H;
        const y1 = top ? 0.38 * H : 0.54 * H;
        const col = (a: number, tn: number[] | null) => {
          const c0 = tn || [225, 230, 238];
          const c1 = tn || [170, 185, 211];
          const c2 = tn || [118, 137, 174];
          return lg(g, 0, y0, 0, y1, [
            [0, rgba(c0, a)],
            [0.5, rgba(c1, a * 0.6)],
            [1, rgba(c2, a * 0.14)],
          ]);
        };
        const dir = top ? 1 : -1;
        const strands: [number, number, number, number[] | null][] = [
          [0, 0, 1, null],
          [0, 18 * dir, 0.32, CYA],
          [0, 36 * dir, 0.13, MAG],
          [-10, 66 * dir, 0.12, [150, 158, 194]],
          [8, -16 * dir, 0.16, AMB],
        ];
        strands.forEach(([dx, dy, k, tn]) => {
          (
            [
              [130, 0.035],
              [70, 0.075],
              [34, 0.13],
              [15, 0.28],
              [6.5, 0.62],
              [2.6, 0.92],
            ] as [number, number][]
          ).forEach(([w, a], i) => {
            soft(g, i < 4 ? w * 0.5 : 0, () => {
              g.strokeStyle = col(a * k, tn);
              g.lineWidth = w * (k < 1 ? 0.55 : 1);
              strand(g, top, dx, dy);
              g.stroke();
            });
          });
        });
      });
      return c;
    }

    const arcsB = makeArcsB();
    const arcsTmp = cv();
    const hazeB = (() => {
      const c = cv();
      const g = c.getContext("2d")!;
      g.globalCompositeOperation = "lighter";
      const style = lg(g, 0, 0, W, 0, [
        [0, "rgba(116,139,182,0)"],
        [0.08, "rgba(116,139,182,.09)"],
        [0.45, "rgba(105,127,166,.05)"],
        [0.9, "rgba(90,107,140,.02)"],
        [1, "rgba(90,85,180,0)"],
      ]);
      soft(g, 14, () => {
        g.fillStyle = style;
        g.fillRect(0, 0.47 * H, W, 0.018 * H);
      });
      soft(g, 46, () => {
        g.fillStyle = style;
        g.fillRect(0, 0.455 * H, W, 0.05 * H);
      });
      return c;
    })();

    function drawB(g: CanvasRenderingContext2D, t: number, a: number) {
      if (a <= 0) return;
      const p = sstep(5.9, 10.4, t);
      const b = 0.35 + 0.65 * sstep(5.8, 8.6, t);
      const tg = arcsTmp.getContext("2d")!;
      tg.globalCompositeOperation = "source-over";
      tg.clearRect(0, 0, W, H);
      tg.drawImage(arcsB, 0, 0);
      const rx = lerp(0.5 * W, 0.9 * W, p);
      tg.globalCompositeOperation = "destination-in";
      tg.fillStyle = lg(tg, rx - 0.22 * W, 0, rx, 0, [
        [0, "#000"],
        [1, "rgba(0,0,0,0)"],
      ]);
      tg.fillRect(0, 0, W, H);
      g.save();
      g.globalAlpha = a * b;
      g.drawImage(arcsTmp, 0, 0);
      g.globalAlpha = a * (0.45 + 0.55 * b);
      g.drawImage(hazeB, 0, 0);
      g.globalAlpha = a;
      dustField(g, t, a, 1);
      const sx = (0.37175 + 0.022 * (t - 5.5)) * W;
      const sy = lerp(0.527, 0.455, sstep(5.5, 11.55, t)) * H;
      drawTrail(g, sx, sy, 0.19 * W, 0, t, 3, 1, false);
      drawThinkingMark(g, sx, sy, 0.9, 1, t);
      g.restore();
    }

    const TUN = { cl: 0.47 * W, cr: 0.53 * W, ty: 0.1 * H, ey: 0.86 * H };
    const TUNHUE = [
      [112, 143, 183],
      [139, 149, 184],
      [96, 166, 190],
      [151, 136, 174],
      [120, 145, 187],
      [90, 184, 199],
    ];

    function sidePanel(g: CanvasRenderingContext2D, mirror: boolean, seed: number) {
      const r = rng(seed);
      g.save();
      if (mirror) {
        g.translate(W, 0);
        g.scale(-1, 1);
      }
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(TUN.cl, 0);
      g.lineTo(TUN.cl, TUN.ty);
      g.lineTo(0, TUN.ey);
      g.closePath();
      g.clip();
      let x = -10;
      while (x < TUN.cl) {
        const w = 40 + r() * 150;
        const a = 0.42 + r() * 0.45;
        const hc = TUNHUE[Math.floor(r() * TUNHUE.length)];
        g.fillStyle = lg(g, 0, 0, 0, TUN.ey, [
          [0, rgba(hc, a)],
          [0.55, rgba(hc, a * 0.55)],
          [1, rgba(hc, a * 0.12)],
        ]);
        g.fillRect(x, 0, w, H);
        x += w * (0.4 + r() * 0.6);
      }
      g.restore();
    }

    const tunCols = (() => {
      const c = cv();
      const g = c.getContext("2d")!;
      g.fillStyle = "#04030a";
      g.fillRect(0, 0, W, H);
      soft(g, 18, () => {
        sidePanel(g, false, 7);
        sidePanel(g, true, 19);
      });
      return c;
    })();

    const tunLines = (() => {
      const c = cv();
      const g = c.getContext("2d")!;
      g.globalCompositeOperation = "lighter";
      g.lineCap = "round";
      const { cl, cr, ty, ey } = TUN;
      [false, true].forEach((m) => {
        g.save();
        if (m) {
          g.translate(W, 0);
          g.scale(-1, 1);
        }
        g.beginPath();
        g.moveTo(0, ey);
        g.lineTo(cl, ty);
        g.lineTo(cl, H);
        g.lineTo(0, H);
        g.closePath();
        g.fillStyle = lg(g, 0, ty, 0, H, [
          [0, "rgba(80,103,139,.38)"],
          [0.6, "rgba(56,75,110,.16)"],
          [1, "rgba(24,34,53,.03)"],
        ]);
        g.fill();
        soft(g, 20, () => {
          g.strokeStyle = "rgba(132,158,194,.28)";
          g.lineWidth = 64;
          g.beginPath();
          g.moveTo(-20, ey + 20);
          g.lineTo(cl, ty);
          g.stroke();
        });
        g.strokeStyle = "rgba(160,179,205,.24)";
        g.lineWidth = 22;
        g.beginPath();
        g.moveTo(-20, ey + 20);
        g.lineTo(cl, ty);
        g.stroke();
        g.strokeStyle = "rgba(208,220,230,.22)";
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(-20, ey + 20);
        g.lineTo(cl, ty);
        g.stroke();

        soft(g, 6, () => {
          g.strokeStyle = "rgba(196,210,225,.42)";
          g.lineWidth = 18;
          g.beginPath();
          g.moveTo(cl, ty);
          g.lineTo(0.385 * W, -6);
          g.stroke();
        });
        g.strokeStyle = "rgba(244,246,246,.78)";
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(cl, ty);
        g.lineTo(0.385 * W, -6);
        g.stroke();
        g.restore();
      });

      g.fillStyle = lg(g, 0, ty, 0, H, [
        [0, "rgba(80,80,130,.45)"],
        [1, "rgba(10,10,24,0)"],
      ]);
      g.fillRect(cl, 0, cr - cl, H);

      [cl, cr].forEach((x) => {
        soft(g, 8, () => {
          g.strokeStyle = lg(g, 0, ty, 0, H, [
            [0, "rgba(145,169,198,.42)"],
            [1, "rgba(106,137,170,.17)"],
          ]);
          g.lineWidth = 40;
          g.beginPath();
          g.moveTo(x, ty);
          g.lineTo(x, H);
          g.stroke();
        });
        soft(g, 14, () => {
          g.strokeStyle = "rgba(132,151,189,.10)";
          g.lineWidth = 80;
          g.beginPath();
          g.moveTo(x, ty);
          g.lineTo(x, H);
          g.stroke();
        });
        g.strokeStyle = lg(g, 0, ty, 0, H, [
          [0, "rgba(225,244,255,.98)"],
          [0.7, "rgba(190,215,255,.75)"],
          [1, "rgba(150,160,235,.45)"],
        ]);
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(x, ty);
        g.lineTo(x, H);
        g.stroke();
      });
      return c;
    })();

    function drawC(g: CanvasRenderingContext2D, t: number, a: number) {
      if (a <= 0) return;
      const k = clamp((t - 11.5) / 4);
      const sc = 1 + 0.035 * k;
      const fl = 0.92 + 0.08 * Math.sin(t * 2.6);
      g.save();
      g.globalAlpha = a;
      g.translate(W / 2, TUN.ty);
      g.scale(sc, sc);
      g.translate(-W / 2, -TUN.ty);
      g.globalAlpha = a * fl * 0.72;
      g.drawImage(tunCols, Math.sin(t * 0.9) * 5, 0);
      g.globalAlpha = a * 0.5;
      g.drawImage(tunLines, 0, 0);
      g.restore();

      g.save();
      g.globalAlpha = a;
      rushStreaks(g, t, a);
      const cTravel = sstep(7.45, 9.15, t);
      const sy = lerp(lerp(0.514, 0.506, sstep(6.35, 8.0, t)), 0.46, sstep(8.0, 9.15, t)) * H;
      const sx = lerp(0.4135, 0.5, cTravel) * W;
      drawTrail(g, sx, sy, 0.06 * H, -Math.PI / 2, t, 1.6, 0.8, false);
      drawThinkingMark(g, sx, sy, 0.72, 1, t);
      g.restore();
    }

    function makeConvArc(top: boolean, tint?: number[]) {
      const c = cv();
      const g = c.getContext("2d")!;
      g.globalCompositeOperation = "lighter";
      g.lineCap = "round";
      g.lineJoin = "round";
      const cx = W / 2;
      const half = (top ? 0.38 : 0.44) * W;
      const r = top ? 0.874 * H : 1.05 * H;
      const cy = top ? 0.49 * H - r : 0.5 * H + r;
      const pts: [number, number][] = [];
      for (let i = 0; i <= 80; i++) {
        const x = cx - half + (i / 80) * 2 * half;
        const dx = x - cx;
        const dy = Math.sqrt(Math.max(0, r * r - dx * dx));
        pts.push([x, top ? cy + dy : cy - dy]);
      }
      const path = () => {
        g.beginPath();
        pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      };
      const col = (a: number, k: number) => {
        const clr = k > 3 ? "239,240,238" : "145,159,191";
        return lg(g, cx - half, 0, cx + half, 0, [
          [0, `rgba(${clr},0)`],
          [0.14, `rgba(${clr},${a * 0.55})`],
          [0.5, `rgba(${clr},${a})`],
          [0.86, `rgba(${clr},${a * 0.55})`],
          [1, `rgba(${clr},0)`],
        ]);
      };
      const layers: [number, number][] = tint
        ? [
            [16, 0.22],
            [6, 0.5],
            [2.4, 0.88],
          ]
        : [
            [150, top ? 0.1 : 0.2],
            [74, top ? 0.18 : 0.3],
            [34, top ? 0.3 : 0.46],
            [14, 0.55],
            [5, 0.9],
            [2, 1],
          ];
      layers.forEach(([w, a], i) =>
        soft(g, !tint && i < 4 ? w * 0.3 : tint ? 3 : 0, () => {
          g.strokeStyle = tint
            ? lg(g, cx - half, 0, cx + half, 0, [
                [0, rgba(tint, 0)],
                [0.2, rgba(tint, a * 0.6)],
                [0.5, rgba(tint, a)],
                [0.8, rgba(tint, a * 0.6)],
                [1, rgba(tint, 0)],
              ])
            : col(a, w);
          g.lineWidth = w;
          path();
          g.stroke();
        })
      );
      return c;
    }

    const convTop = makeConvArc(true);
    const convBot = makeConvArc(false);
    const convTopC = makeConvArc(true, CYA);
    const convTopM = makeConvArc(true, MAG);
    const convBotC = makeConvArc(false, CYA);
    const convBotM = makeConvArc(false, MAG);

    const beams = (() => {
      const c = cv();
      const g = c.getContext("2d")!;
      g.globalCompositeOperation = "lighter";
      soft(g, 22, () => {
        g.fillStyle = lg(g, W / 2, 0.52 * H, W, 0.05 * H, [
          [0, "rgba(190,205,224,.34)"],
          [1, "rgba(130,151,185,.08)"],
        ]);
        g.beginPath();
        g.moveTo(0.5 * W, 0.5 * H);
        g.lineTo(1.02 * W, -0.03 * H);
        g.lineTo(1.02 * W, 0.27 * H);
        g.closePath();
        g.fill();

        g.fillStyle = lg(g, W / 2, 0.52 * H, 0, 0.15 * H, [
          [0, "rgba(170,189,213,.22)"],
          [1, "rgba(120,140,176,.04)"],
        ]);
        g.beginPath();
        g.moveTo(0.5 * W, 0.52 * H);
        g.lineTo(-0.02 * W, 0.08 * H);
        g.lineTo(-0.02 * W, 0.3 * H);
        g.closePath();
        g.fill();
      });
      return c;
    })();

    function drawD(g: CanvasRenderingContext2D, t: number, a: number) {
      if (a <= 0) return;
      const e = easeOut((t - 8.4) / 1.2);
      const off = 0.35 * H * (1 - e);
      const I =
        sstep(8.15, 9.2, t) * (1 - sstep(10.35, 11.5, t)) * (0.92 + 0.08 * Math.sin(t * 1.7));
      const sx = lerp(0.436, 0.5, e);

      g.save();
      g.globalAlpha = a;
      const bg = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, (0.95 * W) / 2);
      bg.addColorStop(0, `rgba(96,84,200,${0.1 * I})`);
      bg.addColorStop(1, "rgba(96,84,200,0)");
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      g.globalAlpha = a * I * 0.6 * (0.8 + 0.2 * Math.sin(t * 2.3 + 1));
      g.drawImage(beams, 0, 0);

      g.globalAlpha = a;
      g.save();
      g.globalAlpha = a * 0.5;
      g.drawImage(convTop, 0, -off);
      g.drawImage(convBot, 0, off);
      g.globalAlpha = a * 0.5 * (0.5 + 0.5 * I);
      g.drawImage(convTopC, 0, -off + 7);
      g.drawImage(convTopM, 0, -off - 8);
      g.drawImage(convBotC, 0, off - 7);
      g.drawImage(convBotM, 0, off + 8);
      g.restore();

      godRays(g, t, a * I);
      shockwaves(g, t, a, I);

      (
        [
          [2.1, 0.34, 0.5],
          [3.2, 0.7, 0.2],
        ] as [number, number, number][]
      ).forEach(([sxS, syS, k]) => {
        g.save();
        g.translate(W / 2, H * 0.5);
        g.scale(sxS, syS);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, 0.5 * H);
        gr.addColorStop(0, `rgba(255,255,255,${0.9 * I * k})`);
        gr.addColorStop(0.18, `rgba(207,220,235,${0.34 * I * k})`);
        gr.addColorStop(0.36, `rgba(179,147,181,${0.09 * I * k})`);
        gr.addColorStop(0.6, `rgba(106,131,177,${0.11 * I * k})`);
        gr.addColorStop(1, "rgba(100,85,220,0)");
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, 0.5 * H, 0, TAU);
        g.fill();
        g.restore();
      });

      starFlare(g, t, a * I * 0.7);
      sparks(g, t, a, I);

      const sy = (0.46 - 0.04 * (t - 9.15)) * H;
      drawTrail(g, sx, sy, Math.min(0.36 * H, H - sy + 20), -Math.PI / 2, t, 4.6, 1);
      drawThinkingMark(g, sx, sy, 0.84, 1, t);
      g.restore();
    }

    function drawWelcomeBackground(g: CanvasRenderingContext2D, t: number) {
      const a = sstep(9.8, 11.8, t);
      if (a <= 0) return;
      g.save();
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = a;
      g.fillStyle = "#030405";
      g.fillRect(0, 0, W, H);

      const cobalt = g.createRadialGradient(W * 0.06, H * 0.04, 0, W * 0.06, H * 0.04, W * 0.68);
      cobalt.addColorStop(0, "rgba(48,102,205,.82)");
      cobalt.addColorStop(0.28, "rgba(29,70,151,.61)");
      cobalt.addColorStop(0.62, "rgba(13,37,89,.35)");
      cobalt.addColorStop(1, "rgba(5,14,34,0)");
      g.fillStyle = cobalt;
      g.fillRect(0, 0, W, H);

      const bluePool = g.createRadialGradient(W * 0.91, H * 1.04, 0, W * 0.91, H * 1.04, W * 0.78);
      bluePool.addColorStop(0, "rgba(194,220,255,.98)");
      bluePool.addColorStop(0.16, "rgba(133,177,246,.94)");
      bluePool.addColorStop(0.39, "rgba(59,111,205,.80)");
      bluePool.addColorStop(0.67, "rgba(24,59,133,.49)");
      bluePool.addColorStop(1, "rgba(8,21,53,0)");
      g.fillStyle = bluePool;
      g.fillRect(0, 0, W, H);

      const softBlue = g.createRadialGradient(W * 0.71, H * 0.88, 0, W * 0.71, H * 0.88, W * 0.46);
      softBlue.addColorStop(0, "rgba(77,132,225,.28)");
      softBlue.addColorStop(1, "rgba(30,65,145,0)");
      g.fillStyle = softBlue;
      g.fillRect(0, 0, W, H);

      g.globalCompositeOperation = "soft-light";
      g.globalAlpha = a * 0.27;
      g.fillStyle = grain[Math.floor(t * 24) % grain.length];
      g.fillRect(0, 0, W, H);

      g.globalCompositeOperation = "source-over";
      g.globalAlpha = a;
      const edge = g.createLinearGradient(0, 0, 0, H);
      edge.addColorStop(0, "rgba(0,0,0,.08)");
      edge.addColorStop(0.22, "rgba(0,0,0,0)");
      edge.addColorStop(0.75, "rgba(0,0,0,0)");
      edge.addColorStop(1, "rgba(0,8,20,.06)");
      g.fillStyle = edge;
      g.fillRect(0, 0, W, H);
      g.restore();
    }

    const FONT = '400 100px Manrope, "Helvetica Neue", system-ui, sans-serif';
    interface TextLayout {
      str: string;
      y: number;
      size: number;
      color: number[];
      tIn: number;
      tOut: number;
      stagger: number;
      letters: { ch: string; x: number; d: number; i: number }[];
    }

    function layout(
      str: string,
      centerX: number,
      y: number,
      widthFrac: number,
      color: number[],
      tIn: number,
      spread: number,
      tOut: number,
      stagger: number
    ): TextLayout {
      mainCtx.font = FONT;
      const w100 = mainCtx.measureText(str).width;
      const size = (100 * (widthFrac * W)) / w100;
      mainCtx.font = FONT.replace("100px", size + "px");
      const x = centerX - mainCtx.measureText(str).width / 2;
      const r = rng(str.length * 31 + 3);
      const letters: { ch: string; x: number; d: number; i: number }[] = [];
      for (let i = 0; i < str.length; i++) {
        letters.push({
          ch: str[i],
          x: x + mainCtx.measureText(str.slice(0, i)).width,
          d: r() * spread,
          i,
        });
      }
      return { str, y, size, color, tIn, tOut, stagger, letters };
    }

    let texts: TextLayout[] = [];
    function buildTexts() {
      texts = [
        layout(
          "See what’s possible",
          0.73 * W,
          0.303 * H,
          0.235,
          [221, 228, 240],
          -0.3,
          0.55,
          2.9,
          0.045
        ),
        layout(
          "Shape what comes next",
          0.27 * W,
          0.362 * H,
          0.3,
          [236, 240, 247],
          7.1,
          0.42,
          8.35,
          0.025
        ),
      ];
    }

    function drawTexts(g: CanvasRenderingContext2D, t: number) {
      g.save();
      g.globalCompositeOperation = "source-over";
      g.textBaseline = "middle";
      texts.forEach((T) => {
        g.font = FONT.replace("100px", T.size + "px");
        T.letters.forEach((L) => {
          if (L.ch === " ") return;
          const ai = clamp((t - T.tIn - L.d) / 0.35);
          const ao = 1 - clamp((t - T.tOut - L.i * T.stagger) / 0.3);
          const a = ai * ao;
          if (a <= 0.01) return;
          const fa = a * 0.98;
          g.shadowColor = "rgba(173,194,219,.14)";
          g.shadowBlur = 2;
          g.fillStyle = rgba(T.color, fa);
          g.fillText(L.ch, L.x, T.y);
          g.shadowBlur = 0;
        });
      });
      g.restore();
    }

    const mk = (d: number) => {
      const c = cv((W / d) | 0, (H / d) | 0);
      return { c, g: c.getContext("2d")! };
    };

    const M2 = mk(2);
    const M4 = mk(4);
    const M8 = mk(8);
    const M16 = mk(16);
    const M32 = mk(32);
    const SK = mk(16);
    const SKB = mk(16);
    const CH = [0, 1, 2].map(() => {
      const c = cv();
      return { c, g: c.getContext("2d")! };
    });

    const grain = (() => {
      const out: CanvasPattern[] = [];
      for (let k = 0; k < 4; k++) {
        const c = cv(256, 256);
        const g = c.getContext("2d")!;
        const im = g.createImageData(256, 256);
        const r = rng(300 + k);
        for (let i = 0; i < im.data.length; i += 4) {
          const v = r() * 255;
          im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
          im.data[i + 3] = 255;
        }
        g.putImageData(im, 0, 0);
        const pattern = mainCtx.createPattern(c, "repeat");
        if (pattern) out.push(pattern);
      }
      return out;
    })();

    let QUALITY = 2;
    const CUTS = [5.05, 6.9, 8.65];
    const flashAt = (t: number) => {
      let f = 0;
      CUTS.forEach((c) => {
        const d = t - c + 0.12;
        if (d > 0) f += Math.exp(-d / 0.3) * sstep(0, 0.12, d);
      });
      return clamp(f * 0.035, 0, 0.045);
    };

    function down(
      m: { c: HTMLCanvasElement; g: CanvasRenderingContext2D },
      src: CanvasImageSource,
      filter?: string
    ) {
      m.g.save();
      m.g.globalCompositeOperation = "copy";
      m.g.filter = filter || "none";
      m.g.imageSmoothingEnabled = true;
      m.g.imageSmoothingQuality = "high";
      m.g.drawImage(src, 0, 0, m.c.width, m.c.height);
      m.g.restore();
    }

    function drawFlash(g: CanvasRenderingContext2D, f: number) {
      if (f < 0.01) return;
      g.save();
      g.globalCompositeOperation = "lighter";
      const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 0.75 * H);
      gr.addColorStop(0, `rgba(255,246,255,${0.85 * f})`);
      gr.addColorStop(0.3, `rgba(205,216,230,${0.24 * f})`);
      gr.addColorStop(1, "rgba(107,130,167,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
      g.fillStyle = lg(g, 0, 0, W, 0, [
        [0, "rgba(120,200,255,0)"],
        [0.5, `rgba(255,255,255,${0.58 * f})`],
        [1, "rgba(210,180,190,0)"],
      ]);
      g.fillRect(0, H / 2 - 3 * f - 1, W, 6 * f + 2);
      g.restore();
    }

    function post(t: number, f: number) {
      const o = mainCtx;
      const q = QUALITY;
      down(M2, S);
      down(M4, M2.c);
      down(M8, M4.c, hasFilter ? "blur(1px)" : "");
      down(M16, M8.c, hasFilter ? "blur(1.2px)" : "");
      down(M32, M16.c, hasFilter ? "blur(1px)" : "");

      SK.g.save();
      SK.g.globalCompositeOperation = "copy";
      SK.g.filter = hasFilter ? "brightness(.92) contrast(2.6)" : "none";
      SK.g.drawImage(M16.c, 0, 0);
      SK.g.restore();

      SKB.g.globalCompositeOperation = "copy";
      SKB.g.fillStyle = "#000";
      SKB.g.fillRect(0, 0, SKB.c.width, SKB.c.height);
      SKB.g.globalCompositeOperation = "lighter";
      for (let dx = -34; dx <= 34; dx += 3) {
        SKB.g.globalAlpha = 0.1 * (1 - Math.abs(dx) / 38);
        SKB.g.drawImage(SK.c, dx, 0);
      }
      SKB.g.globalAlpha = 1;

      o.globalCompositeOperation = "source-over";
      o.globalAlpha = 1;
      o.filter = "none";
      o.fillStyle = "#000";
      o.fillRect(0, 0, W, H);

      const seg =
        t < CUTS[0]
          ? [T0, CUTS[0]]
          : t < CUTS[1]
            ? [CUTS[0], CUTS[1]]
            : t < CUTS[2]
              ? [CUTS[1], CUTS[2]]
              : [CUTS[2], SCENE_END];
      const endClean = sstep(9.8, 11.8, t);
      const zoom = lerp(
        1 + 0.03 * easeIO((t - seg[0]) / (seg[1] - seg[0])) + 0.06 * f,
        1,
        endClean
      );
      const sx = (Math.sin(t * 0.45) * 6 + Math.sin(t * 31) * 2.5 * f) * (1 - endClean);
      const sy = (Math.cos(t * 0.37) * 4 + Math.cos(t * 27) * 2.5 * f) * (1 - endClean);

      o.save();
      o.translate(W / 2 + sx, H / 2 + sy);
      o.scale(zoom, zoom);
      o.translate(-W / 2, -H / 2);

      const ca = (0.0008 + 0.002 * f) * (1 - endClean);
      if (q >= 2) {
        ["#f00", "#0f0", "#00f"].forEach((col, i) => {
          const h = CH[i].g;
          h.globalCompositeOperation = "copy";
          h.drawImage(S, 0, 0);
          h.globalCompositeOperation = "multiply";
          h.fillStyle = col;
          h.fillRect(0, 0, W, H);
        });
        o.globalCompositeOperation = "lighter";
        [1 + ca, 1, 1 - ca].forEach((sc, i) => {
          o.save();
          o.translate(W / 2, H / 2);
          o.scale(sc, sc);
          o.translate(-W / 2, -H / 2);
          o.drawImage(CH[i].c, 0, 0);
          o.restore();
        });
      } else {
        o.drawImage(S, 0, 0);
      }

      o.globalCompositeOperation = "lighter";
      o.imageSmoothingEnabled = true;
      o.imageSmoothingQuality = "high";
      o.globalAlpha = 0.1;
      o.drawImage(M4.c, 0, 0, W, H);
      o.globalAlpha = 0.1;
      o.drawImage(M8.c, 0, 0, W, H);
      o.globalAlpha = 0.09;
      o.drawImage(M16.c, 0, 0, W, H);
      o.globalAlpha = 0.06;
      o.drawImage(M32.c, 0, 0, W, H);
      if (hasFilter && q >= 1) {
        o.filter = "none";
        o.globalAlpha = 0.08;
        o.drawImage(M16.c, 0, 0, W, H);
        o.globalAlpha = 0.12 + 0.12 * f;
        o.drawImage(SKB.c, 0, 0, W, H);
        o.filter = "none";
      } else {
        o.globalAlpha = 0.3;
        o.drawImage(SKB.c, 0, 0, W, H);
      }
      o.globalAlpha = 1;
      o.restore();

      o.globalCompositeOperation = "overlay";
      o.globalAlpha = 1 - endClean;
      o.fillStyle = lg(o, 0, 0, W, H, [
        [0, "rgba(195,175,158,.035)"],
        [0.5, "rgba(120,145,176,.025)"],
        [1, "rgba(88,158,177,.045)"],
      ]);
      o.fillRect(0, 0, W, H);
      o.globalCompositeOperation = "source-over";
      const vg = o.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,.7)");
      o.globalAlpha = 1 - endClean;
      o.fillStyle = vg;
      o.fillRect(0, 0, W, H);
      o.globalCompositeOperation = "lighter";
      o.globalAlpha = 0.025 * (1 - endClean);
      if (grain.length > 0) {
        o.fillStyle = grain[Math.floor(t * 24) % grain.length];
        o.save();
        o.translate((Math.floor(t * 24) * 53) % 256, (Math.floor(t * 24) * 97) % 256);
        o.fillRect(-256, -256, W + 512, H + 512);
        o.restore();
      }
      o.globalAlpha = 1;
      o.globalCompositeOperation = "source-over";
    }

    function render(t: number) {
      if (isDisposed) return;
      const g = sg;
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.fillStyle = "#010006";
      g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = "lighter";
      drawA(g, t, 1 - sstep(4.6, 5.5, t));
      drawB(g, t, sstep(4.6, 5.5, t) * (1 - sstep(6.35, 7.45, t)));
      drawC(g, t, sstep(6.35, 7.45, t) * (1 - sstep(8.0, 9.15, t)));
      drawD(g, t, sstep(8.0, 9.15, t) * (1 - sstep(10.35, 11.5, t)));
      drawWelcomeBackground(g, t);
      const f = flashAt(t);
      drawFlash(g, f);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      drawTexts(g, t);
      post(t, f);
      drawEndCard(mainCtx, t);
    }

    // --- TIMELINE / PLAYBACK LOGIC ---
    let paused = false;
    let base = performance.now();
    let offset = 0;
    let cur = 0;
    let ready = false;
    let lastNow = 0;
    let slow = 0;

    function setPaused(p: boolean) {
      if (p === paused) return;
      paused = p;
      playbackRef.current.paused = p;
      if (!p) {
        base = performance.now();
        offset = cur;
      }
    }

    function seek(s: number) {
      cur = clamp(s, 0, LOOP - 0.001);
      offset = cur;
      base = performance.now();
      if (ready) render(T0 + cur * PLAYBACK_RATE);
    }

    playbackRef.current.seek = seek;
    playbackRef.current.togglePlay = () => setPaused(!paused);

    function frame(now: number) {
      if (isDisposed) return;
      if (!paused) {
        const dt = now - lastNow;
        lastNow = now;
        if (dt > 0 && dt < 250) {
          if (dt > 26) {
            slow++;
          } else {
            slow = Math.max(0, slow - 1);
          }
          if (slow > 40 && QUALITY > 0) {
            QUALITY--;
            slow = 0;
          }
        }
        const elapsed = offset + (now - base) / 1000;
        if (elapsed >= LOOP) {
          setStage("overview");
          return;
        }
        cur = elapsed % LOOP;
        render(T0 + cur * PLAYBACK_RATE);
      }
      animFrameIdRef.current = requestAnimationFrame(frame);
    }

    const timeout = new Promise((r) => setTimeout(r, 1200));
    Promise.race([
      Promise.all([
        document.fonts.load(FONT.replace("100px", "40px")),
        document.fonts.load("500 108px Manrope"),
        saraIcon.decode(),
        saraName.decode(),
      ]),
      timeout,
    ])
      .catch(() => {})
      .then(() => {
        if (isDisposed) return;
        buildTexts();
        ready = true;
        base = performance.now();
        animFrameIdRef.current = requestAnimationFrame(frame);
      });

    return () => {
      isDisposed = true;
      if (animFrameIdRef.current !== null) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Sara"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 md:p-8 bg-[#040508]/88 backdrop-blur-2xl animate-in fade-in duration-300"
      onClick={onClose}
    >
      {/* Aesthetic Atmospheric Ambient Canvas behind the card */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden flex items-center justify-center"
        aria-hidden="true"
      >
        {/* Expansive soft chromatic aura (twilight violet & warm ivory whisper) */}
        <div className="w-[1200px] h-[800px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(120,130,175,0.12)_0%,rgba(70,75,105,0.05)_45%,transparent_70%)] blur-3xl" />

        {/* Core ambient bloom directly behind the card silhouette */}
        <div className="absolute w-[860px] h-[540px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.04)_0%,rgba(130,140,175,0.04)_50%,transparent_75%)] blur-2xl" />

        {/* Deep cinematic boundary vignette */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,0.85)_100%)]" />
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@1,400;1,500;1,600&family=Newsreader:ital,opsz,wght@0,6..72,400;1,6..72,400;1,6..72,500&display=swap');
        @keyframes stageEnter {
          from {
            opacity: 0;
            transform: scale(0.99);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        @keyframes inkSettle {
          0% {
            opacity: 0;
            transform: translateY(6px);
            filter: blur(2.5px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
            filter: blur(0);
          }
        }
        .ink-fade-1 {
          animation: inkSettle 0.45s cubic-bezier(0.16, 1, 0.3, 1) 0.04s both;
        }
        .ink-fade-2 {
          animation: inkSettle 0.52s cubic-bezier(0.16, 1, 0.3, 1) 0.1s both;
        }
        .ink-fade-3 {
          animation: inkSettle 0.58s cubic-bezier(0.16, 1, 0.3, 1) 0.18s both;
        }
        .ink-fade-4 {
          animation: inkSettle 0.62s cubic-bezier(0.16, 1, 0.3, 1) 0.24s both;
        }
      `}</style>

      {/* Main Container - Exact same frame and 16/9 aspect ratio */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="group relative w-full max-w-[880px] aspect-[16/9] min-h-[460px] sm:min-h-0 rounded-2xl sm:rounded-3xl overflow-hidden shadow-[0_32px_120px_rgba(0,0,0,0.98),inset_0_1px_0_0_rgba(255,255,255,0.12),inset_0_0_40px_rgba(0,0,0,0.8)] bg-black border border-white/[0.09] isolate flex items-center justify-center select-none"
      >
        {stage === "video" ? (
          <>
            {/* Canvas Display */}
            <canvas
              ref={canvasRef}
              onClick={() => playbackRef.current.togglePlay()}
              className="w-full h-full block object-contain cursor-pointer"
              aria-label="Motion Video Welcome Animation"
            />

            {/* Minimal Transparent Floating Close Button */}
            <button
              type="button"
              onClick={() => setStage("overview")}
              aria-label="Next"
              title="Next"
              className="absolute top-3.5 sm:top-5 right-4 sm:right-6 z-20 w-8 h-8 rounded-full flex items-center justify-center text-white/50 hover:text-white bg-black/40 hover:bg-black/70 backdrop-blur-md transition-all cursor-pointer border-0"
            >
              <X size={15} />
            </button>
          </>
        ) : (
          /* Stage 2: Founder's Note - Perfectly Pitch Black, Editorial Typography, Pure Brand */
          <div className="relative w-full h-full flex flex-col justify-between p-6 sm:p-8 md:p-10 text-white animate-[stageEnter_0.35s_cubic-bezier(0.16,1,0.3,1)_both] bg-black subpixel-antialiased">
            {/* Tactile Japanese paper micro-grain */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.035] mix-blend-screen"
              style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
                backgroundSize: "160px 160px",
              }}
              aria-hidden="true"
            />

            {/* Delicate top radial ambient illumination */}
            <div
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_45%_at_50%_0%,rgba(255,255,255,0.05),transparent_70%)]"
              aria-hidden="true"
            />

            {/* Top Bar: Brand Logo & Wordmark on Left | Italian Serif "Founder's note" Center | Close on Right */}
            <div className="relative z-10 flex items-center justify-between pb-3 sm:pb-3.5 border-b border-white/[0.06] ink-fade-1">
              {/* Left: Sara Pinwheel + Sara Brand */}
              <div className="flex items-center gap-2.5">
                <SaraLogoMark size={20} color="#ffffff" aria-hidden="true" />
                <span className="text-[14px] sm:text-[15px] font-semibold tracking-[-0.02em] text-white select-none">
                  Sara
                </span>
              </div>

              {/* Center: "Founder's note" in Italian Calligraphic Serif - completely borderless */}
              <div className="absolute left-1/2 -translate-x-1/2 pointer-events-none flex items-center gap-2">
                <span className="font-['Cormorant_Garamond','Newsreader',serif] italic text-[16px] sm:text-[17.5px] text-neutral-200 font-normal tracking-[0.025em] select-none">
                  Founder&rsquo;s note
                </span>
                <span className="hidden sm:inline-block text-[9.5px] uppercase font-mono tracking-[0.16em] text-neutral-500/90 select-none">
                  Vol. IV
                </span>
              </div>

              {/* Right: Minimal Circular Close Button - 100% borderless */}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                title="Close"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-white/40 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] transition-all cursor-pointer border-0 outline-none"
              >
                <X size={14} strokeWidth={1.75} />
              </button>
            </div>

            {/* Middle: Editorial Letter */}
            <div className="relative z-10 my-auto py-2 sm:py-3 max-w-[620px] mx-auto w-full text-left space-y-3 sm:space-y-3.5 ink-fade-2">
              <h2 className="font-serif text-[24px] sm:text-[28px] md:text-[30px] font-normal tracking-[-0.03em] text-white leading-[1.2]">
                A little note from us
              </h2>

              <div className="space-y-2.5 sm:space-y-3 text-[13px] sm:text-[14px] md:text-[14.5px] text-neutral-300 font-sans leading-[1.68] tracking-[-0.006em]">
                <p>
                  <span className="font-semibold text-white tracking-[0.04em] text-[12.5px] sm:text-[13px] uppercase">
                    Sara began
                  </span>{" "}
                  as a small college side project, helping students find useful PDFs and YouTube videos to learn better.
                </p>
                <p>
                  As we built it, we started dreaming bigger. What if the best of AI could come together in one place?
                </p>
                <p>
                  That idea has brought us here. Today, we&rsquo;re proud to introduce Sara 4.
                </p>
                <p>
                  We&rsquo;re just getting started. Thank you for being part of our journey.
                </p>
              </div>

              {/* Sign-off */}
              <div className="pt-2 sm:pt-2.5 ink-fade-3">
                <p className="font-serif text-[17px] sm:text-[18.5px] font-medium text-white tracking-[-0.02em]">
                  Welcome to Sara 4!
                </p>
                <p className="font-['Cormorant_Garamond','Newsreader',serif] italic text-[14.5px] sm:text-[15.5px] text-neutral-300/90 tracking-[0.015em] mt-0.5">
                  &mdash; The Founders, Sara
                </p>
              </div>
            </div>

            {/* Bottom Bar: Action - completely borderless pills and button */}
            <div className="relative z-10 flex items-center justify-between pt-3 sm:pt-3.5 border-t border-white/[0.06] ink-fade-4">
              <span className="text-[11.5px] text-neutral-500 flex items-center gap-1.5 font-sans">
                Press{" "}
                <kbd className="px-1.5 py-0.5 rounded bg-white/[0.05] text-neutral-400 font-mono text-[10px] border-0 outline-none">
                  Esc
                </kbd>{" "}
                or{" "}
                <kbd className="px-1.5 py-0.5 rounded bg-white/[0.05] text-neutral-400 font-mono text-[10px] border-0 outline-none">
                  Enter
                </kbd>{" "}
                to continue
              </span>

              <button
                type="button"
                onClick={onClose}
                className="group/btn inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-white text-black hover:bg-neutral-200 text-[12.5px] sm:text-[13px] font-medium tracking-tight transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer border-0 outline-none shadow-none focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                <span>Enter Sara</span>
                <ArrowRight size={13} className="transition-transform group-hover/btn:translate-x-0.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default WelcomeCinematicModal;
