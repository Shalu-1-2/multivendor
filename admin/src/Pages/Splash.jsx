import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getToken } from '../services/auth';
import './Splash.css';

// ---- Yahan se naam/tagline/time badal sakte ho ----
const BRAND_NAME = 'MultiVendor';
const TAGLINE = 'Stock. Orders. Customers.';
const SPLASH_MS = 2800;   // kul time (2800 = 2.8 second)
const EXIT_MS = 300;      // aakhri fade-out ka time

const SPARK_COLORS = ['#fbbf24', '#f472b6', '#60a5fa', '#34d399', '#fb923c'];
const RAY_COLORS = ['#f59e0b', '#ec4899', '#7c3aed', '#f97316'];

// Logo ki 8 kirnein (firework burst)
const RAYS = Array.from({ length: 8 }, (_, i) => {
  const angle = (i * 45 * Math.PI) / 180;
  const inner = 10;
  const outer = i % 2 === 0 ? 25 : 20;
  return {
    x1: (32 + inner * Math.cos(angle)).toFixed(2),
    y1: (32 + inner * Math.sin(angle)).toFixed(2),
    x2: (32 + outer * Math.cos(angle)).toFixed(2),
    y2: (32 + outer * Math.sin(angle)).toFixed(2),
    color: RAY_COLORS[i % RAY_COLORS.length],
    delay: `${0.25 + i * 0.05}s`,
  };
});

// Logo ke aas-paas phootne wali chingariyan
const SPARKS = Array.from({ length: 16 }, (_, i) => ({
  angle: `${i * (360 / 16)}deg`,
  color: SPARK_COLORS[i % SPARK_COLORS.length],
  distance: `${78 + (i % 3) * 20}px`,
}));

// Peeche upar ki taraf udti roshni
const FLOATERS = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  size: 3 + (i % 3) * 2,
  delay: `${(i % 5) * 0.4}s`,
  duration: `${3 + (i % 4)}s`,
  color: SPARK_COLORS[i % SPARK_COLORS.length],
}));

function Splash() {
  const navigate = useNavigate();
  const navigated = useRef(false);
  const [leaving, setLeaving] = useState(false);

  const goNext = useCallback(() => {
    if (navigated.current) return;
    navigated.current = true;
    // Login hai to dashboard, warna login page
    navigate(getToken() ? '/dashboard' : '/login', { replace: true });
  }, [navigate]);

  useEffect(() => {
    const leaveTimer = setTimeout(() => setLeaving(true), SPLASH_MS - EXIT_MS);
    const goTimer = setTimeout(goNext, SPLASH_MS);

    return () => {
      clearTimeout(leaveTimer);
      clearTimeout(goTimer);
    };
  }, [goNext]);

  return (
    <div className={`splash ${leaving ? 'leaving' : ''}`}>
      {/* Peeche udti roshni */}
      <div className="splash-floaters" aria-hidden="true">
        {FLOATERS.map((f, i) => (
          <span
            key={i}
            style={{
              left: f.left,
              width: f.size,
              height: f.size,
              background: f.color,
              boxShadow: `0 0 10px ${f.color}`,
              animationDelay: f.delay,
              animationDuration: f.duration,
            }}
          />
        ))}
      </div>

      <div className="splash-center">
        <div className="splash-glow" aria-hidden="true" />

        <div className="splash-logo-wrap">
          {/* Chingariyan */}
          <div className="splash-sparks" aria-hidden="true">
            {SPARKS.map((s, i) => (
              <span
                key={i}
                style={{
                  '--angle': s.angle,
                  '--color': s.color,
                  '--distance': s.distance,
                }}
              />
            ))}
          </div>

          {/* Logo */}
          <div className="splash-logo">
            <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
              <g strokeWidth="4.5" strokeLinecap="round" fill="none">
                {RAYS.map((r, i) => (
                  <line
                    key={i}
                    className="ray"
                    x1={r.x1}
                    y1={r.y1}
                    x2={r.x2}
                    y2={r.y2}
                    stroke={r.color}
                    style={{ animationDelay: r.delay }}
                  />
                ))}
              </g>
              <circle cx="32" cy="32" r="5.5" fill="#7c3aed" />
            </svg>
          </div>
        </div>

        <h1 className="splash-title">{BRAND_NAME}</h1>
        <p className="splash-tagline">{TAGLINE}</p>
        <span className="splash-chip">ADMIN</span>
      </div>

      <p className="splash-footer">© 2026 {BRAND_NAME}</p>
    </div>
  );
}

export default Splash;
