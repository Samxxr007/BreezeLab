// BreezeLab 2.0 – Flagship Geospatial Simulation Lab
// Map-first scientific workstation combining MapLibre GL JS, Nominatim location search,
// OSM candidate facility discovery, Open-Meteo weather integration, guided presets,
// Eulerian/Gaussian/Particle model modes, timeline scrubbing, and live mass balance.

import React, { useState } from 'react';
import { useSimulation } from '../state/simulationStore';
import { GeospatialMap, type BasemapStyle } from '../components/map/GeospatialMap';
import { checkStability } from '../simulation/solver';
import { GUIDED_PRESETS } from '../state/persistence';
import { searchLocations, fetchOsmFeatures, type GeocodingResult, type CandidateOsmEmitter } from '../geospatial/osmService';
import { fetchLiveWeather } from '../services/weatherService';
import { idx } from '../simulation/grid';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  StepForward,
  Search,
  CloudSun,
  PlusCircle,
  Trash2,
  Sliders,
  Layers,
  Radio,
  AlertTriangle,
  Save,
  MapPin,
  Box,
} from 'lucide-react';

export const SimulationPage: React.FC = () => {
  const {
    state,
    timelineFrames,
    seekTimeline,
    receptors,
    setReceptors,
    optimizationResult,
    runStationOptimization,
    selectedStation,
    startSimulation,
    pauseSimulation,
    stopSimulation,
    resetSimulation,
    stepSimulationOnce,
    updateParams,
    updateWind,
    applyWeatherSnapshot,
    setGeographicDomain,
    addGeoSource,
    updateSource,
    removeSource,
    saveCurrentScenario,
  } = useSimulation();

  const [searchQuery, setSearchQuery] = useState('Chennai, Tamil Nadu');
  const [searchResults, setSearchResults] = useState<GeocodingResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [domainSizeM, setDomainSizeM] = useState(state.params.grid.width);
  const [osmCandidates, setOsmCandidates] = useState<CandidateOsmEmitter[]>([]);
  const [osmStatus, setOsmStatus] = useState<string>('');
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [placeMode, setPlaceMode] = useState<'none' | 'point' | 'line' | 'area'>('none');
  const [basemap, setBasemap] = useState<BasemapStyle>('dark');
  const [opacity, setOpacity] = useState(0.75);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showWindVectors, setShowWindVectors] = useState(true);
  const [showParticles, setShowParticles] = useState(true);
  const [show3dSurface, setShow3dSurface] = useState(false);
  const [showReceptors, setShowReceptors] = useState(true);
  const [showProposed, setShowProposed] = useState(true);
  const [saveName, setSaveName] = useState('');
  const [showSaveModal, setShowSaveModal] = useState(false);

  const stability = checkStability(state.params);
  const bounds = state.params.grid.bounds;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(true);
    try {
      const res = await searchLocations(searchQuery);
      setSearchResults(res);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleSelectLocation = async (loc: GeocodingResult) => {
    setGeographicDomain(loc.lat, loc.lng, domainSizeM, loc.displayName.split(',')[0]);
    setSearchResults([]);
    resetSimulation();
  };

  const handleDiscoverOsm = async () => {
    if (!bounds) return;
    setOsmStatus('Querying OpenStreetMap features...');
    const res = await fetchOsmFeatures(bounds);
    setOsmCandidates(res.emitters);
    if (res.receptors.length > 0) {
      setReceptors(res.receptors);
    }
    setOsmStatus(
      res.fromFallback
        ? `Overpass unavailable (${res.error}). Add sources manually on the map.`
        : `Found ${res.emitters.length} candidate facilities/roads & ${res.receptors.length} sensitive receptors.`
    );
  };

  const handleFetchWeather = async () => {
    if (!bounds) return;
    setWeatherLoading(true);
    const snap = await fetchLiveWeather(bounds.centerLat, bounds.centerLng);
    applyWeatherSnapshot(snap);
    setWeatherLoading(false);
  };

  const confirmOsmCandidate = (cand: CandidateOsmEmitter) => {
    addGeoSource(cand.lat, cand.lng, cand.suggestedRateUgS, `${cand.name} (Confirmed)`, {
      kind: cand.kind,
      dataOrigin: 'assumed',
    });
    setOsmCandidates((prev) => prev.filter((c) => c.id !== cand.id));
  };

  const selectedCellVal = state.selectedPoint
    ? state.C[idx(state.selectedPoint.col, state.selectedPoint.row, state.params.grid.nx)]
    : 0;

  return (
    <div className="flex flex-col gap-3 h-full">
      {/* Main 3-Pane Command Workspace */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-3 min-h-[560px]">
        {/* Left Configuration Panel */}
        <div className="xl:col-span-3 bg-[#111C2C] border border-[#25364C] rounded-lg p-3 space-y-3 overflow-y-auto max-h-[760px]">
          {/* Location Search & Domain */}
          <div className="space-y-2 pb-3 border-b border-[#25364C]">
            <div className="text-[10px] font-bold tracking-wider uppercase text-[#35C8CF] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" /> Geographic Domain
            </div>
            <form onSubmit={handleSearch} className="flex gap-1.5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search city, factory, highway..."
                className="flex-1 bg-[#182536] border border-[#25364C] rounded px-2.5 py-1.5 text-xs text-[#EAF1F7]"
              />
              <button
                type="submit"
                disabled={searching}
                className="px-2.5 py-1.5 bg-[#17B897] text-[#0B1220] rounded text-xs font-semibold"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            </form>
            {searchResults.length > 0 && (
              <div className="bg-[#182536] border border-[#25364C] rounded max-h-32 overflow-y-auto divide-y divide-[#25364C]">
                {searchResults.map((r, i) => (
                  <button
                    key={i}
                    onClick={() => handleSelectLocation(r)}
                    className="w-full text-left px-2.5 py-1.5 text-[11px] text-[#EAF1F7] hover:bg-[#111C2C]"
                  >
                    {r.displayName}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] text-[#8292A6]">
              <span>Domain Span (m):</span>
              <select
                value={domainSizeM}
                onChange={(e) => {
                  const sz = Number(e.target.value);
                  setDomainSizeM(sz);
                  if (bounds) setGeographicDomain(bounds.centerLat, bounds.centerLng, sz, bounds.label);
                }}
                className="bg-[#182536] border border-[#25364C] rounded px-2 py-1 text-xs text-[#EAF1F7]"
              >
                <option value={1000}>1 km × 1 km (Local)</option>
                <option value={2000}>2 km × 2 km (District)</option>
                <option value={2400}>2.4 km × 2.4 km</option>
                <option value={4000}>4 km × 4 km (Industrial)</option>
              </select>
            </div>

            <button
              onClick={handleDiscoverOsm}
              className="w-full py-1.5 px-2.5 bg-[#182536] hover:bg-[#223247] border border-[#25364C] rounded text-[11px] font-medium text-[#35C8CF]"
            >
              Scan OSM Facilities & Receptors
            </button>
            {osmStatus && <p className="text-[10px] text-[#8292A6]">{osmStatus}</p>}
            {osmCandidates.length > 0 && (
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {osmCandidates.slice(0, 5).map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between bg-[#182536] px-2 py-1 rounded text-[10px]"
                  >
                    <span className="truncate max-w-[140px]">{c.name}</span>
                    <button
                      onClick={() => confirmOsmCandidate(c)}
                      className="text-[#17B897] font-semibold hover:underline shrink-0"
                    >
                      + Confirm
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Guided Presets */}
          <div className="space-y-1.5 pb-3 border-b border-[#25364C]">
            <div className="text-[10px] font-bold tracking-wider uppercase text-[#8292A6]">
              Guided Presets (Hypothetical Rates)
            </div>
            <select
              onChange={(e) => {
                const preset = GUIDED_PRESETS.find((p) => p.id === e.target.value);
                if (preset) {
                  updateParams(preset.params);
                  resetSimulation();
                }
              }}
              className="w-full bg-[#182536] border border-[#25364C] rounded px-2 py-1.5 text-xs text-[#EAF1F7]"
            >
              <option value="">Select guided scenario...</option>
              {GUIDED_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* Atmospheric & Weather Controls */}
          <div className="space-y-2 pb-3 border-b border-[#25364C]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-wider uppercase text-[#35C8CF] flex items-center gap-1">
                <CloudSun className="w-3.5 h-3.5" /> Weather & Wind
              </span>
              <button
                onClick={handleFetchWeather}
                disabled={weatherLoading}
                className="text-[10px] px-2 py-0.5 bg-[#17B897]/20 text-[#17B897] border border-[#17B897]/40 rounded"
              >
                {weatherLoading ? 'Loading...' : 'Fetch Live'}
              </button>
            </div>
            {state.params.weather && (
              <div className="text-[10px] text-[#8292A6] bg-[#182536] p-2 rounded border border-[#25364C]">
                <div className="text-[#EAF1F7] font-medium">{state.params.weather.sourceLabel}</div>
                {state.params.weather.errorNote && (
                  <div className="text-[#F2DF54] mt-0.5">{state.params.weather.errorNote}</div>
                )}
              </div>
            )}

            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-[#8292A6]">Wind Speed</span>
                <span className="font-mono text-[#EAF1F7]">{state.params.wind.speed.toFixed(1)} m/s</span>
              </div>
              <input
                type="range"
                min="0"
                max="12"
                step="0.2"
                value={state.params.wind.speed}
                onChange={(e) => updateWind(parseFloat(e.target.value), state.params.wind.directionDeg)}
                className="w-full accent-[#17B897]"
              />
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-[#8292A6]">Wind From (Met °)</span>
                <span className="font-mono text-[#EAF1F7]">{state.params.wind.directionDeg.toFixed(0)}°</span>
              </div>
              <input
                type="range"
                min="0"
                max="360"
                step="5"
                value={state.params.wind.directionDeg}
                onChange={(e) => updateWind(state.params.wind.speed, parseFloat(e.target.value))}
                className="w-full accent-[#17B897]"
              />
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-[#8292A6]">Diffusion D</span>
                <span className="font-mono text-[#EAF1F7]">{state.params.diffusion.toFixed(1)} m²/s</span>
              </div>
              <input
                type="range"
                min="0"
                max="60"
                step="1"
                value={state.params.diffusion}
                onChange={(e) => updateParams({ diffusion: parseFloat(e.target.value) })}
                className="w-full accent-[#35C8CF]"
              />
            </div>
          </div>

          {/* Model Mode & Stability */}
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#8292A6] flex items-center gap-1">
                <Sliders className="w-3.5 h-3.5" /> Dispersion Mode
              </span>
              <select
                value={state.params.modelMode ?? 'eulerian'}
                onChange={(e) => updateParams({ modelMode: e.target.value as 'eulerian' | 'gaussian' | 'particles' })}
                className="bg-[#182536] border border-[#25364C] rounded px-2 py-1 text-xs text-[#EAF1F7]"
              >
                <option value="eulerian">Eulerian PDE (2-D)</option>
                <option value="gaussian">Gaussian Plume (Steady)</option>
                <option value="particles">Tracer Particles</option>
              </select>
            </div>

            <div
              className={`p-2 rounded text-[10px] border ${
                stability.stable
                  ? 'bg-[#17B897]/10 border-[#17B897]/30 text-[#17B897]'
                  : 'bg-[#F2DF54]/10 border-[#F2DF54]/30 text-[#F2DF54]'
              }`}
            >
              CFL+Diff ν = {stability.combinedNumber.toFixed(3)} ·{' '}
              {stability.stable ? 'Stable' : 'Auto-Substepping Active'}
            </div>
          </div>
        </div>

        {/* Center Flagship Interactive Map */}
        <div className="xl:col-span-6 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#111C2C] border border-[#25364C] rounded-lg px-3 py-2 text-xs">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPlaceMode(placeMode === 'point' ? 'none' : 'point')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${
                  placeMode === 'point'
                    ? 'bg-[#17B897] text-[#0B1220]'
                    : 'bg-[#182536] text-[#EAF1F7] border border-[#25364C]'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" />
                {placeMode === 'point' ? 'Click Map to Place Stack' : 'Place Source'}
              </button>

              <select
                value={basemap}
                onChange={(e) => setBasemap(e.target.value as BasemapStyle)}
                className="bg-[#182536] border border-[#25364C] rounded px-2 py-1 text-xs text-[#EAF1F7]"
              >
                <option value="dark">Dark Scientific</option>
                <option value="streets">Street Map</option>
                <option value="satellite">Satellite</option>
              </select>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <label className="flex items-center gap-1 cursor-pointer text-[#8292A6]">
                <input type="checkbox" checked={showHeatmap} onChange={(e) => setShowHeatmap(e.target.checked)} />
                Heatmap
              </label>
              <label className="flex items-center gap-1 cursor-pointer text-[#8292A6]">
                <input type="checkbox" checked={showWindVectors} onChange={(e) => setShowWindVectors(e.target.checked)} />
                Wind
              </label>
              <label className="flex items-center gap-1 cursor-pointer text-[#8292A6]">
                <input type="checkbox" checked={showParticles} onChange={(e) => setShowParticles(e.target.checked)} />
                Plume
              </label>
              <button
                onClick={() => setShow3dSurface(!show3dSurface)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] ${
                  show3dSurface
                    ? 'bg-[#35C8CF]/20 border-[#35C8CF] text-[#35C8CF]'
                    : 'bg-[#182536] border-[#25364C] text-[#8292A6]'
                }`}
              >
                <Box className="w-3 h-3" /> 3D
              </button>
              <input
                type="range"
                min="0.2"
                max="1"
                step="0.05"
                value={opacity}
                onChange={(e) => setOpacity(parseFloat(e.target.value))}
                className="w-16 accent-[#35C8CF]"
                title="Heatmap Opacity"
              />
            </div>
          </div>

          <div className="flex-1 min-h-[480px]">
            <GeospatialMap
              basemap={basemap}
              opacity={opacity}
              showHeatmap={showHeatmap}
              showWindVectors={showWindVectors}
              showParticles={showParticles}
              show3dSurface={show3dSurface}
              showReceptors={showReceptors}
              showRecommendedStations={showProposed}
              osmCandidates={osmCandidates}
              onSelectOsmCandidate={confirmOsmCandidate}
              placeSourceMode={placeMode}
              onPlaceComplete={() => setPlaceMode('none')}
            />
          </div>
        </div>

        {/* Right Scientific Analysis & Source Panel */}
        <div className="xl:col-span-3 bg-[#111C2C] border border-[#25364C] rounded-lg p-3 space-y-3 overflow-y-auto max-h-[760px]">
          {/* Live Metrics */}
          <div className="grid grid-cols-2 gap-2 pb-3 border-b border-[#25364C]">
            <div className="bg-[#182536] p-2 rounded border border-[#25364C]">
              <div className="text-[10px] text-[#8292A6]">Domain Mass</div>
              <div className="text-sm font-mono font-bold text-[#EAF1F7]">
                {((state.massBalance?.domainMassUg ?? 0) / 1e6).toFixed(2)} g
              </div>
            </div>
            <div className="bg-[#182536] p-2 rounded border border-[#25364C]">
              <div className="text-[10px] text-[#8292A6]">Inspected Cell</div>
              <div className="text-sm font-mono font-bold text-[#35C8CF]">
                {selectedCellVal.toFixed(1)} µg/m²
              </div>
            </div>
            <div className="bg-[#182536] p-2 rounded border border-[#25364C]">
              <div className="text-[10px] text-[#8292A6]">Outflow Loss</div>
              <div className="text-xs font-mono text-[#EAF1F7]">
                {((state.massBalance?.boundaryOutflowUg ?? 0) / 1e6).toFixed(2)} g
              </div>
            </div>
            <div className="bg-[#182536] p-2 rounded border border-[#25364C]">
              <div className="text-[10px] text-[#8292A6]">Balance Residual</div>
              <div className="text-xs font-mono text-[#17B897]">
                {(state.massBalance?.residualUg ?? 0).toExponential(1)}
              </div>
            </div>
          </div>

          {/* Sources List */}
          <div className="space-y-2 pb-3 border-b border-[#25364C]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#EAF1F7] flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-[#F59E35]" /> Emission Sources ({state.params.sources.length})
              </span>
              <button
                onClick={() => setShowSaveModal(true)}
                className="text-[11px] flex items-center gap-1 text-[#35C8CF] hover:underline"
              >
                <Save className="w-3 h-3" /> Save
              </button>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {state.params.sources.map((src) => (
                <div key={src.id} className="bg-[#182536] p-2 rounded border border-[#25364C] text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium truncate max-w-[160px]">{src.label}</span>
                    <button onClick={() => removeSource(src.id)} className="text-[#D93434]">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#8292A6] uppercase">{src.kind ?? 'point'} · µg/s:</span>
                    <input
                      type="number"
                      value={src.rate}
                      onChange={(e) => updateSource(src.id, { rate: parseFloat(e.target.value) || 0 })}
                      className="w-24 bg-[#0B1220] border border-[#25364C] rounded px-1.5 py-0.5 font-mono text-right"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Monitoring Station Optimizer Quick Trigger */}
          <div className="space-y-2 pb-3 border-b border-[#25364C]">
            <button
              onClick={runStationOptimization}
              className="w-full py-2 px-3 bg-[#17B897] hover:bg-[#14a184] text-[#0B1220] rounded font-semibold text-xs flex items-center justify-center gap-1.5"
            >
              <Radio className="w-3.5 h-3.5" /> Recommend Monitoring Stations
            </button>

            {selectedStation && (
              <div className="bg-[#182536] p-2.5 rounded border border-[#17B897]/40 text-[11px] space-y-1">
                <div className="flex justify-between font-mono font-bold text-[#17B897]">
                  <span>{selectedStation.id}</span>
                  <span>Score: {selectedStation.suitabilityScore}/100</span>
                </div>
                <div className="text-[#35C8CF] capitalize">{selectedStation.category.replace('_', ' ')}</div>
                <p className="text-[#EAF1F7] leading-snug">{selectedStation.reason}</p>
                <div className="text-[#8292A6] text-[10px]">
                  Modelled Conc: {selectedStation.predictedConcUgM2.toFixed(1)} µg/m² · Coverage +
                  {selectedStation.incrementalCoveragePct}%
                </div>
              </div>
            )}
            {optimizationResult && (
              <div className="text-[10px] text-[#8292A6]">
                Coverage: {optimizationResult.coverageBeforePct}% →{' '}
                <span className="text-[#17B897] font-semibold">{optimizationResult.coverageAfterPct}%</span>
              </div>
            )}
          </div>

          {/* Scientific Uncertainty & Limitations */}
          <div className="bg-[#182536] border border-[#25364C] rounded p-2.5 text-[10px] text-[#8292A6] space-y-1">
            <div className="font-semibold text-[#F2DF54] flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" /> Model Uncertainty & Scope
            </div>
            <p className="leading-relaxed">
              Outputs are 2-D idealized numerical dispersion estimates from user-configured or hypothetical
              emission rates—not verified air-quality measurements or regulatory forecasts.
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Playback & Timeline Scrubber */}
      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {state.isRunning ? (
            <button
              onClick={pauseSimulation}
              className="px-3.5 py-1.5 bg-[#F2DF54] text-[#0B1220] rounded text-xs font-semibold flex items-center gap-1.5"
            >
              <Pause className="w-3.5 h-3.5" /> Pause
            </button>
          ) : (
            <button
              onClick={startSimulation}
              disabled={state.isComplete}
              className="px-3.5 py-1.5 bg-[#17B897] text-[#0B1220] disabled:opacity-40 rounded text-xs font-semibold flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> {state.t > 0 ? 'Resume' : 'Run'}
            </button>
          )}
          <button
            onClick={stopSimulation}
            className="px-2.5 py-1.5 bg-[#182536] border border-[#25364C] rounded text-xs text-[#EAF1F7]"
            title="Stop"
          >
            <Square className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={stepSimulationOnce}
            disabled={state.isRunning || state.isComplete}
            className="px-2.5 py-1.5 bg-[#182536] border border-[#25364C] rounded text-xs text-[#EAF1F7] disabled:opacity-40 flex items-center gap-1"
          >
            <StepForward className="w-3.5 h-3.5" /> +{state.params.dt}s
          </button>
          <button
            onClick={resetSimulation}
            className="px-2.5 py-1.5 bg-[#182536] border border-[#25364C] rounded text-xs text-[#8292A6] hover:text-[#EAF1F7]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Timeline Scrubber */}
        <div className="flex-1 min-w-[200px] flex items-center gap-3">
          <span className="text-[11px] font-mono text-[#35C8CF] w-16">{state.t.toFixed(1)}s</span>
          <input
            type="range"
            min="0"
            max={state.params.duration}
            step={state.params.dt}
            value={state.t}
            onChange={(e) => seekTimeline(parseFloat(e.target.value))}
            disabled={timelineFrames.length === 0}
            className="flex-1 accent-[#35C8CF]"
            title="Scrub stored simulation frames"
          />
          <span className="text-[11px] font-mono text-[#8292A6] w-14 text-right">{state.params.duration}s</span>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#8292A6]">
          <span>Speed:</span>
          <select
            value={state.params.animationSpeed}
            onChange={(e) => updateParams({ animationSpeed: Number(e.target.value) })}
            className="bg-[#182536] border border-[#25364C] rounded px-2 py-1 text-xs text-[#EAF1F7]"
          >
            <option value={1}>1x</option>
            <option value={2}>2x</option>
            <option value={4}>4x</option>
            <option value={8}>8x</option>
          </select>
        </div>
      </div>

      {showSaveModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (saveName.trim()) {
                saveCurrentScenario(saveName.trim());
                setSaveName('');
                setShowSaveModal(false);
              }
            }}
            className="bg-[#111C2C] border border-[#25364C] rounded-lg p-5 max-w-sm w-full space-y-3"
          >
            <h3 className="text-sm font-bold text-[#EAF1F7]">Save Geospatial Scenario</h3>
            <input
              type="text"
              required
              placeholder="e.g., Manali Refinery Afternoon Sea Breeze"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              className="w-full bg-[#182536] border border-[#25364C] rounded px-3 py-2 text-xs text-[#EAF1F7]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="px-3 py-1.5 text-xs text-[#8292A6]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#17B897] text-[#0B1220] font-semibold rounded">
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
