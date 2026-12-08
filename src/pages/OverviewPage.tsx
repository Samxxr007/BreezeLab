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
    <div className="space-y-4 max-w-[1600px] mx-auto">
      {/* Top Action Bar */}
      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-[#EAF1F7]">
            BreezeLab 2.0 — Geospatial Dispersion & Monitoring Intelligence
          </h1>
          <p className="text-xs text-[#8292A6] mt-0.5">
            Real geographic maps, finite-difference advection–diffusion solver, vector calculus diagnostics, and multi-criteria station placement.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/simulation"
            className="flex items-center gap-1.5 px-4 py-2 bg-[#17B897] hover:bg-[#14a184] text-[#0B1220] rounded text-xs font-semibold"
          >
            <Map className="w-3.5 h-3.5" /> Open Geospatial Lab
          </Link>
          <Link
            to="/monitoring"
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#182536] border border-[#25364C] hover:border-[#35C8CF] text-[#EAF1F7] rounded text-xs font-semibold"
          >
            <Radio className="w-3.5 h-3.5 text-[#35C8CF]" /> Monitoring Planner
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-3">
          <div className="text-[10px] uppercase text-[#8292A6] flex justify-between">
            <span>Domain Area</span>
            <Map className="w-3.5 h-3.5 text-[#35C8CF]" />
          </div>
          <div className="text-xl font-mono font-bold text-[#EAF1F7] mt-1">
            {((state.params.grid.width * state.params.grid.height) / 1e6).toFixed(2)} km²
          </div>
        </div>
        <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-3">
          <div className="text-[10px] uppercase text-[#8292A6] flex justify-between">
            <span>Wind Speed</span>
            <Wind className="w-3.5 h-3.5 text-[#17B897]" />
          </div>
          <div className="text-xl font-mono font-bold text-[#EAF1F7] mt-1">
            {state.params.wind.speed.toFixed(1)} m/s
          </div>
        </div>
        <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-3">
          <div className="text-[10px] uppercase text-[#8292A6] flex justify-between">
            <span>Active Sources</span>
            <Factory className="w-3.5 h-3.5 text-[#F59E35]" />
          </div>
          <div className="text-xl font-mono font-bold text-[#EAF1F7] mt-1">
            {state.params.sources.length}
          </div>
        </div>
        <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-3">
          <div className="text-[10px] uppercase text-[#8292A6] flex justify-between">
            <span>Peak Modelled</span>
            <Activity className="w-3.5 h-3.5 text-[#D93434]" />
          </div>
          <div className="text-xl font-mono font-bold text-[#F2DF54] mt-1">
            {latest.maxConc.toFixed(1)} <span className="text-[10px] text-[#8292A6]">µg/m²</span>
          </div>
        </div>
        <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-3">
          <div className="text-[10px] uppercase text-[#8292A6] flex justify-between">
            <span>Proposed Stations</span>
            <Radio className="w-3.5 h-3.5 text-[#17B897]" />
          </div>
          <div className="text-xl font-mono font-bold text-[#17B897] mt-1">
            {optimizationResult?.recommendations.length ?? 0}
          </div>
        </div>
        <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-3">
          <div className="text-[10px] uppercase text-[#8292A6] flex justify-between">
            <span>Sim Clock</span>
            <Binary className="w-3.5 h-3.5 text-[#35C8CF]" />
          </div>
          <div className="text-xl font-mono font-bold text-[#EAF1F7] mt-1">
            {state.t.toFixed(0)} / {state.params.duration}s
          </div>
        </div>
      </div>

      {/* Main Map Preview & Time Series */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[#111C2C] border border-[#25364C] rounded-lg p-3 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold text-[#EAF1F7] uppercase tracking-wider">
              Georeferenced Plume Preview ({state.params.grid.bounds?.label || 'Active Domain'})
            </h3>
            <Link to="/simulation" className="text-xs text-[#35C8CF] hover:underline flex items-center gap-1">
              Full Lab <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="flex-1 min-h-[380px]">
            <GeospatialMap interactive={false} heightClass="h-[380px]" />
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#111C2C] border border-[#25364C] rounded-lg p-4 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-xs font-semibold text-[#EAF1F7] uppercase tracking-wider mb-2">
              Computed Concentration Time-Series
            </h3>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={state.history} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#25364C" />
                  <XAxis dataKey="t" tick={{ fontSize: 10, fill: '#8292A6' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#8292A6' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#182536',
                      borderColor: '#35C8CF',
                      color: '#EAF1F7',
                      fontSize: '11px',
                    }}
                  />
                  <Line type="monotone" dataKey="maxConc" name="Peak (µg/m²)" stroke="#F59E35" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="avgConc" name="Avg (µg/m²)" stroke="#17B897" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border-t border-[#25364C] pt-3 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#8292A6]">
              Saved & Guided Scenarios
            </div>
            {scenarios.slice(0, 3).map((s) => (
              <Link
                key={s.id}
                to="/simulation"
                onClick={() => loadScenarioById(s.id)}
                className="flex items-center justify-between p-2 rounded bg-[#182536] hover:border-[#35C8CF] border border-[#25364C] text-xs"
              >
                <span className="font-medium text-[#EAF1F7]">{s.name}</span>
                <span className="text-[10px] font-mono text-[#8292A6]">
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
