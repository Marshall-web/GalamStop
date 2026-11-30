import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import areaCalc from '@turf/area';
import bboxCalc from '@turf/bbox';
import centroidCalc from '@turf/centroid';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  GeoPolygon,
  InvestigationStatus,
  MonitoredArea,
  SatelliteSource,
} from './src/types/terrascope.ts';
import { geocodeQuery } from './server/geocoder.ts';
import { startSatelliteAnalysisJob } from './server/pipeline.ts';
import { searchStacScenes } from './server/stacClient.ts';
import { readWorkspace, updateWorkspace } from './server/store.ts';

dotenv.config();

const MAX_AREA_KM2 = 25000;
const VALID_INVESTIGATION_STATUSES: ReadonlySet<InvestigationStatus> = new Set([
  'new',
  'under_investigation',
  'field_verification_pending',
  'verified_change',
  'resolved',
  'false_positive',
]);

const VALID_FIELD_VERIFICATION = new Set([
  'unverified',
  'scheduled',
  'verified_on_ground',
  'inconclusive',
]);

function isValidPolygon(geom: unknown): geom is GeoPolygon {
  if (!geom || typeof geom !== 'object') return false;
  const g = geom as { type?: unknown; coordinates?: unknown };
  if (g.type !== 'Polygon' || !Array.isArray(g.coordinates) || g.coordinates.length === 0) {
    return false;
  }
  const ring = g.coordinates[0];
  if (!Array.isArray(ring) || ring.length < 4 || ring.length > 500) return false;
  for (const pt of ring) {
    if (!Array.isArray(pt) || pt.length < 2) return false;
    const [lng, lat] = pt;
    if (
      typeof lng !== 'number' ||
      typeof lat !== 'number' ||
      !Number.isFinite(lng) ||
      !Number.isFinite(lat) ||
      lng < -180 ||
      lng > 180 ||
      lat < -90 ||
      lat > 90
    ) {
      return false;
    }
  }
  return true;
}

