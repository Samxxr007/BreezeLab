// BreezeLab 2.0 – Atmospheric & Weather Integration Page

import React, { useState } from 'react';
import { useSimulation } from '../state/simulationStore';
import {
  fetchHistoricalWeather,
  fetchLiveWeather,
  fetchOpenMeteoAirQuality,
  type AirQualityObservation,
} from '../services/weatherService';
import { CloudSun, Wind, History, Sliders } from 'lucide-react';

export const AtmosphericPage: React.FC = () => {
  const { state, applyWeatherSnapshot, updateWind } = useSimulation();
  const bounds = state.params.grid.bounds;
  const lat = bounds?.centerLat ?? 13.165;
  const lng = bounds?.centerLng ?? 80.265;

  const [histDate, setHistDate] = useState('2026-01-15');
  const [loading, setLoading] = useState(false);
  const [aqObs, setAqObs] = useState<AirQualityObservation | null>(null);

  const handleLive = async () => {
    setLoading(true);
    const [w, aq] = await Promise.all([fetchLiveWeather(lat, lng), fetchOpenMeteoAirQuality(lat, lng)]);
    applyWeatherSnapshot(w);
    setAqObs(aq);
    setLoading(false);
  };

  const handleHistorical = async () => {
    setLoading(true);
    const w = await fetchHistoricalWeather(lat, lng, histDate);
    applyWeatherSnapshot(w);
    setLoading(false);
  };

  const w = state.params.weather;

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#EAF1F7] flex items-center gap-2">
            <CloudSun className="w-5 h-5 text-[#35C8CF]" /> Atmospheric & Weather Conditions
          </h1>
          <p className="text-xs text-[#8292A6]">
            Open-Meteo live/historical meteorological feeds directly drive the numerical solver's wind components (u_x, u_y).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleLive}
            disabled={loading}
            className="px-3.5 py-2 bg-[#17B897] text-[#0B1220] rounded text-xs font-semibold"
          >
            {loading ? 'Fetching...' : 'Fetch Live Weather & AQ'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Current Active Weather */}
        <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-4 space-y-2 text-xs">
          <div className="font-semibold text-[#35C8CF] flex items-center gap-1.5">
            <Wind className="w-4 h-4" /> Active Solver Meteorology
          </div>
          <div className="p-2.5 bg-[#182536] rounded border border-[#25364C] space-y-1">
            <div className="text-[#EAF1F7] font-medium">{w?.sourceLabel ?? 'Manual Mode'}</div>
            <div className="text-[10px] text-[#8292A6]">Timestamp: {w?.timestamp ?? 'N/A'}</div>
            <div className="font-mono text-[#17B897] pt-1">
              |u| = {state.params.wind.speed.toFixed(2)} m/s · From {state.params.wind.directionDeg.toFixed(0)}°
            </div>
            <div className="font-mono text-[11px] text-[#8292A6]">
              u_x = {state.params.wind.ux.toFixed(2)} m/s · u_y = {state.params.wind.uy.toFixed(2)} m/s
            </div>
          </div>
          {w?.resolutionNote && <p className="text-[10px] text-[#8292A6]">{w.resolutionNote}</p>}
          {w?.errorNote && <p className="text-[10px] text-[#F2DF54]">{w.errorNote}</p>}
        </div>

        {/* Historical Archive */}
        <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-4 space-y-3 text-xs">
          <div className="font-semibold text-[#EAF1F7] flex items-center gap-1.5">
            <History className="w-4 h-4 text-[#F59E35]" /> Historical Weather Scenario
          </div>
          <input
            type="date"
            value={histDate}
            onChange={(e) => setHistDate(e.target.value)}
            className="w-full bg-[#182536] border border-[#25364C] rounded px-2.5 py-1.5 text-[#EAF1F7]"
          />
          <button
            onClick={handleHistorical}
            disabled={loading}
            className="w-full py-2 bg-[#182536] hover:bg-[#223247] border border-[#25364C] rounded text-xs font-semibold text-[#35C8CF]"
          >
            Load ERA5 Historical Wind
          </button>
          {aqObs && !aqObs.error && (
            <div className="p-2.5 bg-[#182536] rounded border border-[#25364C] space-y-1 text-[11px]">
              <div className="text-[#17B897] font-semibold">Open-Meteo Ambient Background AQ</div>
              <div className="font-mono">
                PM2.5: {aqObs.pm25 ?? '–'} µg/m³ · PM10: {aqObs.pm10 ?? '–'} µg/m³
              </div>
              <div className="font-mono">
                NO₂: {aqObs.no2 ?? '–'} · SO₂: {aqObs.so2 ?? '–'} µg/m³
              </div>
            </div>
          )}
        </div>

        {/* Manual Experimental Override */}
        <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-4 space-y-3 text-xs">
          <div className="font-semibold text-[#EAF1F7] flex items-center gap-1.5">
            <Sliders className="w-4 h-4 text-[#17B897]" /> Manual Mathematical Experiment
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[#8292A6]">Wind Speed (m/s)</span>
              <span className="font-mono">{state.params.wind.speed.toFixed(1)}</span>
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
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[#8292A6]">Direction From (°)</span>
              <span className="font-mono">{state.params.wind.directionDeg.toFixed(0)}°</span>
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
        </div>
      </div>
    </div>
  );
};
