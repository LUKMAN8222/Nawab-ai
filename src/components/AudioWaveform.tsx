import { useEffect, useRef } from "react";

interface AudioWaveformProps {
  level: number;
  active: boolean;
  speaking: boolean;
  darkMode: boolean;
}

export function AudioWaveform({ level, active, speaking, darkMode }: AudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const levelRef = useRef(level);
  const activeRef = useRef(active);
  const speakingRef = useRef(speaking);
  const darkRef = useRef(darkMode);

  levelRef.current = level;
  activeRef.current = active;
  speakingRef.current = speaking;
  darkRef.current = darkMode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    let smoothLevel = 0.05;

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);

      const targetLevel = activeRef.current ? Math.max(0.09, levelRef.current) : 0.035;
      smoothLevel += (targetLevel - smoothLevel) * 0.22;
      phase += speakingRef.current ? 0.14 : activeRef.current ? 0.085 : 0.025;

      const bars = 38;
      const gap = rect.width / bars;
      const barWidth = Math.max(2.5, gap * 0.42);
      const centerY = rect.height / 2;

      const activeColor = speakingRef.current
        ? darkRef.current
          ? "#F3D97E"
          : "#8A6510"
        : darkRef.current
        ? "#D4AF37"
        : "#9A7418";
      const idleColor = darkRef.current ? "#2F2A1E" : "#DDD3B8";

      ctx.fillStyle = activeRef.current ? activeColor : idleColor;

      for (let i = 0; i < bars; i++) {
        const norm = i / (bars - 1);
        const envelope = Math.sin(norm * Math.PI);
        const wave = activeRef.current
          ? (0.28 + 0.72 * Math.abs(Math.sin(phase + i * 0.44))) * smoothLevel * envelope
          : 0.075 * envelope;
        const h = Math.max(4, wave * (rect.height - 12));
        const x = i * gap + (gap - barWidth) / 2;
        const y = centerY - h / 2;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, h, barWidth / 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return <canvas ref={canvasRef} aria-label="वॉइस वेवफ़ॉर्म" className="h-20 w-full max-w-md" />;
}
