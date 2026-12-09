// BreezeLab 2.0 – Breeze & Pure Air GSAP Preloader
// Uses @gsap/react (useGSAP), gsap.timeline(), and gsap.matchMedia() for
// compositor-friendly airflow animation with full prefers-reduced-motion support.

import React, { useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

interface BreezePreloaderProps {
  onComplete: () => void;
}

export const BreezePreloader: React.FC<BreezePreloaderProps> = ({ onComplete }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const progressValueRef = useRef<HTMLSpanElement | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();

      const finish = () => {
        if (!dismissed) {
          setDismissed(true);
          onComplete();
        }
      };

      mm.add('(prefers-reduced-motion: reduce)', () => {
        if (progressValueRef.current) progressValueRef.current.textContent = '100%';
        gsap.set('.breeze-bar-fill', { scaleX: 1 });
        gsap.to(containerRef.current, {
          opacity: 0,
          duration: 0.35,
          delay: 0.25,
          ease: 'power1.out',
          onComplete: finish,
        });
      });

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const paths = gsap.utils.toArray<SVGPathElement>('.breeze-stream');
        paths.forEach((p) => {
          const len = p.getTotalLength();
          gsap.set(p, {
            strokeDasharray: `${len * 0.42} ${len}`,
            strokeDashoffset: len * 0.6,
            opacity: 0,
          });
        });

        const counter = { val: 0 };
        const tl = gsap.timeline({ onComplete: finish });

        tl.to(
          '.breeze-stream',
          {
            strokeDashoffset: (_i, target: SVGPathElement) => -target.getTotalLength() * 0.55,
            opacity: 0.9,
            duration: 1.05,
            stagger: 0.11,
            ease: 'power2.out',
          },
          0
        )
          .fromTo(
            '.breeze-parcel',
            { x: -32, opacity: 0, scale: 0.6 },
            {
              x: 56,
              opacity: 0.85,
              scale: 1,
              duration: 0.95,
              stagger: 0.09,
              ease: 'sine.inOut',
            },
            0.1
          )
          .from(
            '.breeze-brand',
            {
              y: 10,
              opacity: 0,
              duration: 0.5,
              ease: 'power2.out',
            },
            0.08
          )
          .to(
            '.breeze-bar-fill',
            {
              scaleX: 1,
              duration: 1.05,
              ease: 'power2.inOut',
            },
            0.15
          )
          .to(
            counter,
            {
              val: 100,
              duration: 1.05,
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
            containerRef.current,
            {
              opacity: 0,
              y: -10,
              duration: 0.35,
              ease: 'power2.inOut',
            },
            '+=0.12'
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
      duration: 0.2,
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
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#E9F1FA] text-[#17324D] px-6 select-none"
    >
      <div className="w-full max-w-sm flex flex-col items-center gap-6">
        {/* Airflow Streamlines SVG */}
        <div className="relative w-64 h-28 flex items-center justify-center">
          <svg
            viewBox="0 0 260 110"
            className="w-full h-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="breezeGradMain" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#00ABE4" stopOpacity="0.15" />
                <stop offset="50%" stopColor="#00ABE4" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#00658C" stopOpacity="0.2" />
              </linearGradient>
              <linearGradient id="breezeGradSoft" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#00658C" stopOpacity="0.1" />
                <stop offset="55%" stopColor="#29B9B7" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#00ABE4" stopOpacity="0.15" />
              </linearGradient>
            </defs>

            {/* Upper laminar breeze curve */}
            <path
              className="breeze-stream"
              d="M 10 34 C 70 10, 125 56, 195 26 C 220 16, 240 20, 252 28"
              fill="none"
              stroke="url(#breezeGradSoft)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            {/* Primary central airflow curl */}
            <path
              className="breeze-stream"
              d="M 4 58 C 78 58, 118 28, 178 48 C 216 60, 238 42, 256 44"
              fill="none"
              stroke="url(#breezeGradMain)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            {/* Lower pure-air streamline */}
            <path
              className="breeze-stream"
              d="M 18 82 C 86 96, 148 64, 212 80 C 232 85, 245 78, 254 74"
              fill="none"
              stroke="url(#breezeGradSoft)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />

            {/* Pure air parcel indicators */}
            <circle className="breeze-parcel" cx="72" cy="36" r="3" fill="#00ABE4" />
            <circle className="breeze-parcel" cx="128" cy="54" r="2.5" fill="#29B9B7" />
            <circle className="breeze-parcel" cx="164" cy="74" r="2" fill="#00658C" />
          </svg>
        </div>

        {/* Brand & Calibration Bar */}
        <div className="breeze-brand w-full space-y-3 text-center">
          <div>
            <div className="text-xl font-bold tracking-tight text-[#17324D]">
              BreezeLab <span className="text-[#00658C] font-mono text-base">2.0</span>
            </div>
            <p className="text-xs text-[#516984] mt-0.5">
              Calibrating advection–diffusion atmospheric field…
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="h-1.5 w-full rounded-full bg-[#C9DAEB] overflow-hidden">
              <div className="breeze-bar-fill h-full w-full origin-left scale-x-0 rounded-full bg-[#00658C]" />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-[#516984]">
              <span>PURE AIR MODEL</span>
              <span ref={progressValueRef}>0%</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSkip}
          className="px-3 py-1 rounded text-xs font-medium text-[#516984] hover:text-[#17324D] hover:bg-[#FFFFFF]/70 border border-transparent hover:border-[#C9DAEB]"
        >
          Skip intro
        </button>
      </div>
    </div>
  );
};
