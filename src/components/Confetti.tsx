import React, { useEffect, useState } from 'react';

const COLORS = ['#FF9933', '#FFFFFF', '#138808', '#22C55E', '#FFB566', '#3B82F6'];

/** Lightweight celebratory confetti burst (no dependency). Re-fires whenever `fire` changes to a new truthy value. */
const Confetti: React.FC<{ fire: number }> = ({ fire }) => {
  const [pieces, setPieces] = useState<{ id: number; left: number; dx: number; delay: number; color: string; size: number }[]>([]);

  useEffect(() => {
    if (!fire) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setPieces(
      Array.from({ length: 70 }, (_, i) => ({
        id: fire * 1000 + i,
        left: Math.random() * 100,
        dx: (Math.random() - 0.5) * 300,
        delay: Math.random() * 300,
        color: COLORS[i % COLORS.length],
        size: 6 + Math.random() * 6,
      })),
    );
    const t = setTimeout(() => setPieces([]), 2800);
    return () => clearTimeout(t);
  }, [fire]);

  if (!pieces.length) return null;
  return (
    <div aria-hidden style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2000, overflow: 'hidden' }}>
      {pieces.map((p) => (
        <span
          key={p.id}
          style={
            {
              position: 'absolute',
              top: -20,
              left: `${p.left}%`,
              width: p.size,
              height: p.size * 0.45,
              background: p.color,
              borderRadius: 2,
              animation: `iv-confetti 2.4s cubic-bezier(.2,.6,.4,1) ${p.delay}ms forwards`,
              '--dx': `${p.dx}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};

export default Confetti;
