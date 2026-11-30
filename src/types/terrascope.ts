export type MonitoringCategory = 'land' | 'river';

export type LandSubCategory =
  | 'deforestation'
  | 'illegal_mining'
  | 'land_clearing'
  | 'vegetation_loss'
  | 'soil_exposure'
  | 'land_cover_change'
  | 'erosion';

export type RiverSubCategory =
  | 'water_color_change'
  | 'sediment_turbidity'
  | 'riverbank_degradation'
  | 'river_width_change'
  | 'waterway_obstruction'
  | 'flooding_expansion'
  | 'pollution_indicator';

export type AnomalySubCategory = LandSubCategory | RiverSubCategory;

export type AnomalySeverity = 'low' | 'medium' | 'high';

export type InvestigationStatus =
  | 'new'
  | 'under_investigation'
  | 'field_verification_pending'
  | 'verified_change'
  | 'resolved'
  | 'false_positive';

export type SatelliteSource =
  | 'Sentinel-2 L2A'
  | 'Landsat 8/9 C2L2'
  | 'Sentinel-1 SAR'
  | 'MODIS Terra';

export type MapLayerId =
  | 'satellite'
  | 'terrain'
  | 'ndvi'
  | 'water_swir'
  | 'hydrology';

export type NavSection = 'overview' | 'monitor' | 'dashboard' | 'discover' | 'reports';

export type ProcessingStage =
  | 'Waiting for imagery'
  | 'Acquiring satellite data'
  | 'Processing observations'
  | 'Comparing historical imagery'
  | 'Analyzing environmental changes'
  | 'Analysis complete'
  | 'Failed';

export interface GeoPolygon {
  type: 'Polygon';
  coordinates: number[][][];
}

export interface GeoLineString {
  type: 'LineString';
  coordinates: number[][];
}

export interface GeoPoint {
  type: 'Point';
  coordinates: number[];
}

export interface MonitoredArea {
  id: string;
  name: string;
  locationLabel: string;
  country: string;
  region: string;
  center: [number, number]; // [lng, lat]
  bbox: [number, number, number, number]; // [minLng, minLat, maxLng, maxLat]
  areaKm2: number;
  maxAreaLimitKm2: number;
  status: 'active' | 'paused';
  createdAt: string;
  lastObservationDate: string | null;
  lastCloudCoverPct: number | null;
  primarySource: SatelliteSource;
  geometry: GeoPolygon;
  isSampleBaseline: boolean;
  saved: boolean;
}

export interface SpectralIndices {
  ndviMean: number;
  ndwiMean: number;
  mndwiMean: number;
  ndbiMean: number;
}

export interface SatelliteObservation {
  id: string;
  areaId: string;
  sceneId: string;
  source: SatelliteSource;
  acquisitionDate: string;
  cloudCoverPct: number;
  resolutionMeters: number;
  qualityScore: 'nominal' | 'partial_cloud' | 'sar_all_weather';
  sunElevationDeg?: number;
  thumbnailUrl?: string;
  stacSelfUrl?: string;
  isLiveStac: boolean;
  indices: SpectralIndices;
}

export interface AnomalyNote {
  id: string;
  author: string;
  createdAt: string;
  text: string;
  fieldVerificationResult?: string;
}

export interface EvidenceAttachment {
  id: string;
  name: string;
  type: 'photograph' | 'document' | 'field_log';
  uploadedAt: string;
  notes: string;
  dataUrl?: string;
}

export interface AnomalyRecord {
  id: string;
  areaId: string;
  title: string;
  category: MonitoringCategory;
  subCategory: AnomalySubCategory;
  severity: AnomalySeverity;
  status: InvestigationStatus;
  isNewlyDetected: boolean;
  isSampleIndicator: boolean;
  coordinates: [number, number]; // [lng, lat]
  detectedAt: string;
  firstObservedAt: string;
  lastObservedAt: string;
  affectedAreaHa: number | null;
  affectedRiverKm: number | null;
  confidencePct: number;
  detectionMethod: string;
  satelliteSource: SatelliteSource;
  imageQuality: string;
  cloudCoverPct: number;
  previousObservationDate: string;
  latestObservationDate: string;
  previousObservationSceneId: string;
  latestObservationSceneId: string;
  description: string;
  supportingEvidence: string;
  spectralDelta: {
    ndviDelta?: number;
    ndwiDelta?: number;
    mndwiDelta?: number;
    ndbiDelta?: number;
    turbidityProxyDelta?: number;
  };
  geometry: GeoPolygon | GeoLineString | GeoPoint;
  notes: AnomalyNote[];
  attachments: EvidenceAttachment[];
  fieldVerificationStatus: 'unverified' | 'scheduled' | 'verified_on_ground' | 'inconclusive';
}

export interface ProcessingJob {
  id: string;
  areaId: string;
  stage: ProcessingStage;
  progressPct: number;
  startedAt: string;
  updatedAt: string;
  message: string;
  scenesFound: number;
  newObservationsCount: number;
  anomaliesFlagged: number;
  error?: string;
}

export interface ActivityLogEntry {
  id: string;
  areaId: string;
  areaName: string;
  timestamp: string;
  type: 'observation' | 'detection' | 'investigation' | 'area_created' | 'status_change';
  summary: string;
}

export interface DiscoveryLocation {
  id: string;
  name: string;
  country: string;
  region: string;
  biome: string;
  focus: 'land' | 'river' | 'both';
  center: [number, number];
  zoom: number;
  summary: string;
  recommendedPolygon: GeoPolygon;
}

export interface GeocodeResult {
  id: string;
  name: string;
  displayName: string;
  country?: string;
  center: [number, number]; // [lng, lat]
  bbox?: [number, number, number, number];
  source: 'nominatim' | 'coordinates' | 'discovery';
}

export interface WorkspaceSnapshot {
  areas: MonitoredArea[];
  anomalies: AnomalyRecord[];
  observations: SatelliteObservation[];
  activity: ActivityLogEntry[];
  jobs: ProcessingJob[];
  discovery: DiscoveryLocation[];
  operator: {
    name: string;
    role: string;
    organization: string;
  };
}

export const LAND_SUBCATEGORY_LABELS: Record<LandSubCategory, string> = {
  deforestation: 'Deforestation',
  illegal_mining: 'Mining & Extraction Indicators',
  land_clearing: 'Unusual Land Clearing',
  vegetation_loss: 'Vegetation Loss',
  soil_exposure: 'Soil Exposure & Excavation',
  land_cover_change: 'Land-Cover Change',
  erosion: 'Erosion & Surface Disturbance',
};

export const RIVER_SUBCATEGORY_LABELS: Record<RiverSubCategory, string> = {
  water_color_change: 'Unusual Water Colour Change',
  sediment_turbidity: 'Sediment & Turbidity Indicator',
  riverbank_degradation: 'Riverbank Degradation',
  river_width_change: 'River Width Change',
  waterway_obstruction: 'Waterway Obstruction',
  flooding_expansion: 'Flooding & Water Expansion',
  pollution_indicator: 'Potential Pollution Indicator',
};

export const STATUS_LABELS: Record<InvestigationStatus, string> = {
  new: 'New Detection',
  under_investigation: 'Under Investigation',
  field_verification_pending: 'Field Verification Pending',
  verified_change: 'Verified Change',
  resolved: 'Resolved',
  false_positive: 'False Positive',
};
