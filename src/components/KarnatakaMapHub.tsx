import React, { useEffect, useState, useMemo } from 'react';
import { Box, Layers, Map as MapIcon, Compass, Thermometer, Droplets, CloudRain, Waves, Activity } from 'lucide-react';
import { RainfallStation, RiverStation, EarthquakeEvent } from '../types';
import { KARNATAKA_DISTRICTS, COASTAL_DISTRICTS, matchesDistrictFilter } from '../data/karnatakaDistricts';
import { Karnataka3DMap } from './Karnataka3DMap';
import { InteractiveMap } from './InteractiveMap';
import { LeafletDisasterMap } from './LeafletDisasterMap';
import { backendApi, ReservoirSummary, fetchLiveDistrictWeather, BackendWeatherObs } from '../services/backendApi';

interface KarnatakaMapHubProps {
  rainfallStations: RainfallStation[];
  riverStations: RiverStation[];
  earthquakes: EarthquakeEvent[];
  selectedDistrict: string;
  onSelectDistrict: (district: string) => void;
  onNavigateTab?: (tab: string) => void;
}

export const KarnatakaMapHub: React.FC<KarnatakaMapHubProps> = ({
  rainfallStations,
  riverStations,
  earthquakes,
  selectedDistrict,
  onSelectDistrict,
  onNavigateTab,
}) => {
  const [mapMode, setMapMode] = useState<'3d' | '2d' | 'leaflet'>('3d');
  const [reservoirs, setReservoirs] = useState<ReservoirSummary[]>([]);
  const [districtWeather, setDistrictWeather] = useState<BackendWeatherObs | null>(null);

  useEffect(() => {
    backendApi
      .getReservoirsSummary()
      .then((res) => setReservoirs(res.reservoirs || []))
      .catch(() => setReservoirs([]));
  }, []);

  const activeDistrictInfo = useMemo(() => {
    if (selectedDistrict === 'All districts' || selectedDistrict === 'Coastal Karnataka') {
      return null;
    }
    return KARNATAKA_DISTRICTS.find(
      (d) => d.name.toLowerCase() === selectedDistrict.toLowerCase()
    ) || null;
  }, [selectedDistrict]);

  useEffect(() => {
    const target =
      activeDistrictInfo ||
      KARNATAKA_DISTRICTS.find((d) => d.name === 'Dakshina Kannada') ||
      KARNATAKA_DISTRICTS[0];
    let mounted = true;
    fetchLiveDistrictWeather(target.name, target.lat, target.lng).then((obs) => {
      if (mounted) setDistrictWeather(obs);
    });
    return () => {
      mounted = false;
    };
  }, [activeDistrictInfo]);

  const scopedRain = useMemo(
    () => rainfallStations.filter((s) => matchesDistrictFilter(s.district, selectedDistrict)),
    [rainfallStations, selectedDistrict]
  );
  const scopedRivers = useMemo(
    () => riverStations.filter((r) => matchesDistrictFilter(r.district, selectedDistrict)),
    [riverStations, selectedDistrict]
  );
  const peakRain = useMemo(() => {
    const active = scopedRain.filter((s) => s.rainfall_24h_mm !== null);
    if (active.length === 0) return null;
    return [...active].sort((a, b) => (b.rainfall_24h_mm ?? 0) - (a.rainfall_24h_mm ?? 0))[0];
  }, [scopedRain]);
  const peakRiver = useMemo(() => {
    const active = scopedRivers.filter((r) => r.discharge_m3s !== null);
    if (active.length === 0) return null;
    return [...active].sort((a, b) => (b.discharge_m3s ?? 0) - (a.discharge_m3s ?? 0))[0];
  }, [scopedRivers]);
  const nearbyQuakes = useMemo(
    () => earthquakes.filter((e) => e.distanceKm <= 300),
    [earthquakes]
  );

  // Prioritize Coastal Karnataka districts first in the directory
  const sortedDistricts = useMemo(() => {
    return [...KARNATAKA_DISTRICTS].sort((a, b) => {
      const aC = COASTAL_DISTRICTS.includes(a.name) ? 1 : 0;
      const bC = COASTAL_DISTRICTS.includes(b.name) ? 1 : 0;
      if (aC !== bC) return bC - aC;
      return a.name.localeCompare(b.name);
    });
  }, []);

  return (
    <div className="space-y-5">
      {/* Top Workspace Header & View Mode Switcher */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#5eead4]">
            <Compass className="w-4 h-4" />
            <span>Geospatial Intelligence Viewport · All 31 Karnataka Districts &amp; Stations</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight mt-1">
            Interactive Karnataka 3D Geospatial Map
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Click any district on the 3D terrain to inspect local weather, rainfall, river water levels, and verified earthquake epicentres.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#060f1d] border border-cyan-500/20 self-start lg:self-auto">
          <button
            onClick={() => setMapMode('3d')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mapMode === '3d'
                ? 'bg-gradient-to-r from-[#2dd4bf] to-[#38bdf8] text-[#031017] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>3D Terrain Map</span>
          </button>
          <button
            onClick={() => setMapMode('2d')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mapMode === '2d'
                ? 'bg-gradient-to-r from-[#2dd4bf] to-[#38bdf8] text-[#031017] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>2D District Vector</span>
          </button>
          <button
            onClick={() => setMapMode('leaflet')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mapMode === 'leaflet'
                ? 'bg-gradient-to-r from-[#2dd4bf] to-[#38bdf8] text-[#031017] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>GIS Satellite (Leaflet)</span>
          </button>
        </div>
      </div>

      {/* Main Map Viewport */}
      {mapMode === '3d' && (
        <Karnataka3DMap
          rainfallStations={rainfallStations}
          riverStations={riverStations}
          earthquakes={earthquakes}
          selectedDistrict={selectedDistrict}
          onSelectDistrict={onSelectDistrict}
          variant="full"
          onNavigateTab={onNavigateTab}
        />
      )}

      {mapMode === '2d' && (
        <InteractiveMap
          rainfallStations={rainfallStations}
          riverStations={riverStations}
          selectedDistrict={selectedDistrict}
          onSelectDistrict={onSelectDistrict}
          earthquakes={earthquakes}
        />
      )}

      {mapMode === 'leaflet' && (
        <LeafletDisasterMap
          rainfallStations={rainfallStations}
          riverStations={riverStations}
          reservoirs={reservoirs}
          earthquakes={earthquakes}
        />
      )}

      {/* Selected District Observations Panel (Weather, Rainfall, River Water Level & Discharge, Earthquakes) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="glass-panel rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="flex items-center gap-1.5 text-amber-300">
              <Thermometer className="w-3.5 h-3.5" />
              Air Temperature
            </span>
            <span className="font-mono text-[10px] text-[#6ee7b7]">
              {districtWeather ? 'LIVE' : 'UNAVAILABLE'}
            </span>
          </div>
          <div className="text-xl font-mono font-bold text-white tabular-nums">
            {districtWeather?.temperature_c !== null && districtWeather?.temperature_c !== undefined
              ? `${districtWeather.temperature_c.toFixed(1)} °C`
              : 'Unavailable'}
          </div>
          <div className="text-[10px] text-slate-400 truncate">
            {districtWeather ? `${districtWeather.district} · Open-Meteo` : 'Sync unavailable'}
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="flex items-center gap-1.5 text-sky-300">
              <Droplets className="w-3.5 h-3.5" />
              Humidity
            </span>
            <span className="font-mono text-[10px] text-[#6ee7b7]">
              {districtWeather ? 'LIVE' : 'UNAVAILABLE'}
            </span>
          </div>
          <div className="text-xl font-mono font-bold text-white tabular-nums">
            {districtWeather?.humidity_pct !== null && districtWeather?.humidity_pct !== undefined
              ? `${districtWeather.humidity_pct}%`
              : 'Unavailable'}
          </div>
          <div className="text-[10px] text-slate-400 truncate">
            {districtWeather ? districtWeather.observed_at : 'Sync unavailable'}
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="flex items-center gap-1.5 text-[#5eead4]">
              <CloudRain className="w-3.5 h-3.5" />
              Rainfall ({scopedRain.length} stns)
            </span>
            <span className="font-mono text-[10px] text-amber-300">
              {peakRain ? 'HISTORICAL' : 'UNAVAILABLE'}
            </span>
          </div>
          <div className="text-xl font-mono font-bold text-white tabular-nums">
            {peakRain?.rainfall_24h_mm !== null && peakRain?.rainfall_24h_mm !== undefined
              ? `${peakRain.rainfall_24h_mm} mm`
              : 'Unavailable'}
          </div>
          <div className="text-[10px] text-slate-400 truncate">
            {peakRain ? `24h peak · ${peakRain.station}` : 'No CSV station in scope'}
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="flex items-center gap-1.5 text-cyan-300">
              <Waves className="w-3.5 h-3.5" />
              River Gauges ({scopedRivers.length})
            </span>
            <span className="font-mono text-[10px] text-amber-300">
              {peakRiver ? 'HISTORICAL' : 'UNAVAILABLE'}
            </span>
          </div>
          <div className="text-xl font-mono font-bold text-white tabular-nums">
            {peakRiver?.discharge_m3s !== null && peakRiver?.discharge_m3s !== undefined
              ? `${peakRiver.discharge_m3s} m³/s`
              : 'Unavailable'}
          </div>
          <div className="text-[10px] text-slate-400 truncate">
            {peakRiver
              ? `${peakRiver.station} · Stage ${
                  peakRiver.water_level_m !== undefined && peakRiver.water_level_m !== null
                    ? `${peakRiver.water_level_m.toFixed(1)} m`
                    : 'Unavailable'
                }`
              : 'No river gauge in scope'}
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="flex items-center gap-1.5 text-amber-400">
              <Activity className="w-3.5 h-3.5" />
              Verified Epicentres
            </span>
            <span className="font-mono text-[10px] text-[#6ee7b7]">USGS/NCS</span>
          </div>
          <div className="text-xl font-mono font-bold text-white tabular-nums">
            {nearbyQuakes.length} (&le;300 km)
          </div>
          <div className="text-[10px] text-slate-400 truncate">
            Regional seismic catalog
          </div>
        </div>
      </div>

      {/* Selected District Geospatial Summary + Interactive Quick District Directory (Coastal Prioritized) */}
      <div className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">
              District Directory — Coastal Karnataka Prioritized (31 Districts)
            </h2>
            <p className="text-xs text-slate-400">
              {activeDistrictInfo
                ? `Selected: ${activeDistrictInfo.name} · Division: ${activeDistrictInfo.division} · Basin: ${activeDistrictInfo.basin} · HQ: ${activeDistrictInfo.headquarters}`
                : `Active Scope: ${selectedDistrict} — click any district to smoothly zoom and inspect`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onSelectDistrict('Coastal Karnataka')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                selectedDistrict === 'Coastal Karnataka'
                  ? 'bg-[#2dd4bf]/20 border-[#2dd4bf]/50 text-[#5eead4]'
                  : 'bg-[#071324] border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              Coastal Karnataka
            </button>
            <button
              onClick={() => onSelectDistrict('All districts')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                selectedDistrict === 'All districts'
                  ? 'bg-[#2dd4bf]/20 border-[#2dd4bf]/50 text-[#5eead4]'
                  : 'bg-[#071324] border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              All 31 Districts
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
          {sortedDistricts.map((d) => {
            const isActive = selectedDistrict.toLowerCase() === d.name.toLowerCase();
            const isCoastal = COASTAL_DISTRICTS.includes(d.name);
            return (
              <button
                key={d.id}
                onClick={() => onSelectDistrict(d.name)}
                className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#2dd4bf]/20 border-[#2dd4bf] text-white'
                    : isCoastal
                    ? 'bg-[#081c30] border-[#2dd4bf]/30 hover:border-[#5eead4] text-slate-100'
                    : 'bg-[#06101e] border-slate-800 hover:border-cyan-500/35 text-slate-300 hover:text-white'
                }`}
              >
                <div className="text-xs font-semibold truncate">{d.name}</div>
                <div className="text-[10px] font-mono mt-0.5 flex justify-between text-slate-400">
                  <span className={isCoastal ? 'text-[#5eead4]' : ''}>{d.division}</span>
                  <span
                    className={
                      d.warningStatus === 'HIGH'
                        ? 'text-red-400 font-bold'
                        : d.warningStatus === 'MODERATE'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }
                  >
                    {d.warningStatus}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

