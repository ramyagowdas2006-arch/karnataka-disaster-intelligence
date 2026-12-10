import React, { useEffect, useState } from 'react';
import { PhoneCall, ShieldCheck, Waves, Activity, HelpCircle, MessageSquarePlus, MapPin } from 'lucide-react';
import { KARNATAKA_DISTRICTS } from '../data/karnatakaDistricts';
import { fetchLiveDistrictWeather, BackendWeatherObs } from '../services/backendApi';

interface CommunityReport {
  id: string;
  district: string;
  category: 'Waterlogging' | 'Heavy Rain' | 'River Swell' | 'Felt Tremor';
  note: string;
  submittedAt: string;
}

const COMMUNITY_STORAGE_KEY = 'kdi_community_observations_v1';

export const CommunityPublicInfo: React.FC = () => {
  const [selectedDist, setSelectedDist] = useState('Udupi');
  const [weather, setWeather] = useState<BackendWeatherObs | null>(null);
  const [category, setCategory] = useState<CommunityReport['category']>('Heavy Rain');
  const [note, setNote] = useState('');
  const [reports, setReports] = useState<CommunityReport[]>(() => {
    try {
      const saved = localStorage.getItem(COMMUNITY_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CommunityReport[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const d = KARNATAKA_DISTRICTS.find((x) => x.name === selectedDist) || KARNATAKA_DISTRICTS[0];
    fetchLiveDistrictWeather(d.name, d.lat, d.lng).then(setWeather);
  }, [selectedDist]);

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    const entry: CommunityReport = {
      id: `OBS-${Date.now().toString().slice(-5)}`,
      district: selectedDist,
      category,
      note: note.trim(),
      submittedAt: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
    };
    const next = [entry, ...reports].slice(0, 12);
    setReports(next);
    setNote('');
    try {
      localStorage.setItem(COMMUNITY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage limits
    }
  };

  const emergencyHelplines = [
    { number: '112', agency: 'National Emergency Response System (ERSS)', note: 'All India 24×7 Police, Fire & Rescue' },
    { number: '1070', agency: 'Karnataka State Disaster Management Helpline (KSDMA)', note: 'State Emergency Operations Centre' },
    { number: '1077', agency: 'District Emergency Operations Centre (DEOC)', note: 'Toll-free District Collector Control Room' },
    { number: '108', agency: 'Medical Emergency / Ambulance Service', note: '24×7 Health & Trauma Response' },
    { number: '101', agency: 'Fire & Emergency Services', note: 'Fire & Flood Rescue Unit' },
  ];

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Verified Emergency Contact Information */}
      <section className="glass-panel rounded-2xl p-6 space-y-4 border border-red-500/20">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium tracking-[0.18em] text-red-300">
              VERIFIED EMERGENCY CONTACTS (INDIA / KARNATAKA)
            </div>
            <h1 className="font-display text-2xl font-bold text-white mt-1">
              Community Safety, Emergency Helplines &amp; Public Support
            </h1>
          </div>
          <span className="text-[11px] text-slate-400">Official Government Helpline Numbers Only</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {emergencyHelplines.map((h) => (
            <div key={h.number} className="p-4 rounded-xl bg-[#07111c] border border-red-500/20 space-y-1.5">
              <div className="flex items-center gap-2 text-red-300 font-mono text-xl font-bold tabular-nums">
                <PhoneCall className="w-4 h-4 shrink-0" />
                <span>{h.number}</span>
              </div>
              <div className="text-xs font-semibold text-white leading-snug">{h.agency}</div>
              <div className="text-[11px] text-slate-400">{h.note}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Flood & Earthquake Public Safety Guidelines */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-sky-300">
            <Waves className="w-4 h-4" />
            <span>Flood Safety Guidelines</span>
          </div>
          <ul className="text-xs text-slate-300 space-y-2 leading-relaxed list-disc pl-4">
            <li>Never walk, swim, or drive through flooded streets or submerged bridges.</li>
            <li>Keep emergency torches, drinking water, essential medicines, and documents waterproofed.</li>
            <li>Turn off main electrical switches and gas valves if floodwater approaches your floor level.</li>
            <li>Follow evacuation orders issued by your District Disaster Management Authority (DDMA / 1077).</li>
          </ul>
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
            <Activity className="w-4 h-4" />
            <span>Earthquake Safety Guidelines</span>
          </div>
          <ul className="text-xs text-slate-300 space-y-2 leading-relaxed list-disc pl-4">
            <li>Remember <strong>Drop, Cover, and Hold On</strong> beneath sturdy furniture away from glass or shelves.</li>
            <li>Never use elevators during or immediately after seismic shaking.</li>
            <li>Move calmly to an open ground clear of buildings, overhead cables, and trees once shaking stops.</li>
            <li>Rely only on official NCS / KSNDMC advisories—no system can predict exact earthquake timing.</li>
          </ul>
        </div>
      </section>

      {/* District Weather Info + Community Observation Reporting */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <MapPin className="w-4 h-4 text-[#5eead4]" />
              <span>District Weather Check</span>
            </div>
            <select
              value={selectedDist}
              onChange={(e) => setSelectedDist(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-[#06101c] border border-white/15 text-xs text-white focus:outline-none"
            >
              {KARNATAKA_DISTRICTS.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#06101c] border border-white/10">
              <div className="text-slate-400">Temperature</div>
              <div className="text-lg font-mono font-bold text-white tabular-nums mt-0.5">
                {weather?.temperature_c !== null && weather?.temperature_c !== undefined
                  ? `${weather.temperature_c.toFixed(1)} °C`
                  : 'Unavailable'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#06101c] border border-white/10">
              <div className="text-slate-400">Humidity</div>
              <div className="text-lg font-mono font-bold text-white tabular-nums mt-0.5">
                {weather?.humidity_pct !== null && weather?.humidity_pct !== undefined
                  ? `${weather.humidity_pct}%`
                  : 'Unavailable'}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-400">
            {weather ? `Source: ${weather.provider} · ${weather.observed_at}` : 'Weather feed currently unavailable'}
          </div>

          <div className="pt-3 border-t border-white/10 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#6ee7b7]">
              <HelpCircle className="w-4 h-4" />
              <span>Project Support &amp; Platform Help</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              For academic inquiries, sensor onboarding, or platform feedback (separate from emergency rescue services), contact the Karnataka Disaster Intelligence Capstone Support Desk via <code>support@karnataka-disaster.gov.in</code>.
            </p>
          </div>
        </div>

        {/* Community Observation Reporting */}
        <div className="lg:col-span-7 glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <MessageSquarePlus className="w-4 h-4 text-[#5eead4]" />
              <span>Community Field Observation Reporting</span>
            </div>
            <span className="text-[11px] font-mono text-amber-300">Unverified Local Log</span>
          </div>

          <form onSubmit={handleSubmitReport} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={selectedDist}
                onChange={(e) => setSelectedDist(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#06101c] border border-white/15 text-xs text-white"
              >
                {KARNATAKA_DISTRICTS.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CommunityReport['category'])}
                className="px-3 py-2 rounded-lg bg-[#06101c] border border-white/15 text-xs text-white"
              >
                <option value="Heavy Rain">Heavy Rain</option>
                <option value="Waterlogging">Local Waterlogging</option>
                <option value="River Swell">River Level Swell</option>
                <option value="Felt Tremor">Felt Ground Tremor</option>
              </select>
            </div>

            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Describe local environmental observation (e.g., street drainage depth, rain intensity)..."
              className="w-full px-3 py-2 rounded-lg bg-[#06101c] border border-white/15 text-xs text-white focus:outline-none focus:border-[#5eead4]"
            />

            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#5eead4] text-[#031214] font-semibold text-xs cursor-pointer"
            >
              Log Observation Locally
            </button>
          </form>

          {reports.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/10 max-h-[180px] overflow-y-auto">
              {reports.map((r) => (
                <div key={r.id} className="p-2.5 rounded-lg bg-[#06101c] border border-white/10 text-xs">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span className="text-white font-semibold">
                      {r.district} · {r.category}
                    </span>
                    <span>{r.submittedAt}</span>
                  </div>
                  <p className="text-slate-300 mt-1">{r.note}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-[#5eead4] shrink-0" />
            <span>Community submissions are stored locally for awareness and never trigger official emergency alerts automatically.</span>
          </div>
        </div>
      </section>
    </div>
  );
};
