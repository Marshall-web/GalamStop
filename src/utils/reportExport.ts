import { jsPDF } from 'jspdf';
import type { AnomalyRecord, MonitoredArea } from '../types/terrascope';
import {
  LAND_SUBCATEGORY_LABELS,
  RIVER_SUBCATEGORY_LABELS,
  STATUS_LABELS,
} from '../types/terrascope';

export function getSubCategoryLabel(anomaly: AnomalyRecord): string {
  if (anomaly.category === 'land') {
    return (
      LAND_SUBCATEGORY_LABELS[anomaly.subCategory as keyof typeof LAND_SUBCATEGORY_LABELS] ??
      anomaly.subCategory
    );
  }
  return (
    RIVER_SUBCATEGORY_LABELS[anomaly.subCategory as keyof typeof RIVER_SUBCATEGORY_LABELS] ??
    anomaly.subCategory
  );
}

export function exportAnomalyPdf(anomaly: AnomalyRecord, area?: MonitoredArea): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;
  const pageWidth = doc.internal.pageSize.getWidth();
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const addWrappedText = (text: string, size = 10, color: [number, number, number] = [30, 35, 32], bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of lines) {
      if (y > 760) {
        doc.addPage();
        y = 52;
      }
      doc.text(line, margin, y);
      y += size * 1.45;
    }
  };

  // Header band
  doc.setFillColor(8, 11, 9);
  doc.rect(0, 0, pageWidth, 84, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(245, 239, 226);
  doc.text('TERRASCOPE', margin, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(167, 214, 109);
  doc.text('ENVIRONMENTAL INTELLIGENCE & SATELLITE INVESTIGATION RECORD', margin, 56);
  doc.setTextColor(155, 166, 155);
  doc.text(`Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, pageWidth - margin, 56, {
    align: 'right',
  });

  y = 116;
  addWrappedText(`${anomaly.id} — ${anomaly.title}`, 15, [17, 23, 19], true);
  y += 4;
  addWrappedText(
    `Monitored Area: ${area?.name ?? anomaly.areaId} (${area?.locationLabel ?? 'Unknown Location'})`,
    10,
    [70, 80, 74],
  );
  addWrappedText(
    `Classification: ${anomaly.category.toUpperCase()} MONITORING · ${getSubCategoryLabel(anomaly)}`,
    10,
    [70, 80, 74],
  );
  addWrappedText(
    `Severity: ${anomaly.severity.toUpperCase()} · Status: ${STATUS_LABELS[anomaly.status]} · Field Verification: ${anomaly.fieldVerificationStatus.replace(/_/g, ' ')}`,
    10,
    [70, 80, 74],
  );
  addWrappedText(
    `Data Basis: ${anomaly.isSampleIndicator ? 'Sample Baseline Indicator (Requires Field Verification)' : 'STAC Satellite Observation'}`,
    9,
    [130, 90, 30],
    true,
  );

  y += 12;
  doc.setDrawColor(210, 214, 210);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  addWrappedText('Geospatial & Satellite Metadata', 12, [17, 23, 19], true);
  y += 4;
  addWrappedText(`Coordinates (Lng, Lat): ${anomaly.coordinates[0].toFixed(5)}, ${anomaly.coordinates[1].toFixed(5)}`, 10);
  addWrappedText(
    `First Observed: ${anomaly.firstObservedAt}   |   Last Observed: ${anomaly.lastObservedAt}   |   Detected: ${anomaly.detectedAt.slice(0, 10)}`,
    10,
  );
  addWrappedText(
    `Measurable Extent: ${anomaly.affectedAreaHa ? `${anomaly.affectedAreaHa} ha` : 'N/A'}${anomaly.affectedRiverKm ? ` · ${anomaly.affectedRiverKm} river km` : ''}`,
    10,
  );
  addWrappedText(
    `Detection Confidence: ${anomaly.confidencePct}% · Method: ${anomaly.detectionMethod}`,
    10,
  );
  addWrappedText(
    `Primary Sensor: ${anomaly.satelliteSource} · Cloud Cover: ${anomaly.cloudCoverPct}% (${anomaly.imageQuality})`,
    10,
  );

  y += 10;
  addWrappedText('Before / After Observation References', 12, [17, 23, 19], true);
  y += 4;
  addWrappedText(`Previous Baseline: ${anomaly.previousObservationDate} · Scene ${anomaly.previousObservationSceneId}`, 9.5);
  addWrappedText(`Latest Observation: ${anomaly.latestObservationDate} · Scene ${anomaly.latestObservationSceneId}`, 9.5);

  y += 10;
  addWrappedText('Observed Environmental Change', 12, [17, 23, 19], true);
  y += 4;
  addWrappedText(anomaly.description, 10);
  y += 4;
  addWrappedText(`Supporting Spectral Evidence: ${anomaly.supportingEvidence}`, 9.5, [60, 70, 64]);

  y += 10;
  addWrappedText(`Investigation Notes (${anomaly.notes.length})`, 12, [17, 23, 19], true);
  y += 4;
  if (anomaly.notes.length === 0) {
    addWrappedText('No investigator field notes recorded yet.', 9.5, [100, 108, 102]);
  } else {
    for (const note of anomaly.notes) {
      addWrappedText(
        `[${note.createdAt.slice(0, 10)}] ${note.author}: ${note.text}${note.fieldVerificationResult ? ` (Field result: ${note.fieldVerificationResult})` : ''}`,
        9.5,
      );
      y += 2;
    }
  }

  y += 14;
  doc.setDrawColor(210, 214, 210);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;
  addWrappedText(
    'Scientific Interpretation Notice: Satellite remote-sensing detections identify spectral, structural, or hydrological anomalies requiring ground-truth verification. A high confidence score does not independently prove illegal activity or chemical contamination.',
    8.5,
    [100, 105, 100],
  );

  doc.save(`${anomaly.id}-investigation-report.pdf`);
}

export function triggerCsvDownload(areaId?: string): void {
  const url = areaId
    ? `/api/reports/export?areaId=${encodeURIComponent(areaId)}`
    : '/api/reports/export';
  const link = document.createElement('a');
  link.href = url;
  link.download = `terrascope-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
