import React, { useState } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX, Languages, ShieldAlert } from 'lucide-react';
import { RainfallStation, RiverStation, EarthquakeEvent } from '../types';
import { KARNATAKA_DISTRICTS } from '../data/karnatakaDistricts';
import { fetchLiveDistrictWeather } from '../services/backendApi';

interface KaveriAssistantProps {
  rainfallStations: RainfallStation[];
  riverStations: RiverStation[];
  earthquakes: EarthquakeEvent[];
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'kaveri';
  text: string;
  meta?: string;
}

export const KaveriAssistant: React.FC<KaveriAssistantProps> = ({
  rainfallStations,
  riverStations,
  earthquakes,
}) => {
  const [language, setLanguage] = useState<'en' | 'kn'>('en');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [listening, setListening] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'kaveri',
      text:
        'Namaskara! I am KAVERI (Karnataka Environmental & Risk Intelligence Assistant). Ask me about district temperatures, Udupi rainfall, river discharge conditions, verified earthquake reports, or flood & earthquake safety steps in English or Kannada.',
      meta: 'Grounded strictly in live Open-Meteo, USGS seismic & baseline KSDMA/CWC records',
    },
  ]);

  const samplePrompts = [
    { en: "What is today's temperature in Davangere?", kn: 'ದಾವಣಗೆರೆಯಲ್ಲಿ ಇಂದಿನ ತಾಪಮಾನ ಎಷ್ಟು?' },
    { en: 'What is the rainfall in Udupi?', kn: 'ಉಡುಪಿಯಲ್ಲಿ ಮಳೆಯ ಪ್ರಮಾಣ ಎಷ್ಟು?' },
    { en: 'What is the current river condition?', kn: 'ಪ್ರಸ್ತುತ ನದಿ ನೀರಿನ ಮಟ್ಟ ಹೇಗಿದೆ?' },
    { en: 'Are there any verified earthquake reports?', kn: 'ಯಾವುದೇ ದೃಢೀಕೃತ ಭೂಕಂಪ ವರದಿಗಳಿವೆಯೇ?' },
    { en: 'How can I stay safe during floods?', kn: 'ಪ್ರವಾಹದ ಸಮಯದಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿರುವುದು ಹೇಗೆ?' },
    { en: 'What should I do during an earthquake?', kn: 'ಭೂಕಂಪದ ಸಮಯದಲ್ಲಿ ಏನು ಮಾಡಬೇಕು?' },
  ];

  const speakResponse = (text: string, langCode: 'en' | 'kn') => {
    if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = langCode === 'kn' ? 'kn-IN' : 'en-IN';
      utter.rate = 0.98;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis restrictions
    }
  };

  const generateGroundedAnswer = async (queryText: string): Promise<{ text: string; meta: string }> => {
    const q = queryText.toLowerCase();
    const isKn = language === 'kn' || /[\u0C80-\u0CFF]/.test(queryText);

    // 1. District temperature lookup via genuine Open-Meteo API
    const matchedDistrict = KARNATAKA_DISTRICTS.find(
      (d) => q.includes(d.name.toLowerCase()) || q.includes(d.headquarters.toLowerCase())
    );
    if (
      matchedDistrict &&
      (q.includes('temp') || q.includes('weather') || q.includes('ತಾಪಮಾನ') || q.includes('ಹವಾಮಾನ'))
    ) {
      const live = await fetchLiveDistrictWeather(
        matchedDistrict.name,
        matchedDistrict.lat,
        matchedDistrict.lng
      );
      if (live && live.temperature_c !== null) {
        return {
          text: isKn
            ? `${matchedDistrict.name} ಜಿಲ್ಲೆಯ ಪ್ರಸ್ತುತ ತಾಪಮಾನ ${live.temperature_c.toFixed(
                1
              )}°C, ತೇವಾಂಶ ${live.humidity_pct ?? 'N/A'}% ಮತ್ತು ಗಾಳಿಯ ವೇಗ ${
                live.wind_speed_kmh ?? 'N/A'
              } km/h ಆಗಿದೆ.`
            : `In ${matchedDistrict.name}, the current air temperature is ${live.temperature_c.toFixed(
                1
              )}°C with ${live.humidity_pct ?? 'N/A'}% relative humidity and wind speed ${
                live.wind_speed_kmh ?? 'N/A'
              } km/h.`,
          meta: `Source: ${live.provider} · Observed: ${live.observed_at}`,
        };
      }
      return {
        text: `Live temperature telemetry for ${matchedDistrict.name} is currently unavailable (Open-Meteo request did not succeed).`,
        meta: 'Status: UNAVAILABLE',
      };
    }

    // 2. Rainfall query (e.g. Udupi or any matched district)
    if (q.includes('rain') || q.includes('ಮಳೆ')) {
      const target = matchedDistrict?.name || 'Udupi';
      const stns = rainfallStations.filter((s) =>
        s.district.toLowerCase().includes(target.toLowerCase())
      );
      if (stns.length > 0) {
        const peak = [...stns].sort((a, b) => (b.rainfall_24h_mm ?? 0) - (a.rainfall_24h_mm ?? 0))[0];
        return {
          text: isKn
            ? `${target} ಜಿಲ್ಲೆಯ ${peak.station} ಕೇಂದ್ರದಲ್ಲಿ ದಾಖಲಾದ 24 ಗಂಟೆಗಳ ಮಳೆ ${
                peak.rainfall_24h_mm ?? 'ಲಭ್ಯವಿಲ್ಲ'
              } mm (ಹಿಂದಿನ CSV ದತ್ತಾಂಶ).`
            : `In ${target} (${peak.station} station), the recorded 24-hour rainfall in our calibrated dataset is ${
                peak.rainfall_24h_mm ?? 'Unavailable'
              } mm (6h: ${peak.rainfall_6h_mm ?? 'N/A'} mm, 1h: ${peak.rainfall_1h_mm ?? 'N/A'} mm).`,
          meta: `Source: KSNDMC Baseline CSV · Snapshot: ${peak.datetime} (HISTORICAL)`,
        };
      }
    }

    // 3. River condition query
    if (q.includes('river') || q.includes('discharge') || q.includes('ನದಿ') || q.includes('ನೀರಿನ')) {
      const warning = riverStations.filter(
        (r) => r.discharge_m3s !== null && r.discharge_m3s >= r.warning_level_m3s
      );
      const top = [...riverStations]
        .filter((r) => r.discharge_m3s !== null)
        .sort((a, b) => (b.discharge_m3s ?? 0) - (a.discharge_m3s ?? 0))[0];
      return {
        text: isKn
          ? `ಒಟ್ಟು ${riverStations.length} ನದಿ ಮಾಪನ ಕೇಂದ್ರಗಳಲ್ಲಿ ${warning.length} ಕೇಂದ್ರಗಳು ಎಚ್ಚರಿಕೆ ಮಟ್ಟಕ್ಕಿಂತ ಹೆಚ್ಚಿವೆ. ಗರಿಷ್ಠ ಹರಿವು ${top?.river} (${top?.station}): ${top?.discharge_m3s} m³/s.`
          : `Out of ${riverStations.length} monitored CWC baseline river gauges, ${warning.length} are above warning stage. Peak recorded discharge is ${top?.river} at ${top?.station} (${top?.discharge_m3s} m³/s; warning threshold ${top?.warning_level_m3s} m³/s).`,
        meta: `Source: CWC Hydrological Baseline CSV · Snapshot: ${top?.datetime || '29 Oct 2026'} (HISTORICAL)`,
      };
    }

    // 4. Earthquake reports
    if (q.includes('earthquake') || q.includes('seismic') || q.includes('ಭೂಕಂಪ')) {
      if (q.includes('do') || q.includes('safe') || q.includes('ಏನು ಮಾಡಬೇಕು')) {
        return {
          text: isKn
            ? 'ಭೂಕಂಪದ ಸಮಯದಲ್ಲಿ: ಕೆಳಗೆ ಬಾಗಿ (Drop), ಗಟ್ಟಿಯಾದ ಮೇಜಿನ ಕೆಳಗೆ ಆಶ್ರಯ ಪಡೆಯಿರಿ (Cover) ಮತ್ತು ಕಂಪನ ನಿಲ್ಲುವವರೆಗೆ ಹಿಡಿದುಕೊಳ್ಳಿ (Hold On). ಕಿಟಕಿಗಳು ಮತ್ತು ಲಿಫ್ಟ್‌ಗಳಿಂದ ದೂರವಿರಿ.'
            : 'During an earthquake: DROP to your hands and knees, COVER your head and neck beneath a sturdy table away from windows, and HOLD ON until shaking stops. Do not use elevators. Move to an open area only after shaking subsides.',
          meta: 'NDMA / KSDMA Verified Earthquake Safety Protocol (Non-prediction system)',
        };
      }
      const nearby = earthquakes.filter((e) => e.distanceKm <= 300);
      const top = nearby[0] || earthquakes[0];
      return {
        text: top
          ? isKn
            ? `ಕರ್ನಾಟಕದ 300 km ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ${nearby.length} ದೃಢೀಕೃತ ಭೂಕಂಪ ವರದಿಗಳಿವೆ. ಇತ್ತೀಚಿನ ಪ್ರಮುಖ ಘಟನೆ: M${top.magnitude.toFixed(
                1
              )}, ಆಳ ${top.depthKm} km, ${top.place}.`
            : `There are ${nearby.length} verified seismic events within 300 km of Karnataka in the active catalog. Most recent notable event: M ${top.magnitude.toFixed(
                1
              )} at ${top.depthKm} km depth near ${top.place} (${top.timeIst}). Note: Earthquake prediction is scientifically impossible; only verified detections are reported.`
          : 'No verified earthquake events are currently loaded in the regional catalog.',
        meta: 'Source: USGS FDSNWS Live Feed & NCS Archive',
      };
    }

    // 5. Flood safety guidelines
    if (q.includes('flood') || q.includes('safe') || q.includes('ಪ್ರವಾಹ')) {
      return {
        text: isKn
          ? 'ಪ್ರವಾಹ ಸುರಕ್ಷತೆ: ವೇಗವಾಗಿ ಹರಿಯುವ ನೀರಿನಲ್ಲಿ ನಡೆಯಬೇಡಿ ಅಥವಾ ವಾಹನ ಚಲಾಯಿಸಬೇಡಿ. ವಿದ್ಯುತ್ ಸಂಪರ್ಕ ಕಡಿತಗೊಳಿಸಿ, ತುರ್ತು ಸಾಮಗ್ರಿ ಸಿದ್ಧವಿಡಿ ಮತ್ತು KSDMA/DDMA ಅಧಿಕೃತ ಸೂಚನೆಗಳನ್ನು ಪಾಲಿಸಿ (ತುರ್ತು ಸಹಾಯವಾಣಿ: 112 / 1070).'
          : 'Flood Safety Guidelines: Never walk or drive through moving floodwater (just 15 cm can sweep an adult off balance). Switch off mains electricity if water enters buildings, keep drinking water and charged phones ready, move to higher ground on official advisory, and dial 112 or 1070 for KSDMA emergency support.',
        meta: 'KSDMA / NDMA Verified Public Safety Advisory',
      };
    }

    return {
      text: isKn
        ? 'ದಯವಿಟ್ಟು ಜಿಲ್ಲೆಯ ತಾಪಮಾನ (ಉದಾ. ದಾವಣಗೆರೆ), ಉಡುಪಿ ಮಳೆ, ನದಿ ಪರಿಸ್ಥಿತಿ, ಭೂಕಂಪ ವರದಿ ಅಥವಾ ಪ್ರವಾಹ ಸುರಕ್ಷತೆಯ ಬಗ್ಗೆ ಕೇಳಿ.'
        : 'I can answer questions grounded in verified Karnataka data—try asking about today’s temperature in Davangere, rainfall in Udupi, current river conditions, verified earthquake reports, or flood/earthquake safety.',
      meta: 'KAVERI · English & Kannada Environmental Intelligence',
    };
  };

  const handleSubmitQuery = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');

    const reply = await generateGroundedAnswer(trimmed);
    const kaveriMsg: ChatMessage = {
      id: `k-${Date.now()}`,
      sender: 'kaveri',
      text: reply.text,
      meta: reply.meta,
    };
    setMessages((prev) => [...prev, kaveriMsg]);
    speakResponse(reply.text, language);
  };

  const handleVoiceCapture = () => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          sender: 'kaveri',
          text: 'Browser microphone speech recognition is unavailable in this environment—please type or click any question below.',
          meta: 'Web Speech API fallback',
        },
      ]);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = language === 'kn' ? 'kn-IN' : 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      setListening(true);

      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        setListening(false);
        if (transcript) {
          handleSubmitQuery(transcript);
        }
      };
      recognition.onerror = () => setListening(false);
      recognition.onend = () => setListening(false);
      recognition.start();
    } catch {
      setListening(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <section className="glass-panel rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-medium tracking-[0.18em] text-[#5eead4]">
            AI VOICE &amp; ENVIRONMENTAL ASSISTANT
          </div>
          <h1 className="font-display text-2xl font-bold text-white tracking-tight">
            KAVERI — Karnataka Environmental &amp; Risk Intelligence Assistant
          </h1>
          <p className="text-xs text-slate-300">
            Supports English and Kannada (ಕನ್ನಡ) queries backed strictly by genuine weather, hydrological, seismic, and safety datasets.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#06101c] border border-white/15">
            <Languages className="w-3.5 h-3.5 text-[#5eead4] ml-1.5" />
            <button
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                language === 'en' ? 'bg-[#5eead4] text-[#031214]' : 'text-slate-300'
              }`}
            >
              English
            </button>
            <button
              onClick={() => setLanguage('kn')}
              className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                language === 'kn' ? 'bg-[#5eead4] text-[#031214]' : 'text-slate-300'
              }`}
            >
              ಕನ್ನಡ
            </button>
          </div>

          <button
            onClick={() => setVoiceEnabled((v) => !v)}
            className="p-2 rounded-lg bg-[#06101c] border border-white/15 text-slate-200 hover:text-white cursor-pointer"
            aria-label={voiceEnabled ? 'Mute voice output' : 'Enable voice output'}
            title={voiceEnabled ? 'Voice readout active' : 'Voice readout muted'}
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4 text-[#6ee7b7]" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>
        </div>
      </section>

      {/* Quick Prompts */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {samplePrompts.map((p) => {
          const label = language === 'kn' ? p.kn : p.en;
          return (
            <button
              key={p.en}
              onClick={() => handleSubmitQuery(label)}
              className="glass-panel hover:border-[#5eead4]/50 rounded-xl px-4 py-3 text-left text-xs text-slate-200 hover:text-white transition-colors cursor-pointer"
            >
              {label}
            </button>
          );
        })}
      </section>

      {/* Conversation Console */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`p-4 rounded-xl text-xs leading-relaxed space-y-1.5 ${
                msg.sender === 'user'
                  ? 'bg-cyan-500/15 border border-cyan-400/25 text-white ml-8 sm:ml-20'
                  : 'bg-[#06101c] border border-white/10 text-slate-200 mr-4 sm:mr-14'
              }`}
            >
              <div className="text-[10px] font-mono text-[#5eead4] uppercase">
                {msg.sender === 'user' ? 'Visitor' : 'KAVERI'}
              </div>
              <p>{msg.text}</p>
              {msg.meta && <div className="text-[10px] font-mono text-slate-400">{msg.meta}</div>}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmitQuery(input);
          }}
          className="flex items-center gap-2 pt-2 border-t border-white/10"
        >
          <button
            type="button"
            onClick={handleVoiceCapture}
            className={`p-3 rounded-xl border cursor-pointer transition-colors ${
              listening
                ? 'bg-red-500/25 border-red-400 text-red-200'
                : 'bg-[#06101c] border-white/15 text-[#5eead4] hover:border-[#5eead4]/60'
            }`}
            aria-label="Speak to KAVERI"
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              language === 'kn'
                ? 'ಕನ್ನಡದಲ್ಲಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಪ್ರಶ್ನೆ ಕೇಳಿ...'
                : 'Ask KAVERI about district weather, Udupi rain, rivers, earthquakes, or safety...'
            }
            className="flex-1 px-4 py-2.5 rounded-xl bg-[#06101c] border border-white/15 text-xs text-white focus:outline-none focus:border-[#5eead4]"
          />

          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#6ee7b7] to-[#2dd4bf] text-[#031214] font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        </form>
      </section>

      <div className="text-[11px] text-slate-400 flex items-center gap-2 px-1">
        <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span>
          KAVERI strictly quotes verified platform datasets and does not fabricate live forecasts or earthquake predictions.
        </span>
      </div>
    </div>
  );
};
