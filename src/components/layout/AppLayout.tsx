import React, { useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

gsap.registerPlugin(useGSAP);

export const AppLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const mainRef = useRef<HTMLElement | null>(null);
  const location = useLocation();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        if (!mainRef.current) return;
        gsap.fromTo(
          mainRef.current,
          { opacity: 0, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: 0.26,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
          }
        );
      });
      return () => mm.revert();
    },
    { scope: mainRef, dependencies: [location.pathname] }
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#E9F1FA] text-[#17324D] antialiased">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded focus:bg-[#00658C] focus:text-white focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopBar onToggleMobile={() => setMobileOpen(!mobileOpen)} />
        <main
          ref={mainRef}
          id="main-content"
          tabIndex={-1}
          className="workspace-main flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-4 lg:p-6"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
};
