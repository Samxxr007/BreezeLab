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
  const [searchMessage, setSearchMessage] = useState('');
  const [domainSizeM, setDomainSizeM] = useState(state.params.grid.width);
  const [osmCandidates, setOsmCandidates] = useState<CandidateOsmEmitter[]>([]);
  const [osmStatus, setOsmStatus] = useState<string>('');
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [placeMode, setPlaceMode] = useState<'none' | 'point' | 'line' | 'area'>('none');
  const [basemap, setBasemap] = useState<BasemapStyle>('streets');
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
    setSearchMessage('');
    try {
      const res = await searchLocations(searchQuery);
      setSearchResults(res);
      if (!res.length) setSearchMessage('No matching locations. Try a city or a more specific address.');
    } catch {
      setSearchResults([]);
      setSearchMessage('Location search unavailable. Please try again.');
    } finally {
      setSearching(false);
    }
  };

  const handleSelectLocation = async (loc: GeocodingResult) => {
    setGeographicDomain(loc.lat, loc.lng, domainSizeM, loc.displayName.split(',')[0]);
    setSearchResults([]);
    setOsmCandidates([]);
    setOsmStatus('');
  };

  const handleDiscoverOsm = async () => {
    if (!bounds) return;
    setOsmStatus('Querying OpenStreetMap features…');
    const res = await fetchOsmFeatures(bounds);
    setOsmCandidates(res.emitters);
    if (!res.fromFallback) setReceptors(res.receptors);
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
      lineCoords: cand.kind === 'line' ? cand.coords : undefined,
      polygonCoords: cand.kind === 'area' ? cand.coords : undefined,
      dataOrigin: 'assumed',
    });
    setOsmCandidates((prev) => prev.filter((c) => c.id !== cand.id));
  };

  const selectedCellVal = state.selectedPoint
    ? state.C[idx(state.selectedPoint.col, state.selectedPoint.row, state.params.grid.nx)]
    : 0;

  return (
    <div className="flex flex-col gap-3 min-w-0">
      {/* Main 3-Pane Command Workspace */}
      <div className="simulation-workbench grid grid-cols-1 gap-3 min-w-0">
        {/* Left Configuration Panel */}
        <div className="simulation-side min-w-0 bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-3 space-y-3 overflow-y-auto">
          {/* Location Search & Domain */}
          <div className="space-y-2 pb-3 border-b border-[#C9DAEB]">
            <div className="text-[11px] font-bold tracking-wider uppercase text-[#00658C] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" /> Geographic Domain
            </div>
            <form onSubmit={handleSearch} className="flex gap-1.5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search geographic location"
                placeholder="Search city, factory, highway…"
                className="flex-1 min-w-0 bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2.5 py-1.5 text-sm text-[#17324D]"
              />
              <button
                type="submit"
                disabled={searching}
                aria-label="Search location"
                className="px-2.5 py-1.5 bg-[#00ABE4] text-[#102F49] rounded text-sm font-semibold"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>
            {searchMessage && <p role="status" aria-live="polite" className="text-sm text-[#516984]">{searchMessage}</p>}
            {searchResults.length > 0 && (
              <div className="bg-[#F1F7FD] border border-[#C9DAEB] rounded max-h-32 overflow-y-auto divide-y divide-[#C9DAEB]">
                {searchResults.map((r, i) => (
                  <button
                    key={i}
                    onClick={() => handleSelectLocation(r)}
                    className="w-full text-left px-2.5 py-1.5 text-[11px] text-[#17324D] hover:bg-[#FFFFFF]"
                  >
                    {r.displayName}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] text-[#516984]">
              <span>Domain Span (m):</span>
              <select
                value={domainSizeM}
                onChange={(e) => {
                  const sz = Number(e.target.value);
                  setDomainSizeM(sz);
                  if (bounds) setGeographicDomain(bounds.centerLat, bounds.centerLng, sz, bounds.label);
                }}
                className="bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1 text-sm text-[#17324D]"
              >
                <option value={1000}>1 km × 1 km (Local)</option>
                <option value={2000}>2 km × 2 km (District)</option>
                <option value={2400}>2.4 km × 2.4 km</option>
                <option value={4000}>4 km × 4 km (Industrial)</option>
              </select>
            </div>

            <button
              onClick={handleDiscoverOsm}
              className="w-full py-1.5 px-2.5 bg-[#F1F7FD] hover:bg-[#DCEBFA] border border-[#C9DAEB] rounded text-[11px] font-medium text-[#00658C]"
            >
              Scan OSM Facilities & Receptors
            </button>
            {osmStatus && <p aria-live="polite" className="text-[11px] text-[#516984]">{osmStatus}</p>}
            {osmCandidates.length > 0 && (
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {osmCandidates.slice(0, 5).map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between bg-[#F1F7FD] px-2 py-1 rounded text-[11px]"
                  >
                    <span className="truncate max-w-[140px]">{c.name}</span>
                    <button
                      onClick={() => confirmOsmCandidate(c)}
                      className="text-[#00658C] font-semibold hover:underline shrink-0"
                    >
                      + Confirm
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Guided Presets */}
          <div className="space-y-1.5 pb-3 border-b border-[#C9DAEB]">
            <div className="text-[11px] font-bold tracking-wider uppercase text-[#516984]">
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
              className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1.5 text-sm text-[#17324D]"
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
          <div className="space-y-2 pb-3 border-b border-[#C9DAEB]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider uppercase text-[#00658C] flex items-center gap-1">
                <CloudSun className="w-3.5 h-3.5" /> Weather & Wind
              </span>
              <button
                onClick={handleFetchWeather}
                disabled={weatherLoading}
                className="text-[11px] px-2 py-0.5 bg-[#00ABE4]/20 text-[#00658C] border border-[#00658C]/40 rounded"
              >
                {weatherLoading ? 'Loading...' : 'Fetch Live'}
              </button>
            </div>
            {state.params.weather && (
              <div className="text-[11px] text-[#516984] bg-[#F1F7FD] p-2 rounded border border-[#C9DAEB]">
                <div className="text-[#17324D] font-medium">{state.params.weather.sourceLabel}</div>
                {state.params.weather.errorNote && (
                  <div className="text-[#8A610B] mt-0.5">{state.params.weather.errorNote}</div>
                )}
              </div>
            )}

            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-[#516984]">Wind Speed</span>
                <span className="font-mono text-[#17324D]">{state.params.wind.speed.toFixed(1)} m/s</span>
              </div>
              <input
                type="range"
                min="0"
                max="12"
                step="0.2"
                value={state.params.wind.speed}
                onChange={(e) => updateWind(parseFloat(e.target.value), state.params.wind.directionDeg)}
                className="w-full accent-[#00658C]"
              />
            </div>

            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-[#516984]">Wind From (Met °)</span>
                <span className="font-mono text-[#17324D]">{state.params.wind.directionDeg.toFixed(0)}°</span>
              </div>
              <input
                type="range"
                min="0"
                max="360"
                step="5"
                value={state.params.wind.directionDeg}
                onChange={(e) => updateWind(state.params.wind.speed, parseFloat(e.target.value))}
                className="w-full accent-[#00658C]"
              />
            </div>

            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-[#516984]">Diffusion D</span>
                <span className="font-mono text-[#17324D]">{state.params.diffusion.toFixed(1)} m²/s</span>
              </div>
              <input
                type="range"
                min="0"
                max="60"
                step="1"
                value={state.params.diffusion}
                onChange={(e) => updateParams({ diffusion: parseFloat(e.target.value) })}
                className="w-full accent-[#00658C]"
              />
            </div>
          </div>

          {/* Model Mode & Stability */}
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#516984] flex items-center gap-1">
                <Sliders className="w-3.5 h-3.5" /> Dispersion Mode
              </span>
              <select
                value={state.params.modelMode ?? 'eulerian'}
                onChange={(e) => updateParams({ modelMode: e.target.value as 'eulerian' | 'gaussian' | 'particles' })}
                className="bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1 text-sm text-[#17324D]"
              >
                <option value="eulerian">Eulerian PDE (2-D)</option>
                <option value="gaussian">Gaussian Plume (Steady)</option>
                <option value="particles">Tracer Particles</option>
              </select>
            </div>

            <div
              className={`p-2 rounded text-[11px] border ${
                stability.stable
                  ? 'bg-[#00ABE4]/10 border-[#00658C]/30 text-[#00658C]'
                  : 'bg-[#8A610B]/10 border-[#8A610B]/30 text-[#8A610B]'
              }`}
            >
              CFL+Diff ν = {stability.combinedNumber.toFixed(3)} ·{' '}
              {stability.stable ? 'Stable' : 'Auto-Substepping Active'}
            </div>
          </div>
        </div>

        {/* Center Flagship Interactive Map */}
        <div className="simulation-map min-w-0 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg px-3 py-2 text-sm">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPlaceMode(placeMode === 'point' ? 'none' : 'point')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-sm font-medium ${
                  placeMode === 'point'
                    ? 'bg-[#00ABE4] text-[#102F49]'
                    : 'bg-[#F1F7FD] text-[#17324D] border border-[#C9DAEB]'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" />
                {placeMode === 'point' ? 'Click Map to Place Stack' : 'Place Source'}
              </button>

              <select
                value={basemap}
                onChange={(e) => setBasemap(e.target.value as BasemapStyle)}
                className="bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1 text-sm text-[#17324D]"
              >
                <option value="dark">Dark Scientific</option>
                <option value="streets">Street Map</option>
                <option value="satellite">Satellite</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <label className="flex items-center gap-1 cursor-pointer text-[#516984]">
                <input type="checkbox" checked={showHeatmap} onChange={(e) => setShowHeatmap(e.target.checked)} />
                Heatmap
              </label>
              <label className="flex items-center gap-1 cursor-pointer text-[#516984]">
                <input type="checkbox" checked={showWindVectors} onChange={(e) => setShowWindVectors(e.target.checked)} />
                Wind
              </label>
              <label className="flex items-center gap-1 cursor-pointer text-[#516984]">
                <input type="checkbox" checked={showParticles} onChange={(e) => setShowParticles(e.target.checked)} />
                Plume
              </label>
              <label className="flex items-center gap-1 text-[#516984]"><input type="checkbox" checked={showReceptors} onChange={e => setShowReceptors(e.target.checked)} /> Receptors</label>
              <label className="flex items-center gap-1 text-[#516984]"><input type="checkbox" checked={showProposed} onChange={e => setShowProposed(e.target.checked)} /> Stations</label>
              <button
                onClick={() => setShow3dSurface(!show3dSurface)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] ${
                  show3dSurface
                    ? 'bg-[#00658C]/20 border-[#00658C] text-[#00658C]'
                    : 'bg-[#F1F7FD] border-[#C9DAEB] text-[#516984]'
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
                className="w-16 accent-[#00658C]"
                aria-label="Heatmap opacity"
                title="Heatmap Opacity"
              />
            </div>
          </div>

          <div className="min-w-0">
            <GeospatialMap
              heightClass="h-[clamp(420px,69vh,820px)]"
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
        <div className="simulation-side min-w-0 bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-3 space-y-3 overflow-y-auto">
          {/* Live Metrics */}
          <div className="grid grid-cols-2 gap-2 pb-3 border-b border-[#C9DAEB]">
            <div className="bg-[#F1F7FD] p-2 rounded border border-[#C9DAEB]">
              <div className="text-[11px] text-[#516984]">Domain Mass</div>
              <div className="text-sm font-mono font-bold text-[#17324D]">
                {((state.massBalance?.domainMassUg ?? 0) / 1e6).toFixed(2)} g
              </div>
            </div>
            <div className="bg-[#F1F7FD] p-2 rounded border border-[#C9DAEB]">
              <div className="text-[11px] text-[#516984]">Inspected Cell</div>
              <div className="text-sm font-mono font-bold text-[#00658C]">
                {selectedCellVal.toFixed(1)} µg/m²
              </div>
            </div>
            <div className="bg-[#F1F7FD] p-2 rounded border border-[#C9DAEB]">
              <div className="text-[11px] text-[#516984]">Outflow Loss</div>
              <div className="text-sm font-mono text-[#17324D]">
                {((state.massBalance?.boundaryOutflowUg ?? 0) / 1e6).toFixed(2)} g
              </div>
            </div>
            <div className="bg-[#F1F7FD] p-2 rounded border border-[#C9DAEB]">
              <div className="text-[11px] text-[#516984]">Balance Residual</div>
              <div className="text-sm font-mono text-[#00658C]">
                {(state.massBalance?.residualUg ?? 0).toExponential(1)}
              </div>
            </div>
          </div>

          {/* Sources List */}
          <div className="space-y-2 pb-3 border-b border-[#C9DAEB]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#17324D] flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-[#A45217]" /> Emission Sources ({state.params.sources.length})
              </span>
              <button
                onClick={() => setShowSaveModal(true)}
                className="text-[11px] flex items-center gap-1 text-[#00658C] hover:underline"
              >
                <Save className="w-3 h-3" /> Save
              </button>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {state.params.sources.map((src) => (
                <div key={src.id} className="bg-[#F1F7FD] p-2 rounded border border-[#C9DAEB] text-sm space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium truncate max-w-[160px]">{src.label}</span>
                    <button onClick={() => removeSource(src.id)} className="text-[#B42332]">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#516984] uppercase">{src.kind ?? 'point'} · µg/s:</span>
                    <input
                      type="number"
                      value={src.rate}
                      onChange={(e) => updateSource(src.id, { rate: parseFloat(e.target.value) || 0 })}
                      className="w-24 bg-[#E9F1FA] border border-[#C9DAEB] rounded px-1.5 py-0.5 font-mono text-right"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Monitoring Station Optimizer Quick Trigger */}
          <div className="space-y-2 pb-3 border-b border-[#C9DAEB]">
            <button
              onClick={runStationOptimization}
              className="w-full py-2 px-3 bg-[#00ABE4] hover:bg-[#008DBB] text-[#102F49] rounded font-semibold text-sm flex items-center justify-center gap-1.5"
            >
              <Radio className="w-3.5 h-3.5" /> Recommend Monitoring Stations
            </button>

            {selectedStation && (
              <div className="bg-[#F1F7FD] p-2.5 rounded border border-[#00658C]/40 text-[11px] space-y-1">
                <div className="flex justify-between font-mono font-bold text-[#00658C]">
                  <span>{selectedStation.id}</span>
                  <span>Score: {selectedStation.suitabilityScore}/100</span>
                </div>
                <div className="text-[#00658C] capitalize">{selectedStation.category.replace('_', ' ')}</div>
                <p className="text-[#17324D] leading-snug">{selectedStation.reason}</p>
                <div className="text-[#516984] text-[11px]">
                  Modelled Conc: {selectedStation.predictedConcUgM2.toFixed(1)} µg/m² · Coverage +
                  {selectedStation.incrementalCoveragePct}%
                </div>
              </div>
            )}
            {optimizationResult && (
              <div className="text-[11px] text-[#516984]">
                Coverage: {optimizationResult.coverageBeforePct}% →{' '}
                <span className="text-[#00658C] font-semibold">{optimizationResult.coverageAfterPct}%</span>
              </div>
            )}
          </div>

          {/* Scientific Uncertainty & Limitations */}
          <div className="bg-[#F1F7FD] border border-[#C9DAEB] rounded p-2.5 text-[11px] text-[#516984] space-y-1">
            <div className="font-semibold text-[#8A610B] flex items-center gap-1">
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
      <div className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {state.isRunning ? (
            <button
              onClick={pauseSimulation}
              className="px-3.5 py-1.5 bg-[#8A610B] text-[#FFFFFF] rounded text-sm font-semibold flex items-center gap-1.5"
            >
              <Pause className="w-3.5 h-3.5" /> Pause
            </button>
          ) : (
            <button
              onClick={startSimulation}
              disabled={state.isComplete}
              className="px-3.5 py-1.5 bg-[#00ABE4] text-[#102F49] disabled:opacity-40 rounded text-sm font-semibold flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> {state.t > 0 ? 'Resume' : 'Run'}
            </button>
          )}
          <button
            onClick={stopSimulation}
            className="px-2.5 py-1.5 bg-[#F1F7FD] border border-[#C9DAEB] rounded text-sm text-[#17324D]"
            aria-label="Stop simulation"
            title="Stop"
          >
            <Square className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            onClick={stepSimulationOnce}
            disabled={state.isRunning || state.isComplete}
            className="px-2.5 py-1.5 bg-[#F1F7FD] border border-[#C9DAEB] rounded text-sm text-[#17324D] disabled:opacity-40 flex items-center gap-1"
          >
            <StepForward className="w-3.5 h-3.5" aria-hidden="true" /> +{state.params.dt}s
          </button>
          <button
            onClick={resetSimulation}
            className="px-2.5 py-1.5 bg-[#F1F7FD] border border-[#C9DAEB] rounded text-sm text-[#516984] hover:text-[#17324D]"
            aria-label="Reset simulation"
            title="Reset"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Timeline Scrubber */}
        <div className="flex-1 min-w-0 basis-[240px] flex items-center gap-3">
          <span className="text-[11px] font-mono text-[#00658C] w-16">{state.t.toFixed(1)}s</span>
          <input
            type="range"
            min="0"
            max={state.params.duration}
            step={state.params.dt}
            value={state.t}
            onChange={(e) => seekTimeline(parseFloat(e.target.value))}
            disabled={timelineFrames.length === 0}
            className="flex-1 accent-[#00658C]"
            aria-label="Simulation timeline scrubber"
            title="Scrub stored simulation frames"
          />
          <span className="text-[11px] font-mono text-[#516984] w-14 text-right">{state.params.duration}s</span>
        </div>

        <div className="flex items-center gap-2 text-sm text-[#516984]">
          <label htmlFor="sim-speed-select">Speed:</label>
          <select
            id="sim-speed-select"
            value={state.params.animationSpeed}
            onChange={(e) => updateParams({ animationSpeed: Number(e.target.value) })}
            className="bg-[#F1F7FD] border border-[#C9DAEB] rounded px-2 py-1 text-sm text-[#17324D]"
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
            className="bg-[#FFFFFF] border border-[#C9DAEB] rounded-lg p-5 max-w-sm w-full space-y-3"
          >
            <h3 className="text-sm font-bold text-[#17324D]">Save Geospatial Scenario</h3>
            <input
              type="text"
              required
              placeholder="e.g., Manali Refinery Afternoon Sea Breeze"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              className="w-full bg-[#F1F7FD] border border-[#C9DAEB] rounded px-3 py-2 text-sm text-[#17324D]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="px-3 py-1.5 text-sm text-[#516984]"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 text-sm bg-[#00ABE4] text-[#102F49] font-semibold rounded">
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

