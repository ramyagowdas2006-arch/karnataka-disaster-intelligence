/**
 * Karnataka Disaster Intelligence – Flood & Earthquake Assessment and Decision Support System
 * Geospatial Control-Room Platform
 */

import React, { useState, useMemo, useEffect } from 'react';
import { Header } from './components/Header';
import { LoginPage } from './components/LoginPage';
import { HomePage } from './components/HomePage';
import { EnvironmentalIntelligence } from './components/EnvironmentalIntelligence';
import { FloatingKaveriWidget } from './components/FloatingKaveriWidget';
import { LiveOverview } from './components/LiveOverview';
import { KarnatakaMapHub } from './components/KarnatakaMapHub';
import { FloodIntelligenceHub } from './components/FloodIntelligenceHub';
import { DataSourcesPage } from './components/DataSourcesPage';
import { SettingsPage } from './components/SettingsPage';
import { EarthquakeMonitoring } from './components/EarthquakeMonitoring';
import { BackendAnalyticsDashboard } from './components/BackendAnalyticsDashboard';
import { AboutPage } from './components/AboutPage';
import { DataImportModal } from './components/DataImportModal';
import { DataAuditModal } from './components/DataAuditModal';
import { DemoModePage } from './components/DemoModePage';
import { SmartAlertSystem } from './components/SmartAlertSystem';

import { INITIAL_RAINFALL_STATIONS, INITIAL_RIVER_STATIONS } from './data/monitoringStations';
import { matchesDistrictFilter } from './data/karnatakaDistricts';
import { RainfallStation, RiverStation, AuthUser, UserRole, EarthquakeEvent, DemoSimulationState } from './types';
import { calculateRisk } from './services/riskEngine';
import { fetchEarthquakeData } from './services/earthquakeService';

const STORAGE_AUTH_KEY = 'karnataka_flood_auth_user';

