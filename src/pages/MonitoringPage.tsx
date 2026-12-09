// BreezeLab 2.0 – Intelligent Monitoring Station Planner & Network Dashboard
// Integrates live CPCB (data.gov.in 3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69), OpenAQ v3,
// user CSV station imports, and multi-criteria maximum-coverage placement optimization.

import React, { useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { useSimulation } from '../state/simulationStore';
import { GeospatialMap } from '../components/map/GeospatialMap';
import { fetchCpcbStations, fetchOpenAqStations, parseStationCsv } from '../services/monitoringApi';
import { generateStationsKML, triggerFileDownload } from '../simulation/exportUtils';
import { Radio, Download, Upload, RefreshCw, CheckCircle2, Info } from 'lucide-react';

export const MonitoringPage: React.FC = () => {
  const {
    state,
    existingStations,
    setExistingStations,
    optimizationResult,
    optimizerConfig,
    setOptimizerConfig,
    runStationOptimization,
    selectedStation,
    setSelectedStation,
  } = useSimulation();

  const [stateFilter, setStateFilter] = useState('Tamil Nadu');
  const [cityFilter, setCityFilter] = useState('Chennai');
  const [fetchMsg, setFetchMsg] = useState('');
  const [loadingExt, setLoadingExt] = useState(false);
  const recGridRef = useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      if (!optimizationResult) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.station-rec-card', {
          y: 10,
          opacity: 0,
          duration: 0.28,
          stagger: 0.045,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        });
      });
      return () => mm.revert();
    },
    { scope: recGridRef, dependencies: [optimizationResult] }
  );

  const bounds = state.params.grid.bounds;

  const handleLoadCpcb = async () => {
    setLoadingExt(true);
    const res = await fetchCpcbStations({ state: stateFilter, city: cityFilter });
    if (res.available && res.stations.length > 0) {
      setExistingStations([...res.stations, ...existingStations.filter((s) => s.provider !== 'CPCB')]);
      setFetchMsg(`Loaded ${res.stations.length} CPCB stations (${res.fetchedAt}).`);
    } else {
      setFetchMsg(res.error || 'No CPCB stations returned for this filter.');
    }
    setLoadingExt(false);
  };

  const handleLoadOpenAq = async () => {
    setLoadingExt(true);
    const res = await fetchOpenAqStations({
      lat: bounds?.centerLat ?? 13.0827,
      lng: bounds?.centerLng ?? 80.2707,
    });
    if (res.available && res.stations.length > 0) {
      setExistingStations([...res.stations, ...existingStations.filter((s) => s.provider !== 'OpenAQ')]);
      setFetchMsg(`Loaded ${res.stations.length} OpenAQ v3 stations.`);
    } else {
      setFetchMsg(res.error || 'No OpenAQ stations returned.');
    }
    setLoadingExt(false);
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseStationCsv(text);
    setExistingStations([...existingStations, ...parsed]);
    setFetchMsg(`Imported ${parsed.length} station(s) from CSV.`);
  };

  const handleExportKml = () => {
    if (!optimizationResult) return;
    const kml = generateStationsKML(optimizationResult.recommendations, bounds?.label || 'BreezeLab');
    triggerFileDownload(kml, 'breezelab_recommended_stations.kml', 'application/vnd.google-earth.kml+xml');
  };

  return (
    <div className="space-y-4 w-full min-w-0">
      {/* Header */}
      <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#17324D] flex items-center gap-2">
            <Radio className="w-5 h-5 text-[#00658C]" /> Intelligent Monitoring Station Planner
          </h1>
          <p className="text-sm text-[#516984]">
            Multi-criteria & maximum-coverage placement optimizer combining simulated plume concentration, |∇C|, sensitive receptors, and existing CPCB/OpenAQ coverage gaps.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={runStationOptimization}
            className="px-4 py-2 bg-[#00ABE4] hover:bg-[#008DBB] text-[#102F49] rounded text-sm font-semibold flex items-center gap-1.5"
          >
            <Radio className="w-3.5 h-3.5" /> Run Placement Optimizer
          </button>
          {optimizationResult && (
            <button
              onClick={handleExportKml}
              className="px-3 py-2 bg-[#F1F7FD] border border-[#C9DAEB] rounded text-sm text-[#17324D] flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#00658C]" /> Export KML
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left Optimizer Controls & External Network Fetch */}
        <div className="xl:col-span-4 space-y-4">
          <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4 space-y-3 text-sm">
            <h2 className="text-sm font-semibold text-[#00658C]">Optimization Constraints</h2>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[#516984] block mb-1">Stations (N)</label>
                <input
                  type="number"
                  min="1"
                  max="15"
                  value={optimizerConfig.stationCount}
                  onChange={(e) =>
                    setOptimizerConfig({ ...optimizerConfig, stationCount: Math.max(1, Number(e.target.value)) })
                  }
                  className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1 font-mono"
                />
              </div>
              <div>
                <label className="text-[#516984] block mb-1">Min Separation (m)</label>
                <input
                  type="number"
                  min="50"
                  step="50"
                  value={optimizerConfig.minSeparationM}
                  onChange={(e) =>
                    setOptimizerConfig({ ...optimizerConfig, minSeparationM: Math.max(50, Number(e.target.value)) })
                  }
                  className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1 font-mono"
                />
              </div>
              <div>
                <label className="text-[#516984] block mb-1">Coverage Radius (m)</label>
                <input
                  type="number"
                  min="100"
                  step="50"
                  value={optimizerConfig.coverageRadiusM}
                  onChange={(e) =>
                    setOptimizerConfig({ ...optimizerConfig, coverageRadiusM: Math.max(100, Number(e.target.value)) })
                  }
                  className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1 font-mono"
                />
              </div>
              <div>
                <label className="text-[#516984] block mb-1">Budget (USD)</label>
                <input
                  type="number"
                  min="5000"
                  step="1000"
                  value={optimizerConfig.budgetUsd}
                  onChange={(e) =>
                    setOptimizerConfig({ ...optimizerConfig, budgetUsd: Math.max(1000, Number(e.target.value)) })
                  }
                  className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1 font-mono"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#C9DAEB] space-y-2">
              <div className="text-[11px] font-semibold text-[#17324D]">Criteria Weights</div>
              {(
                [
                  ['concentration', 'Predicted Concentration'],
                  ['gradient', 'Gradient |∇C|'],
                  ['receptorProximity', 'Sensitive Receptors'],
                  ['coverageGap', 'Existing Coverage Gap'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between gap-2">
                  <span className="text-[#516984] w-36">{label}</span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={optimizerConfig.weights[key]}
                    onChange={(e) =>
                      setOptimizerConfig({
                        ...optimizerConfig,
                        weights: { ...optimizerConfig.weights, [key]: parseFloat(e.target.value) },
                      })
                    }
                    className="flex-1 accent-[#00658C]"
                  />
                  <span className="font-mono w-8 text-right">{optimizerConfig.weights[key].toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Existing Networks: CPCB + OpenAQ + CSV */}
          <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4 space-y-3 text-sm">
            <h2 className="text-sm font-semibold text-[#17324D]">Existing Monitoring Networks</h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
                placeholder="State (CPCB)"
                className="min-w-0 bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1"
              />
              <input
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                placeholder="City (CPCB)"
                className="min-w-0 bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleLoadCpcb}
                disabled={loadingExt}
                className="flex-1 py-1.5 bg-[#F1F7FD] hover:bg-[#DCEBFA] border border-[#C9DAEB] rounded text-[#00658C] flex items-center justify-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> Load CPCB
              </button>
              <button
                onClick={handleLoadOpenAq}
                disabled={loadingExt}
                className="flex-1 py-1.5 bg-[#F1F7FD] hover:bg-[#DCEBFA] border border-[#C9DAEB] rounded text-[#00658C] flex items-center justify-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> Load OpenAQ
              </button>
              <label className="px-2.5 py-1.5 bg-[#F1F7FD] border border-[#C9DAEB] rounded cursor-pointer flex items-center gap-1">
                <Upload className="w-3 h-3" /> CSV
                <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
              </label>
            </div>
            {fetchMsg && <p aria-live="polite" className="text-[11px] text-[#516984]">{fetchMsg}</p>}
            <div className="text-[11px] text-[#516984]">
              Loaded Existing Stations: <span className="font-mono text-[#17324D]">{existingStations.length}</span>
            </div>
          </div>
        </div>

        {/* Center Map & Right Recommendation List */}
        <div className="xl:col-span-8 space-y-4">
          <div className="h-[clamp(420px,55vh,720px)]">
            <GeospatialMap heightClass="h-[clamp(420px,55vh,720px)]" showExistingStations={true} showRecommendedStations={true} />
          </div>

          {optimizationResult && <section className="bg-white border border-[#C9DAEB] rounded-lg p-4 space-y-3"><h2 className="font-semibold">Modelled monitoring coverage</h2>{[['Existing network',optimizationResult.coverageBeforePct],['With recommendations',optimizationResult.coverageAfterPct]].map(([label,value])=><div key={label} className="space-y-1"><div className="flex justify-between text-sm"><span>{label}</span><span className="font-mono">{value}%</span></div><div className="h-3 rounded bg-[#E9F1FA]"><div className="h-full rounded bg-[#00ABE4]" style={{width:`${Math.max(0,Math.min(100,Number(value)))}%`}}/></div></div>)}<p className="text-xs text-[#516984]">Coverage uses the configured radius and numerical optimization, not a verified regulatory monitoring radius.</p></section>}
          {optimizationResult ? (
            <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#C9DAEB]">
                <div className="text-sm font-semibold text-[#17324D] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#00658C]" />
                  Recommended Candidate Stations ({optimizationResult.recommendations.length})
                </div>
                <div className="flex items-center gap-4 text-sm font-mono">
                  <span>
                    Coverage: <span className="text-[#516984]">{optimizationResult.coverageBeforePct}%</span> →{' '}
                    <span className="text-[#00658C] font-bold">{optimizationResult.coverageAfterPct}%</span>
                  </span>
                  <span>Est. Cost: ${optimizationResult.totalEstimatedCostUsd.toLocaleString()}</span>
                </div>
              </div>

              <div ref={recGridRef} className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {optimizationResult.recommendations.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setSelectedStation(st)}
                    className={`station-rec-card text-left p-3 rounded border transition-colors text-sm space-y-1 ${
                      selectedStation?.id === st.id
                        ? 'bg-[#F1F7FD] border-[#00658C]'
                        : 'bg-[#F1F7FD]/60 border-[#C9DAEB] hover:border-[#00658C]'
                    }`}
                  >
                    <div className="flex justify-between font-mono font-bold">
                      <span className="text-[#00658C]">
                        {st.id} · {st.category.replace('_', ' ').toUpperCase()}
                      </span>
                      <span className="text-[#00658C]">{st.suitabilityScore}/100</span>
                    </div>
                    <p className="text-[#17324D] text-[11px]">{st.reason}</p>
                    <div className="text-[11px] font-mono text-[#516984]">
                      ({st.lat.toFixed(4)}, {st.lng.toFixed(4)}) · Conc: {st.predictedConcUgM2.toFixed(1)} µg/m² · +
                      {st.incrementalCoveragePct}% cov
                    </div>
                  </button>
                ))}
              </div>

              <div className="text-[11px] text-[#516984] flex items-center gap-1.5 pt-1">
                <Info className="w-3.5 h-3.5 text-[#00658C]" />
                <span>{optimizationResult.methodologyNote}</span>
              </div>
            </div>
          ) : (
            <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-6 text-center text-sm text-[#516984]">
              Run the simulation (or configure parameters), then click <strong>Run Placement Optimizer</strong> to compute candidate stations and click any station to inspect its selection rationale.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

