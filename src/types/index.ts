export type RiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'INSUFFICIENT DATA' | 'UNAVAILABLE';

export interface DistrictInfo {
  id: string;
  name: string;
  kannadaName?: string;
  division: 'Belagavi' | 'Kalaburagi' | 'Bengaluru' | 'Mysuru' | 'Coastal';
  basin: 'Krishna' | 'Cauvery' | 'West Flowing' | 'Pennar' | 'Godavari' | 'Tungabhadra';
  lat: number;
  lng: number;
  headquarters: string;
  vulnerabilityIndex: number; // 0 to 1
  warningStatus: RiskLevel;
  pathD?: string; // SVG path coordinate representation
}

export interface RainfallStation {
  station: string;
  district: string;
  latitude: number;
  longitude: number;
  rainfall_1h_mm: number | null;
  rainfall_6h_mm: number | null;
  rainfall_24h_mm: number | null;
  datetime: string;
  status: 'ACTIVE' | 'OFFLINE' | 'INSUFFICIENT_DATA';
  elevation_m?: number;
  basin?: string;
}

export interface RiverStation {
  station: string;
  district: string;
  river: string;
  basin: string;
  latitude: number;
  longitude: number;
  discharge_m3s: number | null;
  previous_discharge_m3s: number | null;
  warning_level_m3s: number;
  danger_level_m3s: number;
  water_level_m?: number;
  datetime: string;
  trend: 'RISING' | 'FALLING' | 'STEADY' | 'DATA_UNAVAILABLE';
}

export interface RiskAssessmentResult {
  risk_level: RiskLevel;
  risk_score: number | null;
  rainfall_1h_score?: number;
  rainfall_6h_score?: number;
  rainfall_24h_score?: number;
  river_score?: number;
  surge_penalty?: number;
  factors_available: {
    rainfall_1h: boolean;
    rainfall_6h: boolean;
    rainfall_24h: boolean;
    river_discharge: boolean;
  };
  recommended_action: string;
  explanation: string[];
}

export interface HistoricalEvent {
  id: string;
  title: string;
  year: number;
  dateRange: string;
  affectedDistricts: string[];
  primaryBasin: string;
  peakDischarge_cusecs: string;
  peakRainfall_mm: string;
  impactSummary: string;
  casualties: number;
  displacedCount: string;
  keyFactors: string[];
}

export interface WeatherBulletin {
  district: string;
  date: string;
  alertColor: 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';
  forecastSummary: string;
  expectedRainfall_mm: string;
  windSpeed_kmh: number;
  humidity_percent: number;
}

export interface SatelliteObservation {
  id: string;
  satellite: 'Sentinel-1A' | 'Sentinel-1B' | 'NISAR' | 'RISAT-1A';
  sensor: string;
  passDate: string;
  orbitDirection: 'Ascending' | 'Descending';
  polarization: 'VV + VH' | 'HH + HV';
  resolution_m: number;
  coveredDistricts: string[];
  inundationArea_sqkm: number;
  status: 'PROTOTYPE_SIMULATION' | 'OPERATIONAL_PIPELINE';
}

export type DataSourceStatusType = 'LIVE' | 'DELAYED' | 'HISTORICAL' | 'UNAVAILABLE' | 'DEMO';

export interface DataSourceAudit {
  sourceId: string;
  sourceName: string;
  category: 'Rainfall' | 'River' | 'Forecast' | 'Historical' | 'Satellite' | 'Official Warnings' | 'Seismic / Earthquakes';
  status: DataSourceStatusType;
  endpointOrFile: string;
  requiresAuth: boolean;
  latestObservationTimestamp: string;
  lastSuccessfulFetchTimestamp: string;
  dataAgeDescription: string;
  observationCount: number;
  missingOrOfflineCount: number;
  updateFrequency: string;
  verificationEvidence: string;
  technicalPrerequisites?: string;
}

export type UserRole = 'Administrator' | 'Monitoring operator' | 'Viewer';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  agency: string;
  avatarInitials: string;
}

export type EarthquakeMagnitudeCategory = 'Micro' | 'Minor' | 'Light' | 'Moderate' | 'Strong' | 'Major';

export interface EarthquakeEvent {
  id: string;
  magnitude: number;
  magType: string;
  category: EarthquakeMagnitudeCategory;
  place: string;
  nearestTown: string;
  stateOrRegion: string;
  timeUtc: string;
  timeIst: string;
  epochMs: number;
  depthKm: number;
  latitude: number;
  longitude: number;
  distanceKm: number;
  isInsideKarnataka: boolean;
  nearestKarnatakaBorder: string;
  source: 'USGS' | 'NCS' | 'KSNDMC';
  status: 'REVIEWED' | 'CONFIRMED' | 'HISTORICAL' | 'AUTOMATIC';
  url: string;
  feltReports: number | null;
  tsunami?: number;
  significance?: number;
}

export interface EarthquakeFilterState {
  radiusKm: number;
  minMagnitude: number;
  timeWindow: '7d' | '30d' | '90d' | '1y' | 'all';
  sourceFilter: 'ALL' | 'USGS' | 'NCS' | 'KSNDMC';
  searchQuery: string;
  selectedEventId: string | null;
}

export interface DemoSimulationState {
  active: boolean;
  mode: 'flood' | 'earthquake';
  thresholdCrossed: boolean;
  district: string;
  headline: string;
  reason: string;
  rainfall1hMm?: number;
  rainfall6hMm?: number;
  rainfall24hMm?: number;
  waterLevelM?: number;
  dischargeM3s?: number;
  floodRiskLevel?: RiskLevel;
  floodRiskScore?: number | null;
  magnitude?: number;
  depthKm?: number;
  locationLabel?: string;
  authorityAlert: {
    agency: string;
    severity: string;
    message: string;
  };
  publicNotification: {
    channel: string;
    headline: string;
    message: string;
  };
  simulatedAt: string;
}




