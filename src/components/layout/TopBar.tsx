// BreezeLab 2.0 – Compact Application Toolbar

import React from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useSimulation } from '../../state/simulationStore';
import { Play, Pause, RotateCcw, HelpCircle, Menu, MapPin } from 'lucide-react';

const PAGE_TITLES: Record<string, string> = {
  '/': 'Command Overview',
  '/simulation': 'Geospatial Dispersion Lab',
  '/sources': 'Emission Source Inventory',
  '/weather': 'Atmospheric & Weather Conditions',
  '/analysis': 'Vector Calculus Lab',
  '/hotspots': 'Hotspot & Receptor Intelligence',
  '/monitoring': 'Monitoring Station Planner',
  '/scenarios': 'Scenario Comparison',
  '/reports': 'Reports & GIS Exports',
  '/mathematics': 'Mathematical Methodology',
  '/settings': 'Settings & Validation',
};

export const TopBar: React.FC<{ onToggleMobile?: () => void }> = ({ onToggleMobile }) => {
  const location = useLocation();
  const { state, startSimulation, pauseSimulation, resetSimulation } = useSimulation();
  const title = PAGE_TITLES[location.pathname] || 'BreezeLab 2.0';
  const domainLabel = state.params.grid.bounds?.label || 'Chennai Domain';

  return (
    <header className="h-14 bg-[#FFFFFF] border-b border-[#C9DAEB] px-4 flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleMobile}
          className="md:hidden p-1.5 rounded bg-[#F1F7FD] text-[#17324D]"
          aria-label="Open menu"
        >
          <Menu className="w-4 h-4" />
        </button>
        <h2 className="text-sm font-semibold text-[#17324D] truncate">{title}</h2>
        <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F1F7FD] border border-[#C9DAEB] text-[11px] text-[#516984]">
          <MapPin className="w-3 h-3 text-[#00658C]" />
          <span className="truncate max-w-[180px]">{domainLabel}</span>
        </span>
        <span
          className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono ${
            state.isRunning
              ? 'bg-[#00ABE4]/20 text-[#00658C] border border-[#00658C]/40'
              : state.isComplete
              ? 'bg-[#00658C]/20 text-[#00658C] border border-[#00658C]/40'
              : 'bg-[#F1F7FD] text-[#516984] border border-[#C9DAEB]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              state.isRunning ? 'bg-[#00ABE4] animate-pulse' : state.isComplete ? 'bg-[#00658C]' : 'bg-[#516984]'
            }`}
          />
          {state.isRunning ? 'RUNNING' : state.isComplete ? 'COMPLETE' : state.t > 0 ? 'PAUSED' : 'IDLE'} ·{' '}
          {state.t.toFixed(0)}s / {state.params.duration}s
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center bg-[#F1F7FD] p-0.5 rounded border border-[#C9DAEB]">
          {state.isRunning ? (
            <button
              onClick={pauseSimulation}
              className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-[#8A610B] hover:bg-[#FFFFFF]"
            >
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pause</span>
            </button>
          ) : (
            <button
              onClick={startSimulation}
              disabled={state.isComplete}
              className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-[#00658C] hover:bg-[#FFFFFF] disabled:opacity-40"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span className="hidden sm:inline">Run</span>
            </button>
          )}
          <button
            onClick={resetSimulation}
            className="flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-[#516984] hover:text-[#17324D] hover:bg-[#FFFFFF]"
            aria-label="Reset simulation"
            title="Reset Simulation"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <Link
          to="/mathematics"
          className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded border border-[#C9DAEB] bg-[#F1F7FD] text-xs text-[#516984] hover:text-[#17324D]"
        >
          <HelpCircle className="w-3.5 h-3.5 text-[#00658C]" />
          <span>Methodology</span>
        </Link>
      </div>
    </header>
  );
};

