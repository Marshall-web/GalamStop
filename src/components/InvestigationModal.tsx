import {
  CheckCircle2,
  Download,
  FileText,
  GitCompare,
  ImagePlus,
  Send,
  X,
} from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import type {
  AnomalyRecord,
  InvestigationStatus,
  MonitoredArea,
} from '../types/terrascope';
import { STATUS_LABELS } from '../types/terrascope';
import { exportAnomalyPdf, getSubCategoryLabel, triggerCsvDownload } from '../utils/reportExport';
import { HistoricalComparisonView } from './HistoricalComparisonView';

interface InvestigationModalProps {
  anomaly: AnomalyRecord | null;
  area: MonitoredArea | null;
  initialTab?: 'evidence' | 'compare' | 'notes';
  onClose: () => void;
  onUpdateStatus: (
    anomalyId: string,
    patch: {
      status?: InvestigationStatus;
      fieldVerificationStatus?: AnomalyRecord['fieldVerificationStatus'];
    },
  ) => Promise<void>;
  onAddNote: (
    anomalyId: string,
    payload: { text: string; fieldVerificationResult?: string },
  ) => Promise<void>;
  onAddAttachment: (
    anomalyId: string,
    payload: { name: string; type: 'photograph' | 'document' | 'field_log'; notes: string; dataUrl?: string },
  ) => Promise<void>;
}

