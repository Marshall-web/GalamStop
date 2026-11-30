import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  ActivityLogEntry,
  AnomalyRecord,
  DiscoveryLocation,
  MonitoredArea,
  ProcessingJob,
  SatelliteObservation,
  WorkspaceSnapshot,
} from '../src/types/terrascope.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'terrascope-store.json');

function createInitialSnapshot(): WorkspaceSnapshot {
  const areas: MonitoredArea[] = [
    {
      id: 'area-pra-corridor',
      name: 'Lower Pra River Corridor',
      locationLabel: 'Western Region, Ghana',
      country: 'Ghana',
      region: 'Western Region',
      center: [-1.622, 5.442],
      bbox: [-1.72, 5.36, -1.52, 5.52],
      areaKm2: 392.4,
      maxAreaLimitKm2: 25000,
      status: 'active',
      createdAt: '2026-09-14T08:15:00Z',
      lastObservationDate: '2026-11-24',
      lastCloudCoverPct: 11.4,
      primarySource: 'Sentinel-2 L2A',
      isSampleBaseline: true,
      saved: true,
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-1.72, 5.36],
            [-1.52, 5.36],
            [-1.52, 5.52],
            [-1.72, 5.52],
            [-1.72, 5.36],
          ],
        ],
      },
    },
    {
      id: 'area-madre-de-dios',
      name: 'Madre de Dios — Sector B',
      locationLabel: 'Madre de Dios, Peru',
      country: 'Peru',
      region: 'Madre de Dios',
      center: [-70.065, -12.695],
      bbox: [-70.18, -12.78, -69.95, -12.61],
      areaKm2: 468.2,
      maxAreaLimitKm2: 25000,
      status: 'active',
      createdAt: '2026-08-22T14:00:00Z',
      lastObservationDate: '2026-11-21',
      lastCloudCoverPct: 18.2,
      primarySource: 'Sentinel-2 L2A',
      isSampleBaseline: true,
      saved: true,
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-70.18, -12.78],
            [-69.95, -12.78],
            [-69.95, -12.61],
            [-70.18, -12.61],
            [-70.18, -12.78],
          ],
        ],
      },
    },
    {
      id: 'area-tapajos-reach',
      name: 'Tapajós — Itaituba Reach',
      locationLabel: 'Pará, Brazil',
      country: 'Brazil',
      region: 'Pará',
      center: [-56.085, -5.295],
      bbox: [-56.21, -5.39, -55.96, -5.2],
      areaKm2: 584.7,
      maxAreaLimitKm2: 25000,
      status: 'active',
      createdAt: '2026-10-03T11:30:00Z',
      lastObservationDate: '2026-11-25',
      lastCloudCoverPct: 8.7,
      primarySource: 'Landsat 8/9 C2L2',
      isSampleBaseline: true,
      saved: false,
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-56.21, -5.39],
            [-55.96, -5.39],
            [-55.96, -5.2],
            [-56.21, -5.2],
            [-56.21, -5.39],
          ],
        ],
      },
    },
    {
      id: 'area-danube-sulina',
      name: 'Danube Delta — Sulina Reach',
      locationLabel: 'Tulcea, Romania',
      country: 'Romania',
      region: 'Tulcea',
      center: [29.385, 45.158],
      bbox: [29.26, 45.09, 29.51, 45.22],
      areaKm2: 286.5,
      maxAreaLimitKm2: 25000,
      status: 'paused',
      createdAt: '2026-07-19T09:40:00Z',
      lastObservationDate: '2026-11-18',
      lastCloudCoverPct: 22.0,
      primarySource: 'Sentinel-1 SAR',
      isSampleBaseline: true,
      saved: true,
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [29.26, 45.09],
            [29.51, 45.09],
            [29.51, 45.22],
            [29.26, 45.22],
            [29.26, 45.09],
          ],
        ],
      },
    },
  ];

  const anomalies: AnomalyRecord[] = [
    {
      id: 'TS-2026-0418',
      areaId: 'area-pra-corridor',
      title: 'Elevated Suspended Sediment & Reflectance Shift',
      category: 'river',
      subCategory: 'sediment_turbidity',
      severity: 'high',
      status: 'under_investigation',
      isNewlyDetected: true,
      isSampleIndicator: true,
      coordinates: [-1.626, 5.448],
      detectedAt: '2026-11-24T10:22:00Z',
      firstObservedAt: '2026-10-19',
      lastObservedAt: '2026-11-24',
      affectedAreaHa: null,
      affectedRiverKm: 6.4,
      confidencePct: 87,
      detectionMethod: 'Multi-temporal NDWI / Red-NIR Turbidity Ratio',
      satelliteSource: 'Sentinel-2 L2A',
      imageQuality: 'Nominal optical pass · 11.4% regional cloud fraction',
      cloudCoverPct: 11.4,
      previousObservationDate: '2026-06-14',
      latestObservationDate: '2026-11-24',
      previousObservationSceneId: 'S2A_MSIL2A_20260614T103031_N0510_R108_T30NWM',
      latestObservationSceneId: 'S2B_MSIL2A_20261124T103319_N0511_R108_T30NWM',
      description:
        'Observed increase in red/SWIR water-column reflectance along a 6.4 km river segment compared with the June seasonal baseline. Spectral response suggests elevated suspended particulate matter; field sampling is required to determine sediment origin.',
      supportingEvidence:
        'NDWI shifted -0.18 while normalized red/green ratio increased +0.29 across 64 consecutive 10m river centerline pixels.',
      spectralDelta: {
        ndwiDelta: -0.18,
        mndwiDelta: -0.14,
        turbidityProxyDelta: 0.29,
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [-1.644, 5.468],
          [-1.636, 5.458],
          [-1.626, 5.448],
          [-1.618, 5.437],
          [-1.609, 5.426],
        ],
      },
      notes: [
        {
          id: 'note-1',
          author: 'Dr. K. Mensah',
          createdAt: '2026-11-25T15:10:00Z',
          text: 'Flagged for hydrological turbidity sampling upstream of Daboase intake station. Optical shift persists across two consecutive cloud-free passes.',
          fieldVerificationResult: 'Pending water-column NTU measurement',
        },
      ],
      attachments: [],
      fieldVerificationStatus: 'scheduled',
    },
    {
      id: 'TS-2026-0412',
      areaId: 'area-pra-corridor',
      title: 'Riparian Bare-Soil & Surface Excavation Expansion',
      category: 'land',
      subCategory: 'soil_exposure',
      severity: 'high',
      status: 'new',
      isNewlyDetected: true,
      isSampleIndicator: true,
      coordinates: [-1.592, 5.461],
      detectedAt: '2026-11-24T10:22:00Z',
      firstObservedAt: '2026-09-02',
      lastObservedAt: '2026-11-24',
      affectedAreaHa: 34.8,
      affectedRiverKm: null,
      confidencePct: 91,
      detectionMethod: 'NDVI Canopy Loss + NDBI Bare-Soil Contrast',
      satelliteSource: 'Sentinel-2 L2A',
      imageQuality: 'Clear view over target polygon · 0% local cloud mask',
      cloudCoverPct: 4.2,
      previousObservationDate: '2026-05-20',
      latestObservationDate: '2026-11-24',
      previousObservationSceneId: 'S2A_MSIL2A_20260520T103021_N0510_R108_T30NWM',
      latestObservationSceneId: 'S2B_MSIL2A_20261124T103319_N0511_R108_T30NWM',
      description:
        'Abrupt transition from closed tree canopy (NDVI 0.74) to exposed mineral soil and water-filled surface depressions (NDVI 0.16) adjacent to a tributary channel. Requires ground verification to establish land-use activity.',
      supportingEvidence:
        '34.8 ha contiguous disturbance polygon detected across 3,480 Sentinel-2 10m pixels with persistent NDBI +0.31 increase.',
      spectralDelta: {
        ndviDelta: -0.58,
        ndbiDelta: 0.31,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-1.596, 5.465],
            [-1.588, 5.465],
            [-1.587, 5.457],
            [-1.595, 5.457],
            [-1.596, 5.465],
          ],
        ],
      },
      notes: [],
      attachments: [],
      fieldVerificationStatus: 'unverified',
    },
    {
      id: 'TS-2026-0395',
      areaId: 'area-pra-corridor',
      title: 'Secondary Forest Canopy Clearing',
      category: 'land',
      subCategory: 'land_clearing',
      severity: 'medium',
      status: 'field_verification_pending',
      isNewlyDetected: false,
      isSampleIndicator: true,
      coordinates: [-1.668, 5.412],
      detectedAt: '2026-11-12T09:40:00Z',
      firstObservedAt: '2026-08-10',
      lastObservedAt: '2026-11-24',
      affectedAreaHa: 18.2,
      affectedRiverKm: null,
      confidencePct: 79,
      detectionMethod: 'Bi-temporal NDVI / EVI Anomaly Threshold',
      satelliteSource: 'Landsat 8/9 C2L2',
      imageQuality: 'Nominal 30m multispectral observation',
      cloudCoverPct: 9.1,
      previousObservationDate: '2026-04-12',
      latestObservationDate: '2026-11-12',
      previousObservationSceneId: 'LC09_L2SP_194056_20260412_T1',
      latestObservationSceneId: 'LC08_L2SP_194056_20261112_T1',
      description:
        'Moderate-scale vegetation clearance detected along an upland ridge corridor. Pattern may indicate agricultural expansion or selective timber extraction; unconfirmed without local permit review.',
      supportingEvidence:
        'Mean NDVI declined by -0.37 compared against 3-year dry/wet seasonal envelope.',
      spectralDelta: {
        ndviDelta: -0.37,
        ndbiDelta: 0.14,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-1.672, 5.416],
            [-1.664, 5.415],
            [-1.664, 5.408],
            [-1.671, 5.409],
            [-1.672, 5.416],
          ],
        ],
      },
      notes: [],
      attachments: [],
      fieldVerificationStatus: 'scheduled',
    },
    {
      id: 'TS-2026-0381',
      areaId: 'area-pra-corridor',
      title: 'Localized Riverbank Undercutting & Channel Shift',
      category: 'river',
      subCategory: 'riverbank_degradation',
      severity: 'low',
      status: 'resolved',
      isNewlyDetected: false,
      isSampleIndicator: true,
      coordinates: [-1.608, 5.424],
      detectedAt: '2026-10-08T11:05:00Z',
      firstObservedAt: '2026-07-04',
      lastObservedAt: '2026-11-24',
      affectedAreaHa: 4.1,
      affectedRiverKm: 1.2,
      confidencePct: 74,
      detectionMethod: 'MNDWI Sub-pixel Shoreline Extraction',
      satelliteSource: 'Sentinel-2 L2A',
      imageQuality: 'Clear low-water observation',
      cloudCoverPct: 6.5,
      previousObservationDate: '2026-03-19',
      latestObservationDate: '2026-10-08',
      previousObservationSceneId: 'S2A_MSIL2A_20260319T103021_N0510_R108_T30NWM',
      latestObservationSceneId: 'S2B_MSIL2A_20261008T103029_N0511_R108_T30NWM',
      description:
        'Lateral bank migration (~14m) along outer bend following seasonal peak discharge. Logged as natural hydrological erosion after field team inspection.',
      supportingEvidence:
        'MNDWI waterline displaced 14m eastward relative to March baseline.',
      spectralDelta: {
        mndwiDelta: 0.11,
        ndviDelta: -0.22,
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [-1.612, 5.429],
          [-1.608, 5.424],
          [-1.604, 5.419],
        ],
      },
      notes: [
        {
          id: 'note-2',
          author: 'Field Ops West',
          createdAt: '2026-10-21T08:45:00Z',
          text: 'Confirmed natural post-monsoon bank slumping during ground survey; no anthropogenic obstruction observed.',
          fieldVerificationResult: 'Natural seasonal erosion verified',
        },
      ],
      attachments: [],
      fieldVerificationStatus: 'verified_on_ground',
    },
    {
      id: 'TS-2026-0409',
      areaId: 'area-madre-de-dios',
      title: 'Alluvial Corridor Canopy Loss & Ponding',
      category: 'land',
      subCategory: 'illegal_mining',
      severity: 'high',
      status: 'under_investigation',
      isNewlyDetected: true,
      isSampleIndicator: true,
      coordinates: [-70.055, -12.688],
      detectedAt: '2026-11-21T14:52:00Z',
      firstObservedAt: '2026-09-14',
      lastObservedAt: '2026-11-21',
      affectedAreaHa: 52.6,
      affectedRiverKm: null,
      confidencePct: 92,
      detectionMethod: 'NDVI Loss + MNDWI Micro-Pond Clustering',
      satelliteSource: 'Sentinel-2 L2A',
      imageQuality: 'Low cloud cover over alluvial plain',
      cloudCoverPct: 12.0,
      previousObservationDate: '2026-06-05',
      latestObservationDate: '2026-11-21',
      previousObservationSceneId: 'S2A_MSIL2A_20260605T150721_N0510_R082_T19LCF',
      latestObservationSceneId: 'S2B_MSIL2A_20261121T150719_N0511_R082_T19LCF',
      description:
        'Rapid clearing of primary floodplain forest accompanied by newly formed rectangular standing-water pits. Pattern is consistent with surface alluvial extraction indicators; legal status requires concession verification.',
      supportingEvidence:
        'NDVI dropped -0.63 across 52.6 ha while localized MNDWI water pixels increased by +340%.',
      spectralDelta: {
        ndviDelta: -0.63,
        mndwiDelta: 0.27,
        ndbiDelta: 0.24,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-70.062, -12.683],
            [-70.048, -12.683],
            [-70.049, -12.694],
            [-70.063, -12.693],
            [-70.062, -12.683],
          ],
        ],
      },
      notes: [],
      attachments: [],
      fieldVerificationStatus: 'unverified',
    },
    {
      id: 'TS-2026-0402',
      areaId: 'area-madre-de-dios',
      title: 'Tributary Plume & Coloration Divergence',
      category: 'river',
      subCategory: 'water_color_change',
      severity: 'medium',
      status: 'new',
      isNewlyDetected: false,
      isSampleIndicator: true,
      coordinates: [-70.088, -12.712],
      detectedAt: '2026-11-21T14:52:00Z',
      firstObservedAt: '2026-10-28',
      lastObservedAt: '2026-11-21',
      affectedAreaHa: null,
      affectedRiverKm: 4.9,
      confidencePct: 81,
      detectionMethod: 'Forel-Ule Water Hue Shift + Green/Red Band Ratio',
      satelliteSource: 'Sentinel-2 L2A',
      imageQuality: 'Nominal optical geometry',
      cloudCoverPct: 14.3,
      previousObservationDate: '2026-07-15',
      latestObservationDate: '2026-11-21',
      previousObservationSceneId: 'S2A_MSIL2A_20260715T150721_N0510_R082_T19LCF',
      latestObservationSceneId: 'S2B_MSIL2A_20261121T150719_N0511_R082_T19LCF',
      description:
        'Distinct ochre-to-tan spectral shift at tributary confluence extending 4.9 km downstream. Could reflect heavy upstream rainfall runoff or disturbance-driven sediment discharge.',
      supportingEvidence:
        'Blue-to-red reflectance ratio inverted across 4.9 km channel reach.',
      spectralDelta: {
        turbidityProxyDelta: 0.24,
        ndwiDelta: -0.12,
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [-70.098, -12.719],
          [-70.088, -12.712],
          [-70.077, -12.704],
        ],
      },
      notes: [],
      attachments: [],
      fieldVerificationStatus: 'unverified',
    },
    {
      id: 'TS-2026-0415',
      areaId: 'area-tapajos-reach',
      title: 'Upland Deforestation Frontier Expansion',
      category: 'land',
      subCategory: 'deforestation',
      severity: 'high',
      status: 'new',
      isNewlyDetected: true,
      isSampleIndicator: true,
      coordinates: [-56.074, -5.278],
      detectedAt: '2026-11-25T13:45:00Z',
      firstObservedAt: '2026-08-29',
      lastObservedAt: '2026-11-25',
      affectedAreaHa: 78.4,
      affectedRiverKm: null,
      confidencePct: 89,
      detectionMethod: 'Landsat/Sentinel-2 Harmonic Canopy Break',
      satelliteSource: 'Landsat 8/9 C2L2',
      imageQuality: 'Clear atmospheric corrected surface reflectance',
      cloudCoverPct: 8.7,
      previousObservationDate: '2026-05-11',
      latestObservationDate: '2026-11-25',
      previousObservationSceneId: 'LC09_L2SP_228064_20260511_T1',
      latestObservationSceneId: 'LC09_L2SP_228064_20261125_T1',
      description:
        'Linear clearing geometry extending from an unpaved access track into dense terra firme forest. Requires land-registry check to determine whether clearing is authorized.',
      supportingEvidence:
        '78.4 ha persistent canopy loss with elevated shortwave infrared reflectance.',
      spectralDelta: {
        ndviDelta: -0.54,
        ndbiDelta: 0.21,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-56.082, -5.272],
            [-56.066, -5.272],
            [-56.066, -5.284],
            [-56.082, -5.284],
            [-56.082, -5.272],
          ],
        ],
      },
      notes: [],
      attachments: [],
      fieldVerificationStatus: 'unverified',
    },
    {
      id: 'TS-2026-0370',
      areaId: 'area-danube-sulina',
      title: 'Seasonal Backwater Flooding Expansion',
      category: 'river',
      subCategory: 'flooding_expansion',
      severity: 'medium',
      status: 'verified_change',
      isNewlyDetected: false,
      isSampleIndicator: true,
      coordinates: [29.381, 45.156],
      detectedAt: '2026-11-18T05:18:00Z',
      firstObservedAt: '2026-11-02',
      lastObservedAt: '2026-11-18',
      affectedAreaHa: 142.0,
      affectedRiverKm: 3.1,
      confidencePct: 84,
      detectionMethod: 'Sentinel-1 VV/VH Backscatter Flood Segmentation',
      satelliteSource: 'Sentinel-1 SAR',
      imageQuality: 'All-weather C-band SAR interferometric pass',
      cloudCoverPct: 0,
      previousObservationDate: '2026-09-10',
      latestObservationDate: '2026-11-18',
      previousObservationSceneId: 'S1A_IW_GRDH_1SDV_20260910T041211',
      latestObservationSceneId: 'S1A_IW_GRDH_1SDV_20261118T041215',
      description:
        'Specular backscatter drop across low-lying reedbed flats indicating 142 ha surface water expansion during autumn high-water pulse.',
      supportingEvidence:
        'VH backscatter decreased by -6.4 dB relative to September dry baseline.',
      spectralDelta: {
        mndwiDelta: 0.36,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [29.371, 45.162],
            [29.392, 45.162],
            [29.392, 45.149],
            [29.371, 45.149],
            [29.371, 45.162],
          ],
        ],
      },
      notes: [],
      attachments: [],
      fieldVerificationStatus: 'verified_on_ground',
    },
  ];

  const observations: SatelliteObservation[] = [
    {
      id: 'obs-pra-1',
      areaId: 'area-pra-corridor',
      sceneId: 'S2B_MSIL2A_20261124T103319_N0511_R108_T30NWM',
      source: 'Sentinel-2 L2A',
      acquisitionDate: '2026-11-24',
      cloudCoverPct: 11.4,
      resolutionMeters: 10,
      qualityScore: 'nominal',
      sunElevationDeg: 58.2,
      isLiveStac: false,
      indices: { ndviMean: 0.64, ndwiMean: 0.14, mndwiMean: 0.21, ndbiMean: -0.18 },
    },
    {
      id: 'obs-pra-2',
      areaId: 'area-pra-corridor',
      sceneId: 'LC08_L2SP_194056_20261112_T1',
      source: 'Landsat 8/9 C2L2',
      acquisitionDate: '2026-11-12',
      cloudCoverPct: 9.1,
      resolutionMeters: 30,
      qualityScore: 'nominal',
      sunElevationDeg: 56.8,
      isLiveStac: false,
      indices: { ndviMean: 0.66, ndwiMean: 0.16, mndwiMean: 0.22, ndbiMean: -0.21 },
    },
    {
      id: 'obs-pra-3',
      areaId: 'area-pra-corridor',
      sceneId: 'S2A_MSIL2A_20260614T103031_N0510_R108_T30NWM',
      source: 'Sentinel-2 L2A',
      acquisitionDate: '2026-06-14',
      cloudCoverPct: 15.8,
      resolutionMeters: 10,
      qualityScore: 'partial_cloud',
      sunElevationDeg: 61.5,
      isLiveStac: false,
      indices: { ndviMean: 0.75, ndwiMean: 0.28, mndwiMean: 0.34, ndbiMean: -0.32 },
    },
  ];

  const activity: ActivityLogEntry[] = [
    {
      id: 'act-1',
      areaId: 'area-tapajos-reach',
      areaName: 'Tapajós — Itaituba Reach',
      timestamp: '2026-11-25T13:45:00Z',
      type: 'detection',
      summary: 'Sample indicator TS-2026-0415 flagged for 78.4 ha upland canopy break.',
    },
    {
      id: 'act-2',
      areaId: 'area-pra-corridor',
      areaName: 'Lower Pra River Corridor',
      timestamp: '2026-11-25T15:10:00Z',
      type: 'investigation',
      summary: 'Dr. K. Mensah added hydrology sampling note to TS-2026-0418.',
    },
    {
      id: 'act-3',
      areaId: 'area-pra-corridor',
      areaName: 'Lower Pra River Corridor',
      timestamp: '2026-11-24T10:22:00Z',
      type: 'observation',
      summary: 'Baseline Sentinel-2 L2A pass indexed (11.4% cloud cover).',
    },
    {
      id: 'act-4',
      areaId: 'area-madre-de-dios',
      areaName: 'Madre de Dios — Sector B',
      timestamp: '2026-11-21T14:52:00Z',
      type: 'detection',
      summary: 'Sample indicator TS-2026-0409 flagged for floodplain canopy clearing.',
    },
  ];

  const discovery: DiscoveryLocation[] = [
    {
      id: 'disc-pra',
      name: 'Lower Pra River Corridor',
      country: 'Ghana',
      region: 'Western Region',
      biome: 'West African Guinean Rainforest & River Basin',
      focus: 'both',
      center: [-1.622, 5.442],
      zoom: 11.4,
      summary: 'Tropical river corridor experiencing suspended sediment shifts and adjacent riparian soil disturbance.',
      recommendedPolygon: areas[0].geometry,
    },
    {
      id: 'disc-madre',
      name: 'Madre de Dios Floodplain',
      country: 'Peru',
      region: 'Amazon Basin',
      biome: 'Lowland Amazonian Moist Forest',
      focus: 'both',
      center: [-70.065, -12.695],
      zoom: 11.2,
      summary: 'Meandering Amazonian river corridor monitored for alluvial clearing and tributary sediment plumes.',
      recommendedPolygon: areas[1].geometry,
    },
    {
      id: 'disc-mekong',
      name: 'Mekong Delta — Tien Giang Reach',
      country: 'Vietnam',
      region: 'Mekong Delta',
      biome: 'Estuarine Delta & Floodplain Agriculture',
      focus: 'river',
      center: [106.29, 10.35],
      zoom: 11.0,
      summary: 'High-sediment delta distributary monitored for bank erosion, aquaculture expansion, and flood pulsing.',
      recommendedPolygon: {
        type: 'Polygon',
        coordinates: [
          [
            [106.19, 10.28],
            [106.39, 10.28],
            [106.39, 10.42],
            [106.19, 10.42],
            [106.19, 10.28],
          ],
        ],
      },
    },
    {
      id: 'disc-okavango',
      name: 'Okavango Panhandle',
      country: 'Botswana',
      region: 'Ngamiland',
      biome: 'Inland Delta Wetland & Papyrus Channels',
      focus: 'river',
      center: [22.42, -18.88],
      zoom: 10.6,
      summary: 'Seasonal flood pulse monitoring using optical NDWI and C-band SAR water extent mapping.',
      recommendedPolygon: {
        type: 'Polygon',
        coordinates: [
          [
            [22.3, -18.96],
            [22.54, -18.96],
            [22.54, -18.78],
            [22.3, -18.78],
            [22.3, -18.96],
          ],
        ],
      },
    },
    {
      id: 'disc-kalimantan',
      name: 'Central Kalimantan Peatlands',
      country: 'Indonesia',
      region: 'Borneo',
      biome: 'Tropical Peat Swamp Forest',
      focus: 'land',
      center: [113.94, -2.36],
      zoom: 10.8,
      summary: 'Peat-swamp hydrological canal network monitored for vegetation desiccation and land-cover clearing.',
      recommendedPolygon: {
        type: 'Polygon',
        coordinates: [
          [
            [113.84, -2.44],
            [114.04, -2.44],
            [114.04, -2.28],
            [113.84, -2.28],
            [113.84, -2.44],
          ],
        ],
      },
    },
    {
      id: 'disc-congo',
      name: 'Sangha River Basin',
      country: 'Republic of the Congo',
      region: 'Sangha',
      biome: 'Congo Basin Closed-Canopy Rainforest',
      focus: 'both',
      center: [16.16, 1.64],
      zoom: 10.8,
      summary: 'Low-cloud SAR + optical monitoring corridor tracking logging roads and river turbidity variations.',
      recommendedPolygon: {
        type: 'Polygon',
        coordinates: [
          [
            [16.06, 1.56],
            [16.26, 1.56],
            [16.26, 1.72],
            [16.06, 1.72],
            [16.06, 1.56],
          ],
        ],
      },
    },
  ];

  return {
    areas,
    anomalies,
    observations,
    activity,
    jobs: [],
    discovery,
    operator: {
      name: 'Marshall N.',
      role: 'Lead Earth Observation Analyst',
      organization: 'TerraScope Environmental Observatory',
    },
  };
}

let writeQueue: Promise<unknown> = Promise.resolve();
let memoryCache: WorkspaceSnapshot | null = null;

async function ensureStoreFile(): Promise<WorkspaceSnapshot> {
  if (memoryCache) {
    return memoryCache;
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as WorkspaceSnapshot;
    memoryCache = parsed;
    return parsed;
  } catch {
    const initial = createInitialSnapshot();
    await fs.writeFile(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    memoryCache = initial;
    return initial;
  }
}

export async function readWorkspace(): Promise<WorkspaceSnapshot> {
  const data = await ensureStoreFile();
  return structuredClone(data);
}

export async function updateWorkspace<T>(
  mutator: (draft: WorkspaceSnapshot) => T | Promise<T>,
): Promise<T> {
  const task = writeQueue.then(async () => {
    const current = await ensureStoreFile();
    const draft = structuredClone(current);
    const result = await mutator(draft);
    const tmpPath = `${STORE_PATH}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(draft, null, 2), 'utf8');
    await fs.rename(tmpPath, STORE_PATH);
    memoryCache = draft;
    return result;
  });
  writeQueue = task.catch(() => undefined);
  return task;
}