function normalizePolygon(polygon: GeoPolygon): GeoPolygon {
  const ring = polygon.coordinates[0].map((pt) => [
    Math.round(pt[0] * 100000) / 100000,
    Math.round(pt[1] * 100000) / 100000,
  ]);
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    ring.push([first[0], first[1]]);
  }
  return { type: 'Polygon', coordinates: [ring] };
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '3mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'TerraScope Earth Observation API' });
  });

  app.get('/api/workspace', async (_req, res) => {
    try {
      const snapshot = await readWorkspace();
      res.json(snapshot);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load workspace',
      });
    }
  });

  app.post('/api/areas', async (req, res) => {
    try {
      const body = req.body as {
        name?: unknown;
        locationLabel?: unknown;
        country?: unknown;
        region?: unknown;
        primarySource?: unknown;
        geometry?: unknown;
        saved?: unknown;
      };

      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name || name.length > 120) {
        res.status(400).json({ error: 'Area name is required (max 120 characters).' });
        return;
      }

      if (!isValidPolygon(body.geometry)) {
        res.status(400).json({ error: 'A valid GeoJSON Polygon boundary is required.' });
        return;
      }

      const geometry = normalizePolygon(body.geometry);
      const areaM2 = areaCalc(geometry);
      const areaKm2 = Math.round((areaM2 / 1_000_000) * 100) / 100;

      if (!Number.isFinite(areaKm2) || areaKm2 < 0.05) {
        res.status(400).json({ error: 'Selected area is too small (minimum 0.05 km²).' });
        return;
      }

      if (areaKm2 > MAX_AREA_KM2) {
        res.status(400).json({
          error: `Selected boundary (${areaKm2.toLocaleString()} km²) exceeds the ${MAX_AREA_KM2.toLocaleString()} km² processing limit.`,
        });
        return;
      }

      const computedBbox = bboxCalc(geometry) as [number, number, number, number];
      const computedCenter = centroidCalc(geometry).geometry.coordinates as [number, number];

      const validSources: SatelliteSource[] = [
        'Sentinel-2 L2A',
        'Landsat 8/9 C2L2',
        'Sentinel-1 SAR',
        'MODIS Terra',
      ];
      const primarySource: SatelliteSource = validSources.includes(
        body.primarySource as SatelliteSource,
      )
        ? (body.primarySource as SatelliteSource)
        : 'Sentinel-2 L2A';

      const newArea: MonitoredArea = {
        id: `area-${crypto.randomUUID().slice(0, 8)}`,
        name,
        locationLabel:
          typeof body.locationLabel === 'string' && body.locationLabel.trim()
            ? body.locationLabel.trim().slice(0, 120)
            : `${computedCenter[1].toFixed(3)}°, ${computedCenter[0].toFixed(3)}°`,
        country:
          typeof body.country === 'string' && body.country.trim()
            ? body.country.trim().slice(0, 80)
            : 'Custom AOI',
        region:
          typeof body.region === 'string' && body.region.trim()
            ? body.region.trim().slice(0, 80)
            : 'User Boundary',
        center: [
          Math.round(computedCenter[0] * 10000) / 10000,
          Math.round(computedCenter[1] * 10000) / 10000,
        ],
        bbox: [
          Math.round(computedBbox[0] * 10000) / 10000,
          Math.round(computedBbox[1] * 10000) / 10000,
          Math.round(computedBbox[2] * 10000) / 10000,
          Math.round(computedBbox[3] * 10000) / 10000,
        ],
        areaKm2,
        maxAreaLimitKm2: MAX_AREA_KM2,
        status: 'active',
        createdAt: new Date().toISOString(),
        lastObservationDate: null,
        lastCloudCoverPct: null,
        primarySource,
        geometry,
        isSampleBaseline: false,
        saved: Boolean(body.saved ?? true),
      };

      await updateWorkspace((draft) => {
        draft.areas.unshift(newArea);
        draft.activity.unshift({
          id: `act-${crypto.randomUUID().slice(0, 8)}`,
          areaId: newArea.id,
          areaName: newArea.name,
          timestamp: new Date().toISOString(),
          type: 'area_created',
          summary: `Added monitored area (${areaKm2.toFixed(1)} km²) via ${primarySource}.`,
        });
        draft.activity = draft.activity.slice(0, 40);
      });

      res.status(201).json(newArea);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to create monitored area',
      });
    }
  });

  app.patch('/api/areas/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const body = req.body as {
        name?: unknown;
        status?: unknown;
        saved?: unknown;
        geometry?: unknown;
      };

      const updated = await updateWorkspace((draft) => {
        const area = draft.areas.find((a) => a.id === id);
        if (!area) return null;

        if (typeof body.name === 'string' && body.name.trim()) {
          area.name = body.name.trim().slice(0, 120);
        }
        if (body.status === 'active' || body.status === 'paused') {
          area.status = body.status;
          draft.activity.unshift({
            id: `act-${crypto.randomUUID().slice(0, 8)}`,
            areaId: area.id,
            areaName: area.name,
            timestamp: new Date().toISOString(),
            type: 'status_change',
            summary: `Monitoring ${body.status === 'active' ? 'resumed' : 'paused'} for ${area.name}.`,
          });
        }
        if (typeof body.saved === 'boolean') {
          area.saved = body.saved;
        }
        if (body.geometry !== undefined) {
          if (!isValidPolygon(body.geometry)) {
            throw new Error('INVALID_POLYGON');
          }
          const normalized = normalizePolygon(body.geometry);
          const areaKm2 = Math.round((areaCalc(normalized) / 1_000_000) * 100) / 100;
          if (areaKm2 > MAX_AREA_KM2 || areaKm2 < 0.05) {
            throw new Error('AREA_BOUNDS');
          }
          const c = centroidCalc(normalized).geometry.coordinates as [number, number];
          const b = bboxCalc(normalized) as [number, number, number, number];
          area.geometry = normalized;
          area.areaKm2 = areaKm2;
          area.center = [Math.round(c[0] * 10000) / 10000, Math.round(c[1] * 10000) / 10000];
          area.bbox = [
            Math.round(b[0] * 10000) / 10000,
            Math.round(b[1] * 10000) / 10000,
            Math.round(b[2] * 10000) / 10000,
            Math.round(b[3] * 10000) / 10000,
          ];
        }
        return area;
      });

      if (!updated) {
        res.status(404).json({ error: 'Monitored area not found.' });
        return;
      }

      res.json(updated);
    } catch (err) {
      if (err instanceof Error && err.message === 'INVALID_POLYGON') {
        res.status(400).json({ error: 'Invalid GeoJSON Polygon boundary.' });
        return;
      }
      if (err instanceof Error && err.message === 'AREA_BOUNDS') {
        res.status(400).json({
          error: `Boundary area must be between 0.05 km² and ${MAX_AREA_KM2.toLocaleString()} km².`,
        });
        return;
      }
      res.status(500).json({ error: 'Failed to update monitored area.' });
    }
  });

  app.delete('/api/areas/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const removed = await updateWorkspace((draft) => {
        const idx = draft.areas.findIndex((a) => a.id === id);
        if (idx === -1) return false;
        const [deleted] = draft.areas.splice(idx, 1);
        draft.anomalies = draft.anomalies.filter((an) => an.areaId !== id);
        draft.observations = draft.observations.filter((ob) => ob.areaId !== id);
        draft.activity.unshift({
          id: `act-${crypto.randomUUID().slice(0, 8)}`,
          areaId: id,
          areaName: deleted.name,
          timestamp: new Date().toISOString(),
          type: 'status_change',
          summary: `Removed ${deleted.name} from monitored workspace.`,
        });
        return true;
      });

      if (!removed) {
        res.status(404).json({ error: 'Monitored area not found.' });
        return;
      }

      res.json({ ok: true, id });
    } catch {
      res.status(500).json({ error: 'Failed to remove monitored area.' });
    }
  });

  app.post('/api/areas/:id/analyze', async (req, res) => {
    try {
      const job = await startSatelliteAnalysisJob(req.params.id);
      res.status(202).json(job);
    } catch (err) {
      res.status(404).json({
        error: err instanceof Error ? err.message : 'Unable to start satellite analysis job.',
      });
    }
  });

  app.get('/api/jobs/:jobId', async (req, res) => {
    try {
      const snapshot = await readWorkspace();
      const job = snapshot.jobs.find((j) => j.id === req.params.jobId);
      if (!job) {
        res.status(404).json({ error: 'Processing job not found.' });
        return;
      }
      res.json(job);
    } catch {
      res.status(500).json({ error: 'Failed to read job status.' });
    }
  });

  app.patch('/api/anomalies/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const body = req.body as {
        status?: unknown;
        fieldVerificationStatus?: unknown;
      };

      if (body.status !== undefined && !VALID_INVESTIGATION_STATUSES.has(body.status as InvestigationStatus)) {
        res.status(400).json({ error: 'Invalid investigation status.' });
        return;
      }
      if (
        body.fieldVerificationStatus !== undefined &&
        !VALID_FIELD_VERIFICATION.has(String(body.fieldVerificationStatus))
      ) {
        res.status(400).json({ error: 'Invalid field verification status.' });
        return;
      }

      const updated = await updateWorkspace((draft) => {
        const anomaly = draft.anomalies.find((a) => a.id === id);
        if (!anomaly) return null;
        if (body.status !== undefined) {
          anomaly.status = body.status as InvestigationStatus;
        }
        if (body.fieldVerificationStatus !== undefined) {
          anomaly.fieldVerificationStatus = body.fieldVerificationStatus as typeof anomaly.fieldVerificationStatus;
        }
        const area = draft.areas.find((ar) => ar.id === anomaly.areaId);
        draft.activity.unshift({
          id: `act-${crypto.randomUUID().slice(0, 8)}`,
          areaId: anomaly.areaId,
          areaName: area?.name ?? anomaly.areaId,
          timestamp: new Date().toISOString(),
          type: 'investigation',
          summary: `Updated ${anomaly.id} status to ${anomaly.status.replace(/_/g, ' ')}.`,
        });
        draft.activity = draft.activity.slice(0, 40);
        return anomaly;
      });

      if (!updated) {
        res.status(404).json({ error: 'Anomaly record not found.' });
        return;
      }

      res.json(updated);
    } catch {
      res.status(500).json({ error: 'Failed to update anomaly record.' });
    }
  });

  app.post('/api/anomalies/:id/notes', async (req, res) => {
    try {
      const { id } = req.params;
      const body = req.body as {
        author?: unknown;
        text?: unknown;
        fieldVerificationResult?: unknown;
      };
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text || text.length > 2000) {
        res.status(400).json({ error: 'Note text is required (max 2000 characters).' });
        return;
      }

      const note = {
        id: `note-${crypto.randomUUID().slice(0, 8)}`,
        author:
          typeof body.author === 'string' && body.author.trim()
            ? body.author.trim().slice(0, 80)
            : 'Marshall N.',
        createdAt: new Date().toISOString(),
        text,
        fieldVerificationResult:
          typeof body.fieldVerificationResult === 'string' && body.fieldVerificationResult.trim()
            ? body.fieldVerificationResult.trim().slice(0, 240)
            : undefined,
      };

      const updated = await updateWorkspace((draft) => {
        const anomaly = draft.anomalies.find((a) => a.id === id);
        if (!anomaly) return null;
        anomaly.notes.unshift(note);
        const area = draft.areas.find((ar) => ar.id === anomaly.areaId);
        draft.activity.unshift({
          id: `act-${crypto.randomUUID().slice(0, 8)}`,
          areaId: anomaly.areaId,
          areaName: area?.name ?? anomaly.areaId,
          timestamp: new Date().toISOString(),
          type: 'investigation',
          summary: `${note.author} logged investigation note on ${anomaly.id}.`,
        });
        draft.activity = draft.activity.slice(0, 40);
        return anomaly;
      });

      if (!updated) {
        res.status(404).json({ error: 'Anomaly record not found.' });
        return;
      }

      res.status(201).json(updated);
    } catch {
      res.status(500).json({ error: 'Failed to save investigation note.' });
    }
  });

  app.post('/api/anomalies/:id/attachments', async (req, res) => {
    try {
      const { id } = req.params;
      const body = req.body as {
        name?: unknown;
        type?: unknown;
        notes?: unknown;
        dataUrl?: unknown;
      };

      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name || name.length > 140) {
        res.status(400).json({ error: 'Attachment filename is required.' });
        return;
      }

      const validTypes = new Set(['photograph', 'document', 'field_log']);
      const attachType = validTypes.has(String(body.type))
        ? (body.type as 'photograph' | 'document' | 'field_log')
        : 'document';

      let safeDataUrl: string | undefined;
      if (typeof body.dataUrl === 'string' && body.dataUrl.length > 0) {
        if (
          body.dataUrl.length <= 2_200_000 &&
          /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(body.dataUrl)
        ) {
          safeDataUrl = body.dataUrl;
        }
      }

      const attachment = {
        id: `att-${crypto.randomUUID().slice(0, 8)}`,
        name,
        type: attachType,
        uploadedAt: new Date().toISOString(),
        notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '',
        dataUrl: safeDataUrl,
      };

      const updated = await updateWorkspace((draft) => {
        const anomaly = draft.anomalies.find((a) => a.id === id);
        if (!anomaly) return null;
        anomaly.attachments.unshift(attachment);
        return anomaly;
      });

      if (!updated) {
        res.status(404).json({ error: 'Anomaly record not found.' });
        return;
      }

      res.status(201).json(updated);
    } catch {
      res.status(500).json({ error: 'Failed to attach supporting evidence.' });
    }
  });

  app.post('/api/stac/search', async (req, res) => {
    try {
      const body = req.body as {
        geometry?: unknown;
        bbox?: unknown;
        collections?: unknown;
        maxCloudCover?: unknown;
        limit?: unknown;
      };

      const bbox =
        Array.isArray(body.bbox) &&
        body.bbox.length === 4 &&
        body.bbox.every((n) => typeof n === 'number' && Number.isFinite(n))
          ? (body.bbox as [number, number, number, number])
          : undefined;

      const geometry = isValidPolygon(body.geometry) ? body.geometry : undefined;
      if (!bbox && !geometry) {
        res.status(400).json({ error: 'Provide either a valid bbox or GeoJSON polygon.' });
        return;
      }

      const collections = Array.isArray(body.collections)
        ? body.collections
            .filter((c): c is string => typeof c === 'string')
            .filter((c) => ['sentinel-2-l2a', 'landsat-c2-l2', 'sentinel-1-grd'].includes(c))
        : undefined;

      const result = await searchStacScenes({
        geometry,
        bbox,
        collections,
        maxCloudCover:
          typeof body.maxCloudCover === 'number'
            ? Math.min(Math.max(body.maxCloudCover, 0), 100)
            : 60,
        limit: typeof body.limit === 'number' ? body.limit : 12,
      });

      res.json(result);
    } catch {
      res.status(500).json({
        ok: false,
        provider: 'Element84 Earth Search STAC v1',
        scenes: [],
        error: 'STAC search error',
      });
    }
  });

  app.get('/api/geocode', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const results = await geocodeQuery(q);
      res.json({ results });
    } catch {
      res.status(500).json({ results: [] });
    }
  });

  app.get('/api/reports/export', async (req, res) => {
    try {
      const areaId = typeof req.query.areaId === 'string' ? req.query.areaId : '';
      const snapshot = await readWorkspace();
      const areaMap = new Map(snapshot.areas.map((a) => [a.id, a]));
      const rows = areaId
        ? snapshot.anomalies.filter((a) => a.areaId === areaId)
        : snapshot.anomalies;

      const headers = [
        'Anomaly ID',
        'Monitored Area',
        'Category',
        'Subcategory',
        'Severity',
        'Investigation Status',
        'Field Verification',
        'Coordinates (Lng, Lat)',
        'Detected At',
        'Previous Observation',
        'Latest Observation',
        'Satellite Source',
        'Confidence (%)',
        'Affected Area (ha)',
        'Affected River (km)',
        'Data Basis',
        'Description',
      ];

      const csvLines = [
        headers.map(escapeCsvCell).join(','),
        ...rows.map((r) =>
          [
            r.id,
            areaMap.get(r.areaId)?.name ?? r.areaId,
            r.category,
            r.subCategory,
            r.severity,
            r.status,
            r.fieldVerificationStatus,
            `${r.coordinates[0]}, ${r.coordinates[1]}`,
            r.detectedAt,
            `${r.previousObservationDate} (${r.previousObservationSceneId})`,
            `${r.latestObservationDate} (${r.latestObservationSceneId})`,
            r.satelliteSource,
            r.confidencePct,
            r.affectedAreaHa ?? '',
            r.affectedRiverKm ?? '',
            r.isSampleIndicator ? 'Sample Baseline Indicator (Unverified)' : 'STAC Observation',
            r.description,
          ]
            .map(escapeCsvCell)
            .join(','),
        ),
      ];

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="terrascope-environmental-report-${new Date().toISOString().slice(0, 10)}.csv"`,
      );
      res.send(csvLines.join('\n'));
    } catch {
      res.status(500).json({ error: 'Failed to export report.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`TerraScope server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TerraScope server:', err);
  process.exit(1);
});