export function InvestigationModal({
  anomaly,
  area,
  initialTab = 'evidence',
  onClose,
  onUpdateStatus,
  onAddNote,
  onAddAttachment,
}: InvestigationModalProps) {
  const [tab, setTab] = useState<'evidence' | 'compare' | 'notes'>(initialTab);
  const [noteText, setNoteText] = useState('');
  const [fieldResult, setFieldResult] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);

  const [attachNotes, setAttachNotes] = useState('');
  const [attachError, setAttachError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleSaveNote = async () => {
    if (!anomaly || !noteText.trim()) return;
    setSubmittingNote(true);
    try {
      await onAddNote(anomaly.id, {
        text: noteText.trim(),
        fieldVerificationResult: fieldResult.trim() || undefined,
      });
      setNoteText('');
      setFieldResult('');
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!anomaly) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachError(null);

    if (file.size > 1_500_000) {
      setAttachError('File must be under 1.5 MB.');
      return;
    }

    setUploading(true);
    try {
      const isImage = /^image\/(png|jpeg|jpg|webp)$/i.test(file.type);
      let dataUrl: string | undefined;
      if (isImage) {
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Failed to read image'));
          reader.readAsDataURL(file);
        });
      }

      await onAddAttachment(anomaly.id, {
        name: file.name,
        type: isImage ? 'photograph' : 'document',
        notes: attachNotes.trim() || 'Uploaded field evidence',
        dataUrl,
      });
      setAttachNotes('');
    } catch {
      setAttachError('Failed to attach supporting evidence.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={anomaly ? `Investigation ${anomaly.id}` : 'Historical Satellite Comparison'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080B09]/80 p-3 sm:p-6 backdrop-blur-md"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-xl border border-[#F5EFE2]/16 bg-[#111713] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F5EFE2]/10 px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.12em] text-[#9BA69B]">
              <span className="font-mono-tech text-[#A7D66D]">
                {anomaly ? anomaly.id : area?.name ?? 'Comparison'}
              </span>
              {anomaly && (
                <>
                  <span>·</span>
                  <span>{getSubCategoryLabel(anomaly)}</span>
                  <span>·</span>
                  <span>{anomaly.confidencePct}% Confidence</span>
                </>
              )}
            </div>
            <h2 className="mt-1 text-base sm:text-lg font-semibold text-[#F5EFE2]">
              {anomaly ? anomaly.title : `Historical Satellite Comparison — ${area?.name ?? 'Earth Observation'}`}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {anomaly && (
              <>
                <button
                  type="button"
                  onClick={() => exportAnomalyPdf(anomaly, area ?? undefined)}
                  className="flex items-center gap-1.5 rounded border border-[#F5EFE2]/18 px-3 py-1.5 text-xs font-medium text-[#F5EFE2] hover:border-[#A7D66D]/60 hover:text-[#A7D66D] transition-colors"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Export PDF
                </button>
                <button
                  type="button"
                  onClick={() => triggerCsvDownload(anomaly.areaId)}
                  className="hidden sm:flex items-center gap-1.5 rounded border border-[#F5EFE2]/18 px-3 py-1.5 text-xs font-medium text-[#F5EFE2] hover:border-[#A7D66D]/60 hover:text-[#A7D66D] transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-[#9BA69B] hover:bg-[#F5EFE2]/10 hover:text-[#F5EFE2]"
              aria-label="Close investigation modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation tabs when an anomaly is loaded */}
        {anomaly && (
          <div className="flex items-center gap-6 border-b border-[#F5EFE2]/10 px-5 text-xs">
            {(
              [
                { id: 'evidence', label: 'Satellite Evidence & Indices' },
                { id: 'compare', label: 'Historical Comparison' },
                {
                  id: 'notes',
                  label: `Investigation Log (${anomaly.notes.length + anomaly.attachments.length})`,
                },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative py-3 font-medium transition-colors ${
                  tab === t.id ? 'text-[#F5EFE2]' : 'text-[#9BA69B] hover:text-[#F5EFE2]'
                }`}
              >
                {t.label}
                {tab === t.id && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#A7D66D]" />
                )}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="ts-scroll flex-1 overflow-y-auto p-5">
          {(!anomaly || tab === 'compare') && (
            <HistoricalComparisonView area={area} anomaly={anomaly} />
          )}

          {anomaly && tab === 'evidence' && (
            <div className="space-y-5">
              {/* Status & Verification workflow */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-[#F5EFE2]/12 bg-[#080B09]/55 p-4">
                <label className="block text-xs text-[#9BA69B]">
                  Investigation Status
                  <select
                    value={anomaly.status}
                    onChange={(e) =>
                      void onUpdateStatus(anomaly.id, {
                        status: e.target.value as InvestigationStatus,
                      })
                    }
                    className="mt-1.5 w-full rounded border border-[#F5EFE2]/15 bg-[#111713] px-3 py-2 text-xs text-[#F5EFE2] focus:border-[#A7D66D] focus:outline-none"
                  >
                    {Object.entries(STATUS_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs text-[#9BA69B]">
                  Field Verification State
                  <select
                    value={anomaly.fieldVerificationStatus}
                    onChange={(e) =>
                      void onUpdateStatus(anomaly.id, {
                        fieldVerificationStatus: e.target.value as AnomalyRecord['fieldVerificationStatus'],
                      })
                    }
                    className="mt-1.5 w-full rounded border border-[#F5EFE2]/15 bg-[#111713] px-3 py-2 text-xs text-[#F5EFE2] focus:border-[#A7D66D] focus:outline-none"
                  >
                    <option value="unverified">Unverified (Remote Detection Only)</option>
                    <option value="scheduled">Field Team Scheduled</option>
                    <option value="verified_on_ground">Verified on Ground</option>
                    <option value="inconclusive">Inconclusive</option>
                  </select>
                </label>
              </div>

              {/* Spectral deltas & Technical Metadata */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-[#F5EFE2]/12 bg-[#080B09]/55 p-4 space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9BA69B]">
                    Observed Change & Detection Method
                  </p>
                  <p className="text-xs leading-relaxed text-[#F5EFE2]/90">{anomaly.description}</p>
                  <p className="border-t border-[#F5EFE2]/8 pt-2 text-xs text-[#9BA69B]">
                    <strong className="text-[#F5EFE2]">Supporting Evidence:</strong>{' '}
                    {anomaly.supportingEvidence}
                  </p>
                  <p className="text-[11px] text-[#9BA69B]">
                    Method: <span className="text-[#F5EFE2]">{anomaly.detectionMethod}</span>
                  </p>
                </div>

                <div className="rounded-lg border border-[#F5EFE2]/12 bg-[#080B09]/55 p-4 space-y-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9BA69B]">
                    Spectral Index Deltas
                  </p>
                  <div className="grid grid-cols-2 gap-3 font-mono-tech text-xs">
                    {anomaly.spectralDelta.ndviDelta !== undefined && (
                      <div className="rounded bg-[#111713] p-2.5">
                        <p className="text-[10px] text-[#9BA69B]">NDVI Delta (Vegetation)</p>
                        <p className="mt-1 text-sm font-semibold text-[#D96B62]">
                          {anomaly.spectralDelta.ndviDelta > 0 ? '+' : ''}
                          {anomaly.spectralDelta.ndviDelta.toFixed(2)}
                        </p>
                      </div>
                    )}
                    {anomaly.spectralDelta.ndwiDelta !== undefined && (
                      <div className="rounded bg-[#111713] p-2.5">
                        <p className="text-[10px] text-[#9BA69B]">NDWI Delta (Water)</p>
                        <p className="mt-1 text-sm font-semibold text-[#6BA4D9]">
                          {anomaly.spectralDelta.ndwiDelta > 0 ? '+' : ''}
                          {anomaly.spectralDelta.ndwiDelta.toFixed(2)}
                        </p>
                      </div>
                    )}
                    {anomaly.spectralDelta.mndwiDelta !== undefined && (
                      <div className="rounded bg-[#111713] p-2.5">
                        <p className="text-[10px] text-[#9BA69B]">MNDWI Delta (Open Water)</p>
                        <p className="mt-1 text-sm font-semibold text-[#6BA4D9]">
                          {anomaly.spectralDelta.mndwiDelta > 0 ? '+' : ''}
                          {anomaly.spectralDelta.mndwiDelta.toFixed(2)}
                        </p>
                      </div>
                    )}
                    {anomaly.spectralDelta.ndbiDelta !== undefined && (
                      <div className="rounded bg-[#111713] p-2.5">
                        <p className="text-[10px] text-[#9BA69B]">NDBI Delta (Bare Soil/Built)</p>
                        <p className="mt-1 text-sm font-semibold text-[#E7AD4B]">
                          {anomaly.spectralDelta.ndbiDelta > 0 ? '+' : ''}
                          {anomaly.spectralDelta.ndbiDelta.toFixed(2)}
                        </p>
                      </div>
                    )}
                    {anomaly.spectralDelta.turbidityProxyDelta !== undefined && (
                      <div className="rounded bg-[#111713] p-2.5">
                        <p className="text-[10px] text-[#9BA69B]">Turbidity Reflectance Proxy</p>
                        <p className="mt-1 text-sm font-semibold text-[#E7AD4B]">
                          +{anomaly.spectralDelta.turbidityProxyDelta.toFixed(2)}
                        </p>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setTab('compare')}
                    className="flex w-full items-center justify-center gap-2 rounded border border-[#A7D66D]/45 bg-[#A7D66D]/10 py-2 text-xs font-semibold text-[#A7D66D] hover:bg-[#A7D66D]/20 transition-colors"
                  >
                    <GitCompare className="h-3.5 w-3.5" />
                    Inspect Before / After Satellite Slider
                  </button>
                </div>
              </div>
            </div>
          )}

          {anomaly && tab === 'notes' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Left: Notes + New Note Form */}
              <div className="space-y-3">
                <div className="rounded-lg border border-[#F5EFE2]/12 bg-[#080B09]/55 p-4 space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9BA69B]">
                    Record Investigation Note
                  </p>
                  <textarea
                    rows={3}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Document visual interpretation, hydrology context, or field findings..."
                    className="w-full rounded border border-[#F5EFE2]/15 bg-[#111713] p-2.5 text-xs text-[#F5EFE2] placeholder-[#9BA69B]/60 focus:border-[#A7D66D] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={fieldResult}
                    onChange={(e) => setFieldResult(e.target.value)}
                    placeholder="Optional field verification result (e.g. Turbidity 48 NTU)"
                    className="w-full rounded border border-[#F5EFE2]/15 bg-[#111713] px-2.5 py-2 text-xs text-[#F5EFE2] placeholder-[#9BA69B]/60 focus:border-[#A7D66D] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveNote}
                    disabled={submittingNote || !noteText.trim()}
                    className="flex items-center justify-center gap-1.5 rounded bg-[#A7D66D] px-4 py-2 text-xs font-semibold text-[#080B09] hover:opacity-90 disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submittingNote ? 'Saving...' : 'Save Investigation Note'}
                  </button>
                </div>

                <div className="space-y-2">
                  {anomaly.notes.length === 0 ? (
                    <p className="text-xs text-[#9BA69B]">No notes recorded for this anomaly yet.</p>
                  ) : (
                    anomaly.notes.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-md border border-[#F5EFE2]/10 bg-[#080B09]/45 p-3"
                      >
                        <div className="flex items-center justify-between text-[11px] text-[#9BA69B]">
                          <span className="font-semibold text-[#F5EFE2]">{n.author}</span>
                          <span className="font-mono-tech">{n.createdAt.slice(0, 16).replace('T', ' ')}</span>
                        </div>
                        <p className="mt-1.5 text-xs text-[#F5EFE2]/90 leading-relaxed">{n.text}</p>
                        {n.fieldVerificationResult && (
                          <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#A7D66D]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Field result: {n.fieldVerificationResult}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Right: Supporting Attachments */}
              <div className="space-y-3">
                <div className="rounded-lg border border-[#F5EFE2]/12 bg-[#080B09]/55 p-4 space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9BA69B]">
                    Attach Field Photographs or Documents
                  </p>
                  <input
                    type="text"
                    value={attachNotes}
                    onChange={(e) => setAttachNotes(e.target.value)}
                    placeholder="Caption or GPS context for attachment..."
                    className="w-full rounded border border-[#F5EFE2]/15 bg-[#111713] px-2.5 py-2 text-xs text-[#F5EFE2] placeholder-[#9BA69B]/60 focus:border-[#A7D66D] focus:outline-none"
                  />
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded border border-dashed border-[#F5EFE2]/25 bg-[#111713]/70 py-3 text-xs text-[#F5EFE2] hover:border-[#A7D66D]/60">
                    <ImagePlus className="h-4 w-4 text-[#A7D66D]" />
                    <span>{uploading ? 'Attaching...' : 'Select Photo or Field Document (max 1.5 MB)'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,.pdf,.csv,.txt"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  {attachError && <p className="text-[11px] text-[#D96B62]">{attachError}</p>}
                </div>

                <div className="space-y-2">
                  {anomaly.attachments.length === 0 ? (
                    <p className="text-xs text-[#9BA69B]">No supporting photographs or documents attached.</p>
                  ) : (
                    anomaly.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-start gap-3 rounded-md border border-[#F5EFE2]/10 bg-[#080B09]/45 p-3"
                      >
                        {att.dataUrl && (
                          <img
                            src={att.dataUrl}
                            alt={att.name}
                            className="h-14 w-14 shrink-0 rounded object-cover"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#F5EFE2]">{att.name}</p>
                          <p className="text-[11px] text-[#9BA69B]">{att.notes}</p>
                          <p className="mt-1 font-mono-tech text-[10px] text-[#9BA69B]/80">
                            {att.type} · {att.uploadedAt.slice(0, 10)}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
