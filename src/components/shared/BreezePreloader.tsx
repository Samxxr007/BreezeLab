// BreezeLab 2.0 – Full-Page Breeze & Pure Air GSAP Preloader
// Covers the entire viewport (100dvh × 100vw) with edge-to-edge laminar airflow
// streamlines, drifting pure-air parcels, calibration readout, and a curtain-lift reveal.

import React, { useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

interface BreezePreloaderProps {
  onComplete: () => void;
}

const AIR_PARCELS = [
  { cx: 140, cy: 210, r: 4, color: '#00ABE4' },
  { cx: 340, cy: 360, r: 3, color: '#29B9B7' },
  { cx: 520, cy: 170, r: 3.5, color: '#00658C' },
  { cx: 740, cy: 620, r: 4.5, color: '#00ABE4' },
  { cx: 920, cy: 280, r: 3, color: '#29B9B7' },
  { cx: 1120, cy: 520, r: 4, color: '#00658C' },
  { cx: 1280, cy: 330, r: 3.5, color: '#00ABE4' },
  { cx: 260, cy: 710, r: 3, color: '#29B9B7' },
];

export const BreezePreloader: React.FC<BreezePreloaderProps> = ({ onComplete }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const progressValueRef = useRef<HTMLSpanElement | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();

      const finish = () => {
        setDismissed(true);
        onComplete();
      };

      mm.add('(prefers-reduced-motion: reduce)', () => {
        if (progressValueRef.current) progressValueRef.current.textContent = '100%';
        gsap.set('.breeze-bar-fill', { scaleX: 1 });
        gsap.to(containerRef.current, {
          opacity: 0,
          duration: 0.3,
          delay: 0.25,
          ease: 'power1.out',
          onComplete: finish,
        });
      });

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const paths = gsap.utils.toArray<SVGPathElement>('.breeze-stream-full');
        paths.forEach((p) => {
          const len = p.getTotalLength();
          gsap.set(p, {
            strokeDasharray: `${len * 0.45} ${len}`,
            strokeDashoffset: len * 0.75,
            opacity: 0,
          });
        });

        const counter = { val: 0 };
        const tl = gsap.timeline({ onComplete: finish });

        tl.to(
          '.breeze-stream-full',
          {
            strokeDashoffset: (_i, target: SVGPathElement) => -target.getTotalLength() * 0.55,
            opacity: 0.85,
            duration: 1.45,
            stagger: 0.09,
            ease: 'power2.out',
          },
          0
        )
          .fromTo(
            '.breeze-parcel-full',
            { x: -120, opacity: 0, scale: 0.5 },
            {
              x: 160,
              opacity: 0.75,
              scale: 1,
              duration: 1.4,
              stagger: { each: 0.07, from: 'random' },
              ease: 'sine.inOut',
            },
            0.05
          )
          .from(
            '.breeze-hero-lockup',
            {
              y: 18,
              opacity: 0,
              duration: 0.55,
              ease: 'power3.out',
            },
            0.08
          )
          .to(
            '.breeze-bar-fill',
            {
              scaleX: 1,
              duration: 1.35,
              ease: 'power2.inOut',
            },
            0.15
          )
          .to(
            counter,
            {
              val: 100,
              duration: 1.35,
              ease: 'power2.inOut',
              onUpdate: () => {
                if (progressValueRef.current) {
                  progressValueRef.current.textContent = `${Math.round(counter.val)}%`;
                }
              },
            },
            0.15
          )
          .to(
            '.breeze-hero-lockup',
            {
              y: -14,
              opacity: 0,
              duration: 0.28,
              ease: 'power2.in',
            },
            '+=0.1'
          )
          .to(
            containerRef.current,
            {
              yPercent: -100,
              duration: 0.55,
              ease: 'power3.inOut',
            },
            '-=0.12'
          );
      });

      return () => mm.revert();
    },
    { scope: containerRef }
  );

  const handleSkip = contextSafe(() => {
    if (dismissed) return;
    gsap.to(containerRef.current, {
      opacity: 0,
      duration: 0.22,
      ease: 'power1.out',
      onComplete: () => {
        setDismissed(true);
        onComplete();
      },
    });
  });

  if (dismissed) return null;

  return (
    <div
      ref={containerRef}
      role="status"
      aria-live="polite"
      aria-label="Loading BreezeLab 2.0"
      className="fixed inset-0 z-50 h-dvh w-screen overflow-hidden bg-[#E9F1FA] text-[#17324D] flex items-center justify-center select-none"
    >
      {/* Full-Viewport Atmospheric Wind Streamlines */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="fullAirCyan" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#00ABE4" stopOpacity="0.05" />
            <stop offset="45%" stopColor="#00ABE4" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#00658C" stopOpacity="0.08" />
          </linearGradient>
          <linearGradient id="fullAirTeal" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#29B9B7" stopOpacity="0.04" />
            <stop offset="50%" stopColor="#29B9B7" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#00ABE4" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        <path
          className="breeze-stream-full"
          d="M -80 180 C 260 90, 560 280, 920 150 C 1180 60, 1340 160, 1520 120"
          fill="none"
          stroke="url(#fullAirTeal)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          className="breeze-stream-full"
          d="M -100 320 C 240 370, 540 190, 880 310 C 1160 400, 1320 250, 1540 290"
          fill="none"
          stroke="url(#fullAirCyan)"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          className="breeze-stream-full"
          d="M -60 460 C 310 410, 610 560, 960 430 C 1200 340, 1360 470, 1520 440"
          fill="none"
          stroke="url(#fullAirCyan)"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          className="breeze-stream-full"
          d="M -90 610 C 270 680, 590 520, 940 640 C 1220 730, 1360 590, 1540 620"
          fill="none"
          stroke="url(#fullAirTeal)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          className="breeze-stream-full"
          d="M -60 760 C 320 710, 660 830, 1020 730 C 1250 670, 1390 770, 1520 740"
          fill="none"
          stroke="url(#fullAirCyan)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {AIR_PARCELS.map((p, idx) => (
          <circle
            key={idx}
            className="breeze-parcel-full"
            cx={p.cx}
            cy={p.cy}
            r={p.r}
            fill={p.color}
            opacity="0.65"
          />
        ))}
      </svg>

      {/* Centered Scientific Lockup */}
      <div className="breeze-hero-lockup relative z-10 w-full max-w-md px-6 text-center space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFFFF]/80 border border-[#C9DAEB] text-[11px] font-mono text-[#00658C]">
          <span className="w-2 h-2 rounded-full bg-[#00ABE4]" />
          ATMOSPHERIC DISPERSION WORKSTATION
        </div>

        <div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#17324D]">
            BreezeLab <span className="text-[#00658C] font-mono text-2xl sm:text-3xl">2.0</span>
          </h1>
          <p className="text-sm text-[#516984] mt-2">
            Model the flow. Understand the impact. Monitor smarter.
          </p>
        </div>

        <div className="bg-[#FFFFFF]/85 backdrop-blur-xs border border-[#C9DAEB] rounded-lg p-4 space-y-2">
          <div className="h-1.5 w-full rounded-full bg-[#C9DAEB] overflow-hidden">
            <div className="breeze-bar-fill h-full w-full origin-left scale-x-0 rounded-full bg-[#00658C]" />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-[#516984]">
            <span>PURE AIR · PDE FIELD INIT</span>
            <span ref={progressValueRef}>0%</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSkip}
          className="px-4 py-1.5 rounded text-xs font-semibold text-[#516984] hover:text-[#17324D] bg-[#FFFFFF]/60 hover:bg-[#FFFFFF] border border-[#C9DAEB]"
        >
          Skip intro
        </button>
      </div>
    </div>
  );
};
