import React from 'react';

const COLORS = ['#f59e0b', '#ec4899', '#7c3aed', '#f97316'];

const RAYS = Array.from({ length: 8 }, (_, i) => {
  const angle = (i * 45 * Math.PI) / 180;
  const outer = i % 2 === 0 ? 25 : 20;
  return {
    x1: (32 + 10 * Math.cos(angle)).toFixed(2),
    y1: (32 + 10 * Math.sin(angle)).toFixed(2),
    x2: (32 + outer * Math.cos(angle)).toFixed(2),
    y2: (32 + outer * Math.sin(angle)).toFixed(2),
    color: COLORS[i % COLORS.length],
  };
});

// Splash wala firework logo (bina animation ke)
function BrandLogo({ size = 84 }) {
  return (
    <div
      className="brand-logo"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.29,
        background: '#fff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 12px 32px rgba(0,0,0,0.3)',
      }}
    >
      <svg viewBox="0 0 64 64" width={size * 0.62} height={size * 0.62} aria-hidden="true">
        <g strokeWidth="4.5" strokeLinecap="round" fill="none">
          {RAYS.map((r, i) => (
            <line key={i} x1={r.x1} y1={r.y1} x2={r.x2} y2={r.y2} stroke={r.color} />
          ))}
        </g>
        <circle cx="32" cy="32" r="5.5" fill="#7c3aed" />
      </svg>
    </div>
  );
}

export default BrandLogo;
