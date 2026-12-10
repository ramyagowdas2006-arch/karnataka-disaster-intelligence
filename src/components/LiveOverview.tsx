import React, { useEffect, useMemo, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import {
  CloudRain,
  Waves,
  Activity,
  Thermometer,
  Wind,
  Droplets,
  Gauge,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  FlaskConical,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import {
  RainfallStation,
  RiverStation,
  RiskAssessmentResult,
  EarthquakeEvent,
  DemoSimulationState,
  DataSourceStatusType,
} from '../types';
import {
  KARNATAKA_DISTRICTS,
  COASTAL_DISTRICTS,
  matchesDistrictFilter,
} from '../data/karnatakaDistricts';
import {
  BackendWeatherObs,
  fetchLiveDistrictWeather,
  formatCompassDirection,
} from '../services/backendApi';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

interface LiveOverviewProps {
  selectedDistrict: string;
  latestRainfallStation?: RainfallStation;
  latestRiverStation?: RiverStation;
  activeRisk: RiskAssessmentResult;
  rainfallStations: RainfallStation[];
  riverStations: RiverStation[];
  totalRainStations: number;
  totalRiverStations: number;
  dataFreshnessTimestamp: string;
  onSelectDistrict?: (district: string) => void;
  onNavigateTab?: (tab: string) => void;
  earthquakes?: EarthquakeEvent[];
  earthquakeStatus?: 'LIVE' | 'FALLBACK_VERIFIED' | 'ERROR';
  earthquakeLastFetch?: string;
  demoSimulation?: DemoSimulationState | null;
  onResetDemo?: () => void;
}

const StatusPill: React.FC<{ status: DataSourceStatusType }> = ({ status }) => {
  const styles: Record<DataSourceStatusType, string> = {
    LIVE: 'bg-emerald-500/15 text-[#6ee7b7] border-emerald-400/30',
    HISTORICAL: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    DELAYED: 'bg-orange-500/15 text-orange-300 border-orange-400/30',
    UNAVAILABLE: 'bg-slate-800/80 text-slate-400 border-slate-700',
    DEMO: 'bg-amber-500/20 text-amber-200 border-amber-400/50',
  };
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-mono font-semibold tracking-wide ${styles[status]}`}
    >
      {status}
    </span>
  );
};

export const LiveOverview: React.FC<LiveOverviewProps> = ({
  selectedDistrict,
  latestRainfallStation,
  latestRiverStation,
  activeRisk,
  rainfallStations,
  riverStations,
  totalRainStations,
  totalRiverStations,
  dataFreshnessTimestamp,
  onSelectDistrict,
  onNavigateTab,
  earthquakes = [],
  earthquakeStatus = 'LIVE',
  earthquakeLastFetch,
  demoSimulation,
  onResetDemo,
}) => {
  const [liveWeather, setLiveWeather] = useState<BackendWeatherObs | null>(null);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(true);
  const [chartMetric, setChartMetric] = useState<'rainfall' | 'river'>('rainfall');
  const [expandDistricts, setExpandDistricts] = useState<boolean>(false);
  const [expandDetails, setExpandDetails] = useState<boolean>(false);
  const [districtSearch, setDistrictSearch] = useState<string>('');

  const weatherDistrict = useMemo(() => {
    if (selectedDistrict === 'Coastal Karnataka' || selectedDistrict === 'All districts') {
      return KARNATAKA_DISTRICTS.find((d) => d.name === 'Dakshina Kannada') || KARNATAKA_DISTRICTS[0];
    }
    return (
      KARNATAKA_DISTRICTS.find((d) => d.name.toLowerCase() === selectedDistrict.toLowerCase()) ||
      KARNATAKA_DISTRICTS[0]
    );
  }, [selectedDistrict]);

  useEffect(() => {
    let active = true;
    setWeatherLoading(true);
    fetchLiveDistrictWeather(weatherDistrict.name, weatherDistrict.lat, weatherDistrict.lng)
      .then((obs) => {
        if (active) {
          setLiveWeather(obs);
          setWeatherLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setLiveWeather(null);
          setWeatherLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [weatherDistrict]);

  const weatherStatus: DataSourceStatusType = useMemo(() => {
    if (weatherLoading && !liveWeather) return 'DELAYED';
    return liveWeather ? 'LIVE' : 'UNAVAILABLE';
  }, [weatherLoading, liveWeather]);

  const scopedRainStations = useMemo(
    () => rainfallStations.filter((s) => matchesDistrictFilter(s.district, selectedDistrict)),
    [rainfallStations, selectedDistrict]
  );

  const scopedRiverStations = useMemo(
    () => riverStations.filter((r) => matchesDistrictFilter(r.district, selectedDistrict)),
    [riverStations, selectedDistrict]
  );

  const peakRainStation = useMemo(() => {
    const active = scopedRainStations.filter((s) => s.rainfall_24h_mm !== null);
    if (active.length === 0) return latestRainfallStation || null;
    return [...active].sort((a, b) => (b.rainfall_24h_mm ?? 0) - (a.rainfall_24h_mm ?? 0))[0];
  }, [scopedRainStations, latestRainfallStation]);

  const peakRiverStation = useMemo(() => {
    const active = scopedRiverStations.filter((r) => r.discharge_m3s !== null);
    if (active.length === 0) return latestRiverStation || null;
    return [...active].sort((a, b) => (b.discharge_m3s ?? 0) - (a.discharge_m3s ?? 0))[0];
  }, [scopedRiverStations, latestRiverStation]);

  const riverStatus: DataSourceStatusType = useMemo(() => {
    if (!peakRiverStation || peakRiverStation.discharge_m3s === null) return 'UNAVAILABLE';
    return 'HISTORICAL';
  }, [peakRiverStation]);

  const rainCsvStatus: DataSourceStatusType = useMemo(() => {
    if (!peakRainStation || peakRainStation.rainfall_24h_mm === null) return 'UNAVAILABLE';
    return 'HISTORICAL';
  }, [peakRainStation]);

  const nearbyEarthquakes = useMemo(
    () => earthquakes.filter((e) => e.distanceKm <= 300),
    [earthquakes]
  );

  const latestEq = useMemo(() => {
    const pool = nearbyEarthquakes.length > 0 ? nearbyEarthquakes : earthquakes;
    if (pool.length === 0) return null;
    return [...pool].sort((a, b) => b.epochMs - a.epochMs)[0];
  }, [nearbyEarthquakes, earthquakes]);

  const eqFeedStatus: DataSourceStatusType = useMemo(() => {
    if (!latestEq) return earthquakeStatus === 'ERROR' ? 'UNAVAILABLE' : 'DELAYED';
    return earthquakeStatus === 'LIVE' ? 'LIVE' : 'HISTORICAL';
  }, [latestEq, earthquakeStatus]);

  // District-wise consolidated observations for Chart & Expandable Table
  const districtObservations = useMemo(() => {
    return KARNATAKA_DISTRICTS.map((dist) => {
      const rains = rainfallStations.filter(
        (s) => s.district.toLowerCase() === dist.name.toLowerCase() && s.rainfall_24h_mm !== null
      );
      const rivers = riverStations.filter(
        (r) => r.district.toLowerCase() === dist.name.toLowerCase() && r.discharge_m3s !== null
      );
      const peakRain = rains.length
        ? [...rains].sort((a, b) => (b.rainfall_24h_mm ?? 0) - (a.rainfall_24h_mm ?? 0))[0]
        : null;
      const peakRiv = rivers.length
        ? [...rivers].sort((a, b) => (b.discharge_m3s ?? 0) - (a.discharge_m3s ?? 0))[0]
        : null;

      return {
        district: dist,
        isCoastal: COASTAL_DISTRICTS.includes(dist.name),
        rain24h: peakRain?.rainfall_24h_mm ?? null,
        rain1h: peakRain?.rainfall_1h_mm ?? null,
        rainStation: peakRain?.station ?? null,
        discharge: peakRiv?.discharge_m3s ?? null,
        waterLevel: peakRiv?.water_level_m ?? null,
        riverName: peakRiv?.river ?? null,
        warningLevel: peakRiv?.warning_level_m3s ?? null,
        status: (peakRain || peakRiv ? 'HISTORICAL' : 'UNAVAILABLE') as DataSourceStatusType,
      };
    });
  }, [rainfallStations, riverStations]);

  // Chart data (top 10 reporting districts for clean legibility)
  const chartSourceList = useMemo(() => {
    if (chartMetric === 'rainfall') {
      return districtObservations
        .filter((d) => d.rain24h !== null)
        .sort((a, b) => (b.rain24h ?? 0) - (a.rain24h ?? 0))
        .slice(0, 10);
    }
    return districtObservations
      .filter((d) => d.discharge !== null)
      .sort((a, b) => (b.discharge ?? 0) - (a.discharge ?? 0))
      .slice(0, 10);
  }, [districtObservations, chartMetric]);

  const chartData = useMemo(() => {
    if (chartMetric === 'rainfall') {
      return {
        labels: chartSourceList.map((d) => d.district.name),
        datasets: [
          {
            label: '24h Peak Rainfall (mm)',
            data: chartSourceList.map((d) => d.rain24h ?? 0),
            backgroundColor: chartSourceList.map((d) =>
              (d.rain24h ?? 0) >= 115.5
                ? 'rgba(248, 113, 113, 0.78)'
                : d.isCoastal
                ? 'rgba(45, 212, 191, 0.82)'
                : 'rgba(56, 189, 248, 0.72)'
            ),
            borderColor: chartSourceList.map((d) =>
              (d.rain24h ?? 0) >= 115.5 ? '#f87171' : d.isCoastal ? '#5eead4' : '#38bdf8'
            ),
            borderWidth: 1,
            borderRadius: 6,
          },
        ],
      };
    }

    return {
      labels: chartSourceList.map((d) => d.district.name),
      datasets: [
        {
          label: 'River Discharge (m³/s)',
          data: chartSourceList.map((d) => d.discharge ?? 0),
          backgroundColor: 'rgba(45, 212, 191, 0.78)',
          borderColor: '#5eead4',
          borderWidth: 1,
          borderRadius: 6,
        },
        {
          label: 'Warning Level (m³/s)',
          data: chartSourceList.map((d) => d.warningLevel ?? 0),
          backgroundColor: 'rgba(251, 191, 36, 0.38)',
          borderColor: '#fbbf24',
          borderWidth: 1,
          borderRadius: 6,
        },
      ],
    };
  }, [chartSourceList, chartMetric]);

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      onClick: (_event: unknown, elements: Array<{ index: number }>) => {
        if (elements.length > 0 && onSelectDistrict) {
          const idx = elements[0].index;
          const target = chartSourceList[idx];
          if (target) onSelectDistrict(target.district.name);
        }
      },
      plugins: {
        legend: {
          labels: { color: '#cbd5e1', font: { size: 11, family: 'Plus Jakarta Sans' } },
        },
        tooltip: {
          backgroundColor: 'rgba(5, 10, 18, 0.94)',
          titleColor: '#f8fafc',
          bodyColor: '#cbd5e1',
          borderColor: 'rgba(45, 212, 191, 0.35)',
          borderWidth: 1,
        },
      },
      scales: {
        x: {
          ticks: { color: '#94a3b8', font: { size: 10 } },
          grid: { color: 'rgba(148, 163, 184, 0.08)' },
        },
        y: {
          ticks: { color: '#94a3b8', font: { size: 10 } },
          grid: { color: 'rgba(148, 163, 184, 0.08)' },
        },
      },
    }),
    [chartSourceList, onSelectDistrict]
  );

  const filteredDistrictRows = useMemo(() => {
    const q = districtSearch.trim().toLowerCase();
    return [...districtObservations]
      .sort((a, b) => Number(b.isCoastal) - Number(a.isCoastal))
      .filter(
        (r) =>
          !q ||
          r.district.name.toLowerCase().includes(q) ||
          r.district.division.toLowerCase().includes(q) ||
          r.district.basin.toLowerCase().includes(q)
      );
  }, [districtObservations, districtSearch]);

  const delayedOrOfflineCount = useMemo(() => {
    const rainOff = rainfallStations.filter((s) => s.status !== 'ACTIVE').length;
    const rivOff = riverStations.filter((r) => r.discharge_m3s === null).length;
    return rainOff + rivOff;
  }, [rainfallStations, riverStations]);

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {/* DEMO ONLY Warning Notification Banner (Active only when Demo Simulation crosses threshold) */}
      {demoSimulation?.active && demoSimulation.thresholdCrossed && (
        <div className="rounded-2xl border border-amber-400/50 bg-amber-950/30 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-amber-500/25 border border-amber-400/50 text-amber-200 text-[10px] font-mono font-bold">
                  DEMO ONLY · SIMULATED WARNING
                </span>
                <span className="text-sm font-bold text-white">{demoSimulation.headline}</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                <strong>Affected District:</strong> {demoSimulation.district} ·{' '}
                <strong>Reason:</strong> {demoSimulation.reason}
              </p>
              <p className="text-[11px] font-mono text-amber-200/80">
                Real environmental datasets and official alerts remain completely unaffected.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onNavigateTab && (
              <button
                onClick={() => onNavigateTab('demo')}
                className="px-3.5 py-2 rounded-xl bg-[#071526] hover:bg-[#0e233d] border border-amber-400/40 text-xs font-semibold text-amber-200 cursor-pointer whitespace-nowrap"
              >
                Inspect Demo Outputs
              </button>
            )}
            {onResetDemo && (
              <button
                onClick={onResetDemo}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-950/50 hover:bg-red-900/60 border border-red-400/40 text-xs font-semibold text-red-200 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Overall Monitoring Status Header */}
      <div className="glass-panel rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-mono font-semibold tracking-[0.18em] text-[#5eead4]">
              MONITORING DASHBOARD
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-xs font-medium text-slate-300">
              Scope: <strong className="text-white">{selectedDistrict}</strong>
            </span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
            Karnataka Environmental &amp; Disaster Intelligence
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 pt-0.5">
            <span className="flex items-center gap-1.5">
              Overall Status:
              <strong
                className={`font-mono ${
                  activeRisk.risk_level === 'HIGH'
                    ? 'text-red-400'
                    : activeRisk.risk_level === 'MODERATE'
                    ? 'text-amber-300'
                    : 'text-[#5eead4]'
                }`}
              >
                {activeRisk.risk_level}
              </strong>
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono text-[11px] text-slate-400">
              Station Baseline: {dataFreshnessTimestamp}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onNavigateTab && (
            <button
              onClick={() => onNavigateTab('demo')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-xs font-semibold text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Presentation Demo Mode</span>
            </button>
          )}
          {onNavigateTab && (
            <button
              onClick={() => onNavigateTab('map')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0a1b2e] hover:bg-[#112a47] border border-cyan-500/30 text-xs font-semibold text-[#5eead4] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>3D Karnataka Map</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Primary Weather & Environmental Observations (5 Core Meteorological Parameters) */}
      <div className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <span>
                Meteorological Surface Conditions — {weatherDistrict.headquarters} ({weatherDistrict.name})
              </span>
              <StatusPill status={weatherStatus} />
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
              Source: {liveWeather?.provider || 'Open-Meteo Atmospheric Model'} · Updated:{' '}
              {liveWeather?.observed_at || 'Unavailable'}
            </div>
          </div>
          {onNavigateTab && (
            <button
              onClick={() => onNavigateTab('environment')}
              className="text-xs font-semibold text-[#5eead4] hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <span>Environment Details</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {/* 1. Current Air Temperature */}
          <div className="bg-[#06101e] border border-white/[0.06] rounded-xl p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5 text-amber-300 font-medium">
                <Thermometer className="w-3.5 h-3.5" />
                Air Temp
              </span>
              <StatusPill status={weatherStatus} />
            </div>
            <div className="font-mono text-xl font-bold text-white tabular-nums pt-0.5">
              {liveWeather?.temperature_c !== null && liveWeather?.temperature_c !== undefined
                ? `${liveWeather.temperature_c.toFixed(1)} °C`
                : 'Unavailable'}
            </div>
            <div className="text-[10px] text-slate-500 truncate">Open-Meteo 2m temp</div>
          </div>

          {/* 2. Relative Humidity */}
          <div className="bg-[#06101e] border border-white/[0.06] rounded-xl p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5 text-sky-300 font-medium">
                <Droplets className="w-3.5 h-3.5" />
                Humidity
              </span>
              <StatusPill status={weatherStatus} />
            </div>
            <div className="font-mono text-xl font-bold text-white tabular-nums pt-0.5">
              {liveWeather?.humidity_pct !== null && liveWeather?.humidity_pct !== undefined
                ? `${liveWeather.humidity_pct}%`
                : 'Unavailable'}
            </div>
            <div className="text-[10px] text-slate-500 truncate">Relative surface RH</div>
          </div>

          {/* 3. Rainfall */}
          <div className="bg-[#06101e] border border-white/[0.06] rounded-xl p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5 text-[#5eead4] font-medium">
                <CloudRain className="w-3.5 h-3.5" />
                Rainfall
              </span>
              <StatusPill status={rainCsvStatus} />
            </div>
            <div className="font-mono text-xl font-bold text-white tabular-nums pt-0.5">
              {peakRainStation?.rainfall_24h_mm !== null && peakRainStation?.rainfall_24h_mm !== undefined
                ? `${peakRainStation.rainfall_24h_mm.toFixed(1)} mm`
                : liveWeather?.precipitation_mm !== null && liveWeather?.precipitation_mm !== undefined
                ? `${liveWeather.precipitation_mm.toFixed(1)} mm`
                : 'Unavailable'}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {peakRainStation
                ? `24h peak · ${peakRainStation.station} (${peakRainStation.district})`
                : 'Live precipitation'}
            </div>
          </div>

          {/* 4. Wind Speed */}
          <div className="bg-[#06101e] border border-white/[0.06] rounded-xl p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5 text-cyan-300 font-medium">
                <Wind className="w-3.5 h-3.5" />
                Wind Speed
              </span>
              <StatusPill status={weatherStatus} />
            </div>
            <div className="font-mono text-xl font-bold text-white tabular-nums pt-0.5">
              {liveWeather?.wind_speed_kmh !== null && liveWeather?.wind_speed_kmh !== undefined
                ? `${liveWeather.wind_speed_kmh.toFixed(1)} km/h`
                : 'Unavailable'}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {liveWeather?.wind_direction_deg !== undefined
                ? `Dir: ${formatCompassDirection(liveWeather.wind_direction_deg)}`
                : '10m surface wind'}
            </div>
          </div>

          {/* 5. Atmospheric Pressure */}
          <div className="bg-[#06101e] border border-white/[0.06] rounded-xl p-3.5 space-y-1 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5 text-indigo-300 font-medium">
                <Gauge className="w-3.5 h-3.5" />
                Pressure
              </span>
              <StatusPill status={weatherStatus} />
            </div>
            <div className="font-mono text-xl font-bold text-white tabular-nums pt-0.5">
              {liveWeather?.pressure_hpa !== null && liveWeather?.pressure_hpa !== undefined
                ? `${liveWeather.pressure_hpa.toFixed(0)} hPa`
                : 'Unavailable'}
            </div>
            <div className="text-[10px] text-slate-500 truncate">Surface barometric</div>
          </div>
        </div>
      </div>

      {/* River Hydrological Gauge + Latest Verified Earthquake (2 Clean Cards) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 6. River Water Level & Discharge */}
        <div
          onClick={() => onNavigateTab && onNavigateTab('flood')}
          className="glass-panel glass-panel-hover rounded-2xl p-5 cursor-pointer flex flex-col justify-between space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
              <Waves className="w-4 h-4" />
              <span>River Water Level &amp; Discharge</span>
            </div>
            <StatusPill status={riverStatus} />
          </div>

          {peakRiverStation ? (
            <div className="grid grid-cols-2 gap-4 pt-1">
              <div>
                <div className="text-[11px] text-slate-400">Water Level (Stage)</div>
                <div className="font-mono text-2xl font-bold text-white tabular-nums mt-0.5">
                  {peakRiverStation.water_level_m !== undefined && peakRiverStation.water_level_m !== null
                    ? `${peakRiverStation.water_level_m.toFixed(2)} m`
                    : 'Unavailable'}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                  {peakRiverStation.river} · {peakRiverStation.station}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Discharge Flow</div>
                <div className="font-mono text-2xl font-bold text-[#5eead4] tabular-nums mt-0.5">
                  {peakRiverStation.discharge_m3s !== null
                    ? `${peakRiverStation.discharge_m3s.toLocaleString()} m³/s`
                    : 'Unavailable'}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Warning: {peakRiverStation.warning_level_m3s.toLocaleString()} m³/s
                </div>
              </div>
            </div>
          ) : (
            <div className="text-sm text-slate-400 py-2">
              No active river gauge in selected scope (<StatusPill status="UNAVAILABLE" />).
            </div>
          )}

          <div className="pt-2.5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span className="font-mono">
              Source: CWC / KSNDMC (data/rivers.csv) · Updated: {peakRiverStation?.datetime || dataFreshnessTimestamp}
            </span>
            <span className="text-[#5eead4] font-semibold flex items-center">
              Flood View <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
            </span>
          </div>
        </div>

        {/* 7. Latest Verified Earthquake Event */}
        <div
          onClick={() => onNavigateTab && onNavigateTab('earthquake')}
          className="glass-panel glass-panel-hover rounded-2xl p-5 cursor-pointer flex flex-col justify-between space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Activity className="w-4 h-4" />
              <span>Latest Verified Earthquake Event</span>
            </div>
            <StatusPill status={eqFeedStatus} />
          </div>

          {latestEq ? (
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div>
                <div className="text-[11px] text-slate-400">Magnitude</div>
                <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums mt-0.5">
                  M {latestEq.magnitude.toFixed(1)}
                </div>
                <div className="text-[10px] font-mono text-slate-400">{latestEq.magType}</div>
              </div>
              <div className="col-span-2">
                <div className="text-[11px] text-slate-400">Location &amp; Depth</div>
                <div className="text-sm font-semibold text-white mt-0.5 line-clamp-1">
                  {latestEq.nearestTown}
                </div>
                <div className="text-[11px] font-mono text-slate-300 mt-0.5">
                  Depth: {latestEq.depthKm} km · {latestEq.timeIst}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-sm text-slate-400 py-2">
              No verified seismic events currently cached.
            </div>
          )}

          <div className="pt-2.5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span className="font-mono">
              Source: {latestEq?.source || 'USGS / NCS'} · Synced: {earthquakeLastFetch || 'On load'}
            </span>
            <span className="text-amber-300 font-semibold flex items-center">
              Seismic Monitor <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Chart Card */}
      <div className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white">
                Interactive District Hydrological Comparison
              </h2>
              <StatusPill status="HISTORICAL" />
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Click any bar to scope dashboard metrics to that district. Coastal belts highlighted in turquoise.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#06101e] border border-cyan-500/20 self-start">
            <button
              onClick={() => setChartMetric('rainfall')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                chartMetric === 'rainfall'
                  ? 'bg-[#2dd4bf] text-[#041016] font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              24h Rainfall (mm)
            </button>
            <button
              onClick={() => setChartMetric('river')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                chartMetric === 'river'
                  ? 'bg-[#2dd4bf] text-[#041016] font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              River Discharge (m³/s)
            </button>
          </div>
        </div>

        <div className="h-[250px] w-full">
          <Bar data={chartData} options={chartOptions} />
        </div>
      </div>

      {/* Expandable Section 1: District-Wise Observations */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <button
          onClick={() => setExpandDistricts((v) => !v)}
          aria-expanded={expandDistricts}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
        >
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <span>District-Wise Observations (31 Districts)</span>
              <StatusPill status="HISTORICAL" />
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Expand to inspect rainfall peaks, river stage levels, discharge rates, and sensor gaps per district.
            </p>
          </div>
          {expandDistricts ? (
            <ChevronUp className="w-4 h-4 text-[#5eead4] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          )}
        </button>

        {expandDistricts && (
          <div className="px-5 pb-5 pt-2 border-t border-white/[0.08] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                value={districtSearch}
                onChange={(e) => setDistrictSearch(e.target.value)}
                placeholder="Filter by district, division, or basin..."
                className="w-full sm:w-72 bg-[#06101e] border border-cyan-500/25 rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5eead4]"
              />
              <span className="text-[11px] font-mono text-slate-400">
                Showing {filteredDistrictRows.length} of 31 districts · Baseline: {dataFreshnessTimestamp}
              </span>
            </div>

            <div className="overflow-x-auto max-h-[360px] rounded-xl border border-white/[0.06]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#06101e] text-slate-400 font-mono text-[11px] sticky top-0">
                  <tr>
                    <th className="py-2.5 px-3">District</th>
                    <th className="py-2.5 px-3">Basin</th>
                    <th className="py-2.5 px-3">24h Peak Rain</th>
                    <th className="py-2.5 px-3">River Water Level</th>
                    <th className="py-2.5 px-3">Discharge</th>
                    <th className="py-2.5 px-3">Data Tag</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {filteredDistrictRows.map((row) => (
                    <tr
                      key={row.district.id}
                      onClick={() => onSelectDistrict && onSelectDistrict(row.district.name)}
                      className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3 font-medium text-white">
                        {row.district.name}
                        {row.isCoastal && (
                          <span className="ml-1.5 text-[10px] font-mono text-[#5eead4]">Coastal</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-400">{row.district.basin}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-200">
                        {row.rain24h !== null ? `${row.rain24h.toFixed(1)} mm` : 'Unavailable'}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-sky-300">
                        {row.waterLevel !== null ? `${row.waterLevel.toFixed(2)} m` : 'Unavailable'}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-200">
                        {row.discharge !== null ? `${row.discharge.toLocaleString()} m³/s` : 'Unavailable'}
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusPill status={row.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Expandable Section 2: Telemetry Sources, Thresholds & Data Honesty Guide */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <button
          onClick={() => setExpandDetails((v) => !v)}
          aria-expanded={expandDetails}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
        >
          <div>
            <div className="text-sm font-bold text-white">
              Detailed Telemetry Sources, Freshness Labels &amp; Alert Thresholds
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Expand to view source attribution, station inventory ({totalRainStations} rain · {totalRiverStations} river), and verification rules.
            </p>
          </div>
          {expandDetails ? (
            <ChevronUp className="w-4 h-4 text-[#5eead4] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          )}
        </button>

        {expandDetails && (
          <div className="px-5 pb-5 pt-3 border-t border-white/[0.08] grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-300">
            <div className="space-y-2 bg-[#06101e] rounded-xl p-4 border border-white/[0.06]">
              <div className="font-bold text-white">Freshness Label Definitions</div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <StatusPill status="LIVE" />
                  <span>Real-time API telemetry fetched directly from Open-Meteo or USGS FDSNWS.</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill status="HISTORICAL" />
                  <span>Verified CSV baseline datasets (`data/rainfall.csv`, `data/rivers.csv`, NCS archives).</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill status="DELAYED" />
                  <span>Feed sync pending or upstream cache slightly behind real-time window.</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill status="UNAVAILABLE" />
                  <span>{delayedOrOfflineCount} offline/unconnected sensors explicitly left blank (never fabricated).</span>
                </div>
              </div>
            </div>

            <div className="space-y-2 bg-[#06101e] rounded-xl p-4 border border-white/[0.06]">
              <div className="font-bold text-white">Active Screening Action &amp; Links</div>
              <p className="text-slate-300 leading-relaxed">{activeRisk.recommended_action}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {onNavigateTab && (
                  <>
                    <button
                      onClick={() => onNavigateTab('flood')}
                      className="px-3 py-1.5 rounded-lg bg-[#0a1b2e] hover:bg-[#132f4f] border border-cyan-500/25 text-[#5eead4] font-semibold cursor-pointer"
                    >
                      Flood &amp; Smart Alert Workflow
                    </button>
                    <button
                      onClick={() => onNavigateTab('datasources')}
                      className="px-3 py-1.5 rounded-lg bg-[#0a1b2e] hover:bg-[#132f4f] border border-cyan-500/25 text-slate-200 font-semibold cursor-pointer"
                    >
                      Full Data Audit
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
