import React, { useState } from 'react';
import { History, Calendar, MapPin, Users, Droplets, AlertTriangle, FileText, ChevronRight } from 'lucide-react';
import { HISTORICAL_FLOOD_EVENTS } from '../data/historicalFloods';

export const HistoricalFloodData: React.FC = () => {
  const [selectedEventId, setSelectedEventId] = useState<string>(HISTORICAL_FLOOD_EVENTS[0].id);

  const selectedEvent = HISTORICAL_FLOOD_EVENTS.find((e) => e.id === selectedEventId) || HISTORICAL_FLOOD_EVENTS[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#09172a] border border-[#1b314d] rounded-2xl p-5 shadow-md">
        <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider mb-1">
          <History className="w-4 h-4 text-amber-400" />
          <span>Historical Records (2018–2024)</span>
        </div>
        <h1 className="text-xl font-bold text-white tracking-tight">
          Karnataka Past Flood Events &amp; Impact Archive
        </h1>
        <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
          Curated past flood events across Karnataka river basins. Used to calibrate threshold screening levels and emergency response plans.
        </p>
      </div>

      {/* Main Grid: Event Selector on Left, Event Detail on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Event List */}
        <div className="space-y-3">
          {HISTORICAL_FLOOD_EVENTS.map((event) => {
            const isSelected = event.id === selectedEvent.id;
            return (
              <div
                key={event.id}
                onClick={() => setSelectedEventId(event.id)}
                className={`p-4 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#0f243e] border-blue-500 shadow-md ring-1 ring-blue-500/30'
                    : 'bg-[#09172a] border-[#1a304a] hover:bg-[#0c1f34] text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="flex items-center gap-1 font-mono text-blue-400 font-bold">
                    <Calendar className="w-3.5 h-3.5" />
                    {event.year}
                  </span>
                  <span className="text-[11px]">{event.primaryBasin}</span>
                </div>
                <h3 className="text-sm font-bold text-white mt-1.5 leading-snug">
                  {event.title}
                </h3>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                  {event.impactSummary}
                </p>
                <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400 border-t border-[#172c44] pt-2">
                  <span>Districts: {event.affectedDistricts.length}</span>
                  <span className="flex items-center gap-1 text-blue-400 font-medium">
                    View Dossier <ChevronRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Column: Deep-Dive Event Dossier */}
        <div className="lg:col-span-2 bg-[#09172a] border border-[#1b314d] rounded-xl p-6 shadow-md space-y-6">
          <div>
            <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
              <span className="font-mono text-blue-400 font-bold bg-blue-950/60 px-2.5 py-1 rounded border border-blue-500/30">
                {selectedEvent.dateRange}
              </span>
              <span className="text-slate-400 font-medium">Primary Basin: <strong className="text-slate-200">{selectedEvent.primaryBasin}</strong></span>
            </div>
            <h2 className="text-xl font-bold text-white mt-2 leading-tight">
              {selectedEvent.title}
            </h2>
            <p className="text-xs text-slate-300 mt-2 leading-relaxed">
              {selectedEvent.impactSummary}
            </p>
          </div>

          {/* Key Hydrometeorological Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 pt-4 border-t border-[#172c44]">
            <div className="bg-[#06111f] p-3 rounded-lg border border-[#162a42]">
              <div className="text-[11px] text-slate-400 uppercase font-semibold flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5 text-blue-400" /> Peak Discharge
              </div>
              <div className="text-sm font-bold text-white mt-1 font-mono">
                {selectedEvent.peakDischarge_cusecs}
              </div>
            </div>

            <div className="bg-[#06111f] p-3 rounded-lg border border-[#162a42]">
              <div className="text-[11px] text-slate-400 uppercase font-semibold flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5 text-cyan-400" /> Peak Rainfall Record
              </div>
              <div className="text-sm font-bold text-cyan-300 mt-1 font-mono">
                {selectedEvent.peakRainfall_mm}
              </div>
            </div>

            <div className="bg-[#06111f] p-3 rounded-lg border border-[#162a42]">
              <div className="text-[11px] text-slate-400 uppercase font-semibold flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-400" /> Displaced Population
              </div>
              <div className="text-sm font-bold text-amber-300 mt-1 font-mono">
                {selectedEvent.displacedCount}
              </div>
            </div>
          </div>

          {/* Affected Districts Chips */}
          <div>
            <div className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
              Declared Flood-Hit Districts
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selectedEvent.affectedDistricts.map((d) => (
                <span
                  key={d}
                  className="px-2.5 py-1 bg-[#0f233a] border border-[#1f3a5a] text-slate-200 text-xs rounded-md"
                >
                  {d}
                </span>
              ))}
            </div>
          </div>

          {/* Hydrological Drivers */}
          <div>
            <div className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>Hydrological Drivers &amp; Failure Mechanisms</span>
            </div>
            <div className="space-y-2 text-xs text-slate-300 bg-[#06111f] p-4 rounded-lg border border-[#162a42]">
              {selectedEvent.keyFactors.map((factor, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <span className="text-blue-400 font-bold mt-0.5">&bull;</span>
                  <span>{factor}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
