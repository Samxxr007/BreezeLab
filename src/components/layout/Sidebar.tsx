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
        collapsed ? 'w-16' : 'w-60'
      } shrink-0 bg-[#111C2C] text-[#EAF1F7] flex-col justify-between border-r border-[#25364C] transition-all duration-200 select-none`}
    >
      <div className="flex flex-col min-h-0 overflow-y-auto">
        {/* Brand Header */}
        <div className="px-3.5 py-4 border-b border-[#25364C] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded bg-[#17B897]/20 border border-[#17B897]/50 flex items-center justify-center shrink-0">
              <Wind className="w-4 h-4 text-[#35C8CF]" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <h1 className="font-bold text-sm tracking-tight truncate">
                  BreezeLab <span className="text-[#35C8CF] font-mono text-xs">2.0</span>
                </h1>
                <p className="text-[10px] text-[#8292A6] tracking-wider uppercase truncate">
                  Geospatial Intelligence
                </p>
              </div>
            )}
          </div>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden md:flex p-1 rounded hover:bg-[#182536] text-[#8292A6] hover:text-[#EAF1F7]"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="p-2 space-y-3">
          {['COMMAND', 'MODELLING', 'INTELLIGENCE', 'REPORTS', 'SYSTEM'].map((group) => (
            <div key={group}>
              {!collapsed && (
                <p className="px-2.5 mb-1 text-[9px] font-bold tracking-[0.16em] text-[#8292A6]">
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
                        `flex items-center gap-2.5 px-2.5 py-2 rounded text-xs font-medium transition-colors ${
                          isActive
                            ? 'bg-[#17B897]/20 text-[#35C8CF] border border-[#17B897]/40'
                            : 'text-[#8292A6] hover:bg-[#182536] hover:text-[#EAF1F7] border border-transparent'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {!collapsed && (
        <div className="p-3 border-t border-[#25364C] bg-[#0B1220]/50">
          <div className="text-[10px] text-[#8292A6] leading-relaxed">
            <div className="font-semibold text-[#EAF1F7]">UBA0611 · Vector Calculus</div>
            <div>Advection–Diffusion PDE & Station Optimization</div>
          </div>
        </div>
      )}
    </aside>
  );
};
