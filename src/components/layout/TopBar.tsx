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
    <header className="h-12 bg-[#111C2C] border-b border-[#25364C] px-4 flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleMobile}
          className="md:hidden p-1.5 rounded bg-[#182536] text-[#EAF1F7]"
          aria-label="Open menu"
        >
          <Menu className="w-4 h-4" />
        </button>
        <h2 className="text-sm font-semibold text-[#EAF1F7] truncate">{title}</h2>
        <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#182536] border border-[#25364C] text-[11px] text-[#8292A6]">
          <MapPin className="w-3 h-3 text-[#17B897]" />
          <span className="truncate max-w-[180px]">{domainLabel}</span>
        </span>
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono ${
            state.isRunning
              ? 'bg-[#17B897]/20 text-[#17B897] border border-[#17B897]/40'
              : state.isComplete
              ? 'bg-[#35C8CF]/20 text-[#35C8CF] border border-[#35C8CF]/40'
              : 'bg-[#182536] text-[#8292A6] border border-[#25364C]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              state.isRunning ? 'bg-[#17B897] animate-pulse' : state.isComplete ? 'bg-[#35C8CF]' : 'bg-[#8292A6]'
            }`}
          />
          {state.isRunning ? 'RUNNING' : state.isComplete ? 'COMPLETE' : state.t > 0 ? 'PAUSED' : 'IDLE'} ·{' '}
          {state.t.toFixed(0)}s / {state.params.duration}s
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center bg-[#182536] p-0.5 rounded border border-[#25364C]">
          {state.isRunning ? (
            <button
              onClick={pauseSimulation}
              className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-[#F2DF54] hover:bg-[#111C2C]"
            >
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pause</span>
            </button>
          ) : (
            <button
              onClick={startSimulation}
              disabled={state.isComplete}
              className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-[#17B897] hover:bg-[#111C2C] disabled:opacity-40"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span className="hidden sm:inline">Run</span>
            </button>
          )}
          <button
            onClick={resetSimulation}
            className="flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-[#8292A6] hover:text-[#EAF1F7] hover:bg-[#111C2C]"
            title="Reset Simulation"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <Link
          to="/mathematics"
          className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded border border-[#25364C] bg-[#182536] text-xs text-[#8292A6] hover:text-[#EAF1F7]"
        >
          <HelpCircle className="w-3.5 h-3.5 text-[#35C8CF]" />
          <span>Methodology</span>
        </Link>
      </div>
    </header>
  );
};
