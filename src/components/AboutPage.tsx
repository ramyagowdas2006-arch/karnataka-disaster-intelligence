import React, { useState } from 'react';
import {
  Info,
  Code2,
  Cpu,
  ShieldCheck,
  Database,
  Server,
  Activity,
  PhoneCall,
} from 'lucide-react';
import { RISK_THRESHOLDS } from '../services/riskEngine';
import { SEISMIC_SCIENTIFIC_CONTEXT } from '../data/earthquakeData';
import { TechnologyPage } from './TechnologyPage';
import { CommunityPublicInfo } from './CommunityPublicInfo';

interface AboutPageProps {
  onNavigateTab?: (tab: string) => void;
}

type AboutSection = 'overview' | 'technology' | 'safety';

export const AboutPage: React.FC<AboutPageProps> = ({ onNavigateTab }) => {
  const [section, setSection] = useState<AboutSection>('overview');

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header Banner & Section Switcher */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#5eead4] tracking-wide">
              <Info className="w-4 h-4" />
              <span>ABOUT &amp; HELP</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-white mt-1 tracking-tight">
              Project Overview, Technology Used &amp; Safety Help
            </h1>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed max-w-3xl">
              Learn what Karnataka Disaster Intelligence does, explore the weather, hydrological, and mapping technology behind it, and find verified emergency helplines and flood/earthquake safety guides.
            </p>
          </div>

          {onNavigateTab && (
            <button
              onClick={() => onNavigateTab('datasources')}
              className="shrink-0 px-4 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-semibold text-cyan-200 cursor-pointer transition-colors whitespace-nowrap"
            >
              Inspect Data Sources Audit
            </button>
          )}
        </div>

        {/* Consolidated Section Switcher */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.08]">
          <button
            onClick={() => setSection('overview')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              section === 'overview'
                ? 'bg-cyan-500 text-slate-950 font-bold'
                : 'bg-[#07131e] text-slate-300 hover:text-white border border-cyan-500/15'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            <span>Project Overview, Team &amp; Contact</span>
          </button>
          <button
            onClick={() => setSection('technology')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              section === 'technology'
                ? 'bg-cyan-500 text-slate-950 font-bold'
                : 'bg-[#07131e] text-slate-300 hover:text-white border border-cyan-500/15'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Technology &amp; How It Works</span>
          </button>
          <button
            onClick={() => setSection('safety')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              section === 'safety'
                ? 'bg-cyan-500 text-slate-950 font-bold'
                : 'bg-[#07131e] text-slate-300 hover:text-white border border-cyan-500/15'
            }`}
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Safety Guidelines, Helplines &amp; Help</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: PROJECT OVERVIEW, OBJECTIVES, TEAM & CONTACT */}
      {section === 'overview' && (
        <div className="space-y-6">
          {/* 4-Layer Architecture Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="glass-panel p-5 rounded-2xl space-y-2.5">
              <div className="flex items-center gap-2 text-sky-400 text-xs font-bold">
                <Database className="w-4 h-4" />
                <span>01. Telemetry &amp; Dataset Normalization</span>
              </div>
              <h3 className="text-sm font-bold text-white">Python CSV &amp; API Processors</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Ingests local rainfall and river discharge CSV datasets (<code>data/rainfall.csv</code>, <code>data/river_discharge.csv</code>) alongside Open-Meteo weather observations and USGS FDSNWS earthquake feeds via Pandas/SQLite processors.
              </p>
            </div>

            <div className="glass-panel p-5 rounded-2xl space-y-2.5">
              <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold">
                <Cpu className="w-4 h-4" />
                <span>02. Temporal Catchment Accumulators</span>
              </div>
              <h3 className="text-sm font-bold text-white">Rolling 1h, 6h &amp; 24h Windows</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Computes sustained hourly rainfall sums and pairs station coordinates with river discharge gauges to track progressive soil saturation and hydrodynamic surges.
              </p>
            </div>

            <div className="glass-panel p-5 rounded-2xl space-y-2.5">
              <div className="flex items-center gap-2 text-amber-400 text-xs font-bold">
                <ShieldCheck className="w-4 h-4" />
                <span>03. Transparent Rule-Based Flood Screening</span>
              </div>
              <h3 className="text-sm font-bold text-white">Weighted Hydrological Risk Model</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Evaluates 1h intensity, 6h accumulation, 24h daily load, and river warning/danger thresholds (Warning: 800 m³/s, Danger: 1,800 m³/s) with clear operating steps.
              </p>
            </div>

            <div className="glass-panel p-5 rounded-2xl space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
                <Server className="w-4 h-4" />
                <span>04. 3D Geospatial Relief &amp; Seismic Isolation</span>
              </div>
              <h3 className="text-sm font-bold text-white">Three.js, Leaflet &amp; Chart.js Suite</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Renders an interactive 3D Karnataka relief map with all 31 district polygons, real station coordinates, Leaflet GIS layers, and an isolated USGS/NCS seismic surveillance stream.
              </p>
            </div>
          </div>

          {/* Scientific Honesty & Isolation Notice */}
          <div className="glass-panel rounded-2xl p-5 space-y-2.5 border-amber-500/20">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <Activity className="w-4 h-4" />
              <span>Scientific Accuracy &amp; Non-Prediction Policy</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {SEISMIC_SCIENTIFIC_CONTEXT.floodSeparationNotice.statement} All unverified, offline, or historical records are explicitly labeled as historical or unavailable.
            </p>
          </div>

          {/* Project Objectives, Safety & Team Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="glass-panel p-5 rounded-2xl space-y-2.5">
              <h3 className="text-sm font-bold text-white">Main Objectives &amp; Public Safety</h3>
              <ul className="text-xs text-slate-300 space-y-1.5 leading-relaxed list-disc pl-4">
                <li>Provide early-warning flood screening across Karnataka basins and coastal belts (Uttara Kannada, Udupi, Dakshina Kannada).</li>
                <li>Track verified seismic reports with full depth, magnitude, and non-prediction clarity.</li>
                <li>Deliver everyday environmental weather conditions honestly with explicit source and timestamp tags.</li>
              </ul>
              <button
                onClick={() => setSection('safety')}
                className="mt-2 text-xs font-semibold text-[#5eead4] hover:underline cursor-pointer"
              >
                Open Flood &amp; Earthquake Safety Guidelines &amp; Helplines &rarr;
              </button>
            </div>

            <div className="glass-panel p-5 rounded-2xl space-y-2.5">
              <h3 className="text-sm font-bold text-white">Project Team &amp; Support Contacts</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Developed as an Engineering Capstone Platform using Python, FastAPI/SQLite, Streamlit reference engines, React, TypeScript, Three.js, Leaflet, and Chart.js.
              </p>
              <div className="text-xs text-slate-300 space-y-1 pt-1">
                <div><span className="text-slate-400">Platform Support Email:</span> <code>support@karnataka-disaster.gov.in</code></div>
                <div><span className="text-slate-400">Official Emergency Rescue (Separate):</span> <strong>112</strong> · KSDMA <strong>1070</strong> · District EOC <strong>1077</strong></div>
              </div>
            </div>
          </div>

          {/* Preservation & Engine Thresholds */}
          <div className="glass-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-slate-300 flex items-center gap-2">
                <Code2 className="w-4 h-4 text-cyan-400" />
                <span>Calibrated Flood Thresholds (<code>src/risk_engine.py</code>)</span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">ACTIVE CONFIGURATION</span>
            </div>

            <pre className="p-4 bg-[#040914] border border-cyan-500/15 rounded-xl text-xs font-mono text-sky-300 overflow-x-auto leading-relaxed">
              {JSON.stringify(RISK_THRESHOLDS, null, 2)}
            </pre>
            <p className="text-[11px] text-slate-400">
              All original Python modules (<code>src/risk_engine.py</code>, <code>src/river_data.py</code>, <code>src/rainfall_data.py</code>, <code>src/india_config.py</code>, and <code>backend/</code>) and CSV datasets (<code>data/*.csv</code>) remain preserved intact.
            </p>
          </div>
        </div>
      )}

      {/* SECTION 2: TECHNOLOGY USED */}
      {section === 'technology' && (
        <TechnologyPage onNavigateTab={onNavigateTab || (() => {})} />
      )}

      {/* SECTION 3: SAFETY, HELPLINES & COMMUNITY HELP */}
      {section === 'safety' && <CommunityPublicInfo />}
    </div>
  );
};