export default function App() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_AUTH_KEY);
      if (stored) {
        return JSON.parse(stored) as AuthUser;
      }
    } catch {
      // ignore parsing errors
    }
    return {
      id: 'operator-1',
      name: 'R. Kulkarni',
      email: 'operator@karnataka-disaster.gov.in',
      role: 'Monitoring operator',
      agency: 'Coastal Emergency Operations Centre (EOC)',
      avatarInitials: 'RK',
    };
  });

  // Check if internal development route (?dev=analytics or #/internal-analytics) was explicitly opened
  const [activeTab, setActiveTab] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const isInternalDev =
        window.location.search.includes('dev=analytics') ||
        window.location.hash === '#/internal-analytics';
      if (isInternalDev) return 'analytics';
    }
    return 'home';
  });

  const [selectedDistrict, setSelectedDistrict] = useState<string>('Coastal Karnataka');
  const [rainfallStations, setRainfallStations] = useState<RainfallStation[]>(INITIAL_RAINFALL_STATIONS);
  const [riverStations, setRiverStations] = useState<RiverStation[]>(INITIAL_RIVER_STATIONS);
  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);
  const [isAuditOpen, setIsAuditOpen] = useState<boolean>(false);
  const [rainfallLastFetch, setRainfallLastFetch] = useState<string>('Loaded at app initialization');
  const [riverLastFetch, setRiverLastFetch] = useState<string>('Loaded at app initialization');
  const [earthquakes, setEarthquakes] = useState<EarthquakeEvent[]>([]);
  const [earthquakeStatus, setEarthquakeStatus] = useState<'LIVE' | 'FALLBACK_VERIFIED' | 'ERROR'>('LIVE');
  const [earthquakeLastFetch, setEarthquakeLastFetch] = useState<string>('Initializing seismic stream...');
  const [demoSimulation, setDemoSimulation] = useState<DemoSimulationState | null>(null);

  useEffect(() => {
    let isMounted = true;
    fetchEarthquakeData()
      .then((res) => {
        if (isMounted) {
          setEarthquakes(res.events);
          setEarthquakeStatus(res.connectionStatus);
          setEarthquakeLastFetch(res.lastSuccessfulFetch);
        }
      })
      .catch((err) => {
        console.error('Initial earthquake fetch error', err);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleLogin = (user: AuthUser, rememberMe: boolean) => {
    setCurrentUser(user);
    if (rememberMe) {
      try {
        localStorage.setItem(STORAGE_AUTH_KEY, JSON.stringify(user));
      } catch {
        // ignore
      }
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    try {
      localStorage.removeItem(STORAGE_AUTH_KEY);
    } catch {
      // ignore
    }
  };

  const handleUpdateRole = (newRole: UserRole) => {
    if (!currentUser) return;
    const updated: AuthUser = {
      ...currentUser,
      role: newRole,
    };
    setCurrentUser(updated);
    try {
      localStorage.setItem(STORAGE_AUTH_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const districtRainfall = useMemo(() => {
    return rainfallStations.filter((s) => matchesDistrictFilter(s.district, selectedDistrict));
  }, [rainfallStations, selectedDistrict]);

  const districtRivers = useMemo(() => {
    return riverStations.filter((r) => matchesDistrictFilter(r.district, selectedDistrict));
  }, [riverStations, selectedDistrict]);

  const latestRainfallStation = useMemo(() => {
    if (districtRainfall.length === 0) return undefined;
    const reporting = districtRainfall.filter((s) => s.rainfall_1h_mm !== null);
    if (reporting.length > 0) {
      return [...reporting].sort((a, b) => (b.rainfall_24h_mm ?? 0) - (a.rainfall_24h_mm ?? 0))[0];
    }
    return districtRainfall[0];
  }, [districtRainfall]);

  const latestRiverStation = useMemo(() => {
    if (!latestRainfallStation) {
      return districtRivers.length > 0 ? districtRivers[0] : undefined;
    }
    const exactMatch = riverStations.find(
      (r) =>
        r.district.toLowerCase() === latestRainfallStation.district.toLowerCase() &&
        r.station.toLowerCase() === latestRainfallStation.station.toLowerCase()
    );
    if (exactMatch) return exactMatch;

    const districtMatch = riverStations.find(
      (r) => r.district.toLowerCase() === latestRainfallStation.district.toLowerCase()
    );
    return districtMatch || (districtRivers.length > 0 ? districtRivers[0] : undefined);
  }, [latestRainfallStation, riverStations, districtRivers]);

  const activeRisk = useMemo(() => {
    return calculateRisk(
      latestRainfallStation?.rainfall_1h_mm,
      latestRainfallStation?.rainfall_6h_mm,
      latestRainfallStation?.rainfall_24h_mm,
      latestRiverStation?.discharge_m3s,
      latestRiverStation?.previous_discharge_m3s,
      Boolean(latestRiverStation)
    );
  }, [latestRainfallStation, latestRiverStation]);

  const dataFreshnessTimestamp = '29 Oct 2026, 08:30 IST';

  if (!currentUser) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-[#050a12] text-slate-100 flex flex-col font-sans selection:bg-[#5eead4] selection:text-slate-950">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        selectedDistrict={selectedDistrict}
        setSelectedDistrict={setSelectedDistrict}
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenUpload={() => setIsUploadOpen(true)}
      />

      <main
        className={
          activeTab === 'home'
            ? 'flex-1 w-full'
            : 'flex-1 max-w-[1600px] w-full mx-auto p-4 lg:p-6 space-y-6'
        }
      >
        {/* 1. Home (includes consolidated platform introduction) */}
        {activeTab === 'home' && (
          <HomePage
            selectedDistrict={selectedDistrict}
            onSelectDistrict={setSelectedDistrict}
            onNavigateTab={setActiveTab}
            rainfallStations={rainfallStations}
            riverStations={riverStations}
            activeRisk={activeRisk}
            earthquakes={earthquakes}
            earthquakeStatus={earthquakeStatus}
            earthquakeLastFetch={earthquakeLastFetch}
            dataFreshnessTimestamp={dataFreshnessTimestamp}
          />
        )}

        {/* 2. Dashboard (includes Smart Alert Workflow readiness, Weather & Disaster summaries) */}
        {activeTab === 'overview' && (
          <LiveOverview
            selectedDistrict={selectedDistrict}
            latestRainfallStation={latestRainfallStation}
            latestRiverStation={latestRiverStation}
            activeRisk={activeRisk}
            rainfallStations={rainfallStations}
            riverStations={riverStations}
            totalRainStations={rainfallStations.length}
            totalRiverStations={riverStations.length}
            dataFreshnessTimestamp={dataFreshnessTimestamp}
            onSelectDistrict={setSelectedDistrict}
            onNavigateTab={setActiveTab}
            earthquakes={earthquakes}
            earthquakeStatus={earthquakeStatus}
            earthquakeLastFetch={earthquakeLastFetch}
            demoSimulation={demoSimulation}
            onResetDemo={() => setDemoSimulation(null)}
          />
        )}

        {/* 3. Karnataka Map */}
        {activeTab === 'map' && (
          <KarnatakaMapHub
            rainfallStations={rainfallStations}
            riverStations={riverStations}
            earthquakes={earthquakes}
            selectedDistrict={selectedDistrict}
            onSelectDistrict={setSelectedDistrict}
            onNavigateTab={setActiveTab}
          />
        )}

        {/* 4. Environment (includes Rainfall Telemetry CSV stations & Hydrological Observations) */}
        {activeTab === 'environment' && (
          <EnvironmentalIntelligence
            selectedDistrict={selectedDistrict}
            onSelectDistrict={setSelectedDistrict}
            rainfallStations={rainfallStations}
            riverStations={riverStations}
            dataFreshnessTimestamp={dataFreshnessTimestamp}
          />
        )}

        {/* 5. Flood Monitoring (includes River Gauges, Reservoirs, Historical Floods, and Smart Alert Workflow) */}
        {activeTab === 'flood' && (
          <FloodIntelligenceHub
            rainfallStations={rainfallStations}
            riverStations={riverStations}
            earthquakes={earthquakes}
            selectedDistrict={selectedDistrict}
            onSelectDistrict={setSelectedDistrict}
            onNavigateTab={setActiveTab}
            currentUser={currentUser}
            demoSimulation={demoSimulation}
          />
        )}

        {/* 6. Earthquake Monitoring (includes Epicentre Map + Historical Earthquakes & District Zoning) */}
        {activeTab === 'earthquake' && (
          <EarthquakeMonitoring onNavigateTab={(tab) => setActiveTab(tab)} />
        )}

        {/* Dedicated Alert Centre View */}
        {activeTab === 'alerts' && (
          <SmartAlertSystem
            rainfallStations={rainfallStations}
            riverStations={riverStations}
            earthquakes={earthquakes}
            selectedDistrict={selectedDistrict}
            currentUser={currentUser}
            demoSimulation={demoSimulation}
          />
        )}

        {/* 7. About & Help (includes Technology Used & Community Safety/Helplines) */}
        {activeTab === 'about' && <AboutPage onNavigateTab={setActiveTab} />}

        {/* Presentation Demo Mode (Dedicated Sandbox Route) */}
        {activeTab === 'demo' && (
          <DemoModePage
            activeDemo={demoSimulation}
            onApplyDemo={setDemoSimulation}
            onNavigateTab={setActiveTab}
          />
        )}

        {/* Internal-only SQLite Developer Analytics (hidden from public navigation) */}
        {activeTab === 'analytics' && (
          <BackendAnalyticsDashboard
            rainfallStations={rainfallStations}
            riverStations={riverStations}
            earthquakes={earthquakes}
          />
        )}

        {/* Data Sources Audit & Account Settings */}
        {activeTab === 'datasources' && (
          <DataSourcesPage
            rainfallLastFetch={rainfallLastFetch}
            riverLastFetch={riverLastFetch}
            rainfallObsTimestamp={latestRainfallStation?.datetime}
            riverObsTimestamp={latestRiverStation?.datetime}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsPage
            currentUser={currentUser}
            onUpdateRole={handleUpdateRole}
            onLogout={handleLogout}
            defaultScope={selectedDistrict}
            onUpdateDefaultScope={setSelectedDistrict}
          />
        )}
      </main>

      {/* Small Floating KAVERI AI Assistant Button (available across all pages) */}
      <FloatingKaveriWidget
        rainfallStations={rainfallStations}
        riverStations={riverStations}
        earthquakes={earthquakes}
      />

      <DataImportModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onImportRainfall={(stns) => {
          setRainfallStations(stns);
          setRainfallLastFetch(`Manual CSV imported at ${new Date().toLocaleTimeString()} IST`);
          setIsUploadOpen(false);
        }}
        onImportRiver={(stns) => {
          setRiverStations(stns);
          setRiverLastFetch(`Manual CSV imported at ${new Date().toLocaleTimeString()} IST`);
          setIsUploadOpen(false);
        }}
      />

      <DataAuditModal
        isOpen={isAuditOpen}
        onClose={() => setIsAuditOpen(false)}
        rainfallLastFetch={rainfallLastFetch}
        riverLastFetch={riverLastFetch}
        rainfallObsTimestamp={latestRainfallStation?.datetime}
        riverObsTimestamp={latestRiverStation?.datetime}
      />

      <footer className="bg-[#050a12] border-t border-white/[0.06] py-6 px-6 sm:px-10 lg:px-14 text-xs text-slate-400 mt-auto">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-slate-300 font-medium">
            Karnataka Disaster Intelligence · Understand Our Environment. Prepare for Tomorrow.
          </div>
          <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-3">
            <span>31 Districts · Authentic KSDMA/USGS Datasets</span>
            <span>·</span>
            <button
              onClick={() => setActiveTab('alerts')}
              className="text-[#5eead4] hover:underline cursor-pointer"
            >
              Alert Centre
            </button>
            <span>·</span>
            <button
              onClick={() => setActiveTab('demo')}
              className="text-amber-300 hover:underline cursor-pointer"
            >
              Demo Mode
            </button>
            <span>·</span>
            <button
              onClick={() => setActiveTab('datasources')}
              className="text-[#5eead4] hover:underline cursor-pointer"
            >
              Data Sources Audit
            </button>
            <span>·</span>
            <button
              onClick={() => setActiveTab('about')}
              className="text-[#5eead4] hover:underline cursor-pointer"
            >
              About &amp; Help
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
