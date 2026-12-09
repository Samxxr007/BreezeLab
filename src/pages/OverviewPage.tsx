// BreezeLab 2.0 – Command Overview Dashboard

import React from 'react';
import { Link } from 'react-router-dom';
import { useSimulation } from '../state/simulationStore';
import { GeospatialMap } from '../components/map/GeospatialMap';
import { loadSavedScenarios } from '../state/persistence';
import { Wind, Factory, Radio, Activity, Map, Binary, ArrowRight } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

export const OverviewPage: React.FC = () => {
  const { state, optimizationResult, loadScenarioById } = useSimulation();
  const scenarios = loadSavedScenarios();
  const latest = state.history[state.history.length - 1] || { maxConc: 0, totalMass: 0, avgConc: 0 };

  return (
    <div className="space-y-4 w-full min-w-0">
      {/* Top Action Bar */}
      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[#182B35]">
            BreezeLab 2.0 — Geospatial Dispersion & Monitoring Intelligence
          </h1>
          <p className="text-sm text-[#526570] mt-0.5">
            Real geographic maps, finite-difference advection–diffusion solver, vector calculus diagnostics, and multi-criteria station placement.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/simulation"
            className="flex items-center gap-1.5 px-4 py-2 bg-[#276B58] hover:bg-[#205846] text-[#FFFFFF] rounded text-sm font-semibold"
          >
            <Map className="w-3.5 h-3.5" /> Open Geospatial Lab
          </Link>
          <Link
            to="/monitoring"
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#F0F4F5] border border-[#D4DDE1] hover:border-[#235E86] text-[#182B35] rounded text-sm font-semibold"
          >
            <Radio className="w-3.5 h-3.5 text-[#235E86]" /> Monitoring Planner
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 gap-3">
        <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-3">
          <div className="text-[11px] uppercase text-[#526570] flex justify-between">
            <span>Domain Area</span>
            <Map className="w-3.5 h-3.5 text-[#235E86]" />
          </div>
          <div className="text-xl font-mono font-bold text-[#182B35] mt-1">
            {((state.params.grid.width * state.params.grid.height) / 1e6).toFixed(2)} km²
          </div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-3">
          <div className="text-[11px] uppercase text-[#526570] flex justify-between">
            <span>Wind Speed</span>
            <Wind className="w-3.5 h-3.5 text-[#276B58]" />
          </div>
          <div className="text-xl font-mono font-bold text-[#182B35] mt-1">
            {state.params.wind.speed.toFixed(1)} m/s
          </div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-3">
          <div className="text-[11px] uppercase text-[#526570] flex justify-between">
            <span>Active Sources</span>
            <Factory className="w-3.5 h-3.5 text-[#A45217]" />
          </div>
          <div className="text-xl font-mono font-bold text-[#182B35] mt-1">
            {state.params.sources.filter(s => s.enabled !== false).length}
          </div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-3">
          <div className="text-[11px] uppercase text-[#526570] flex justify-between">
            <span>Peak Modelled</span>
            <Activity className="w-3.5 h-3.5 text-[#B42332]" />
          </div>
          <div className="text-xl font-mono font-bold text-[#8A610B] mt-1">
            {latest.maxConc.toFixed(1)} <span className="text-[11px] text-[#526570]">µg/m²</span>
          </div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-3">
          <div className="text-[11px] uppercase text-[#526570] flex justify-between">
            <span>Proposed Stations</span>
            <Radio className="w-3.5 h-3.5 text-[#276B58]" />
          </div>
          <div className="text-xl font-mono font-bold text-[#276B58] mt-1">
            {optimizationResult?.recommendations.length ?? 0}
          </div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-3">
          <div className="text-[11px] uppercase text-[#526570] flex justify-between">
            <span>Sim Clock</span>
            <Binary className="w-3.5 h-3.5 text-[#235E86]" />
          </div>
          <div className="text-xl font-mono font-bold text-[#182B35] mt-1">
            {state.t.toFixed(0)} / {state.params.duration}s
          </div>
        </div>
      </div>

      {/* Main Map Preview & Time Series */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-7 bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-3 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-[#182B35] uppercase tracking-wider">
              Georeferenced Plume Preview ({state.params.grid.bounds?.label || 'Active Domain'})
            </h3>
            <Link to="/simulation" className="text-sm text-[#235E86] hover:underline flex items-center gap-1">
              Full Lab <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="min-w-0">
            <GeospatialMap interactive={false} heightClass="h-[clamp(360px,48vh,680px)]" />
          </div>
        </div>

        <div className="xl:col-span-5 bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-4 flex flex-col gap-4 min-w-0">
          <div>
            <h3 className="text-sm font-semibold text-[#182B35] uppercase tracking-wider mb-2">
              Computed Concentration Time-Series
            </h3>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={state.history} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D4DDE1" />
                  <XAxis dataKey="t" tick={{ fontSize: 10, fill: '#526570' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#526570' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#D4DDE1',
                      color: '#182B35',
                      fontSize: '11px',
                    }}
                  />
                  <Line type="monotone" dataKey="maxConc" name="Peak (µg/m²)" stroke="#A45217" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="avgConc" name="Avg (µg/m²)" stroke="#276B58" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border-t border-[#D4DDE1] pt-3 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#526570]">
              Saved & Guided Scenarios
            </div>
            {scenarios.length === 0 && <Link to="/scenarios" className="block p-3 rounded border border-[#D4DDE1] text-[#235E86] text-sm">No saved experiments yet. Browse guided scenarios →</Link>}
            {scenarios.slice(0, 3).map((s) => (
              <Link
                key={s.id}
                to="/simulation"
                onClick={() => loadScenarioById(s.id)}
                className="flex items-center justify-between p-2 rounded bg-[#F0F4F5] hover:border-[#235E86] border border-[#D4DDE1] text-sm"
              >
                <span className="font-medium text-[#182B35]">{s.name}</span>
                <span className="text-[11px] font-mono text-[#526570]">
                  {s.params.wind.speed.toFixed(1)} m/s · {s.params.sources.length} src
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

