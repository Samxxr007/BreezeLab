// BreezeLab 2.0 – Collapsible Geospatial Command-Centre Sidebar

import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Map,
  Factory,
  CloudSun,
  Binary,
  Flame,
  Radio,
  GitCompare,
  BarChart3,
  BookOpen,
  Settings,
  Wind,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, group: 'COMMAND' },
  { to: '/simulation', label: 'Geospatial Sim Lab', icon: Map, group: 'COMMAND' },
  { to: '/sources', label: 'Emission Sources', icon: Factory, group: 'MODELLING' },
  { to: '/weather', label: 'Atmospheric Data', icon: CloudSun, group: 'MODELLING' },
  { to: '/analysis', label: 'Vector Calculus Lab', icon: Binary, group: 'INTELLIGENCE' },
  { to: '/hotspots', label: 'Hotspot Intelligence', icon: Flame, group: 'INTELLIGENCE' },
  { to: '/monitoring', label: 'Monitoring Planner', icon: Radio, group: 'INTELLIGENCE' },
  { to: '/scenarios', label: 'Scenario Comparison', icon: GitCompare, group: 'REPORTS' },
  { to: '/reports', label: 'Reports & Exports', icon: BarChart3, group: 'REPORTS' },
  { to: '/mathematics', label: 'Math & Methodology', icon: BookOpen, group: 'SYSTEM' },
  { to: '/settings', label: 'Settings & Validation', icon: Settings, group: 'SYSTEM' },
];

export const Sidebar: React.FC<{ mobileOpen?: boolean; onCloseMobile?: () => void }> = ({
  mobileOpen = false,
  onCloseMobile,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={`${
        mobileOpen ? 'fixed inset-y-0 left-0 z-50 flex' : 'hidden md:flex'
      } ${
        collapsed && !mobileOpen ? 'w-[72px]' : 'w-56'
      } shrink-0 bg-[#FFFFFF] text-[#17324D] flex-col justify-between border-r border-[#C9DAEB] transition-[width] duration-200 select-none`}
    >
      <div className="flex flex-col min-h-0 overflow-y-auto">
        {/* Brand Header */}
        <div className="px-3 py-4 border-b border-[#C9DAEB] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded bg-[#00ABE4]/15 border border-[#00ABE4]/40 flex items-center justify-center shrink-0">
              <Wind className="w-4 h-4 text-[#00658C]" />
            </div>
            {(!collapsed || mobileOpen) && (
              <div className="min-w-0">
                <span className="block font-bold text-sm tracking-tight truncate">
                  BreezeLab <span className="text-[#00658C] font-mono text-xs">2.0</span>
                </span>
                <p className="text-[10px] text-[#516984] tracking-wider uppercase truncate">
                  Geospatial Lab
                </p>
              </div>
            )}
          </div>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden md:flex p-1.5 rounded hover:bg-[#F1F7FD] text-[#516984] hover:text-[#17324D]"
            aria-label={collapsed ? 'Expand navigation sidebar' : 'Collapse navigation sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" aria-hidden="true" /> : <ChevronLeft className="w-4 h-4" aria-hidden="true" />}
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="p-2 space-y-3">
          {['COMMAND', 'MODELLING', 'INTELLIGENCE', 'REPORTS', 'SYSTEM'].map((group) => (
            <div key={group}>
              {(!collapsed || mobileOpen) && (
                <p className="px-2.5 mb-1 text-[11px] font-bold tracking-[0.16em] text-[#516984]">
                  {group}
                </p>
              )}
              <div className="space-y-0.5">
                {NAV_ITEMS.filter((n) => n.group === group).map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={onCloseMobile}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-2.5 py-2 rounded text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-[#00ABE4]/15 text-[#00658C] border border-[#00ABE4]/35'
                            : 'text-[#516984] hover:bg-[#F1F7FD] hover:text-[#17324D] border border-transparent'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {(!collapsed || mobileOpen) && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {(!collapsed || mobileOpen) && (
        <div className="p-3 border-t border-[#C9DAEB] bg-[#E9F1FA]/50">
          <div className="text-[10px] text-[#516984] leading-relaxed">
            <div className="font-semibold text-[#17324D]">UBA0611 · Vector Calculus</div>
            <div>Advection–Diffusion PDE & Station Optimization</div>
          </div>
        </div>
      )}
    </aside>
  );
};

