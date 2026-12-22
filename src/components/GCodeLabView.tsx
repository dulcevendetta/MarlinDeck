import React, { useRef, useState } from 'react';
import { Upload, Play, RefreshCw, FileCode2 } from 'lucide-react';
import type { ParsedGCode } from '../types/printer';
import { formatDuration } from '../engine/gcodeParser';

interface GCodeLabViewProps {
  gcode: ParsedGCode | null;
  samples: Array<{ id: string; name: string; description: string }>;
  selectedSampleId: string;
  onSelectSample: (id: string) => void;
  onUploadFile: (file: File) => void;
  onApplyRawGCode: (name: string, raw: string) => void;
  onInspectLayerAndJump: (layer: number) => void;
  onStartPrint: () => void;
}

export const GCodeLabView: React.FC<GCodeLabViewProps> = ({
  gcode,
  samples,
  selectedSampleId,
  onSelectSample,
  onUploadFile,
  onApplyRawGCode,
  onInspectLayerAndJump,
  onStartPrint,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [editorText, setEditorText] = useState<string>('');
  const [editing, setEditing] = useState(false);

  const openEditor = () => {
    setEditorText(gcode?.source ?? '');
    setEditing(true);
  };

  const applyEdit = () => {
    onApplyRawGCode(gcode?.name ?? 'Custom_Script.gcode', editorText);
    setEditing(false);
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-4 lg:grid-cols-[310px_1fr]">
      {/* Left: Samples, Dropzone, and Parsed Metrics */}
      <aside className="flex flex-col gap-3 overflow-y-auto">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) onUploadFile(f);
          }}
          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#323C4A] bg-[#12161C] p-5 text-center"
        >
          <Upload className="h-6 w-6 text-amber-400" />
          <p className="mt-2 font-display text-sm font-semibold text-white">Drop G-Code File</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Supports .gcode, .gco, .gc, .nc</p>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="mt-3 rounded-lg bg-[#1E2430] px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-[#2A3242]"
          >
            Browse Computer
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".gcode,.gco,.gc,.nc,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadFile(f);
              e.target.value = '';
            }}
          />
        </div>

        {/* Parsed Summary Stats */}
        {gcode && (
          <div className="rounded-xl border border-[#252C37] bg-[#12161C] p-4">
            <h3 className="font-display text-sm font-semibold text-white">File Analysis</h3>
            <p className="mt-0.5 truncate font-mono text-[11px] text-amber-400">{gcode.name}</p>

            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-400">Layers</dt>
                <dd className="font-mono text-white tabular-nums">{gcode.totalLayers}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Est. Print Time</dt>
                <dd className="font-mono text-white tabular-nums">
                  {formatDuration(gcode.estimatedSeconds)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Filament Used</dt>
                <dd className="font-mono text-white tabular-nums">
                  {gcode.filamentMm.toFixed(1)} mm ({gcode.filamentGrams.toFixed(1)} g)
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Lines / Extrudes</dt>
                <dd className="font-mono text-white tabular-nums">
                  {gcode.stats.totalLines.toLocaleString()} / {gcode.stats.extrudeMoves.toLocaleString()}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">X Bounds</dt>
                <dd className="font-mono text-slate-300 tabular-nums">
                  {gcode.bounds.minX}–{gcode.bounds.maxX} mm
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Y Bounds</dt>
                <dd className="font-mono text-slate-300 tabular-nums">
                  {gcode.bounds.minY}–{gcode.bounds.maxY} mm
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Z Height</dt>
                <dd className="font-mono text-slate-300 tabular-nums">{gcode.bounds.maxZ} mm</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={onStartPrint}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-amber-400"
            >
              <Play className="h-3.5 w-3.5" />
              Open in 3D & Stream Print
            </button>
          </div>
        )}

        {/* Built-in Samples */}
        <div className="rounded-xl border border-[#252C37] bg-[#12161C] p-3">
          <h3 className="mb-2 px-1 font-display text-xs font-semibold text-slate-400">
            Calibration Samples
          </h3>
          <div className="space-y-1.5">
            {samples.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectSample(s.id)}
                className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                  selectedSampleId === s.id
                    ? 'border-amber-500/40 bg-amber-500/10'
                    : 'border-[#1E2430] bg-[#0E1116] hover:bg-[#171C24]'
                }`}
              >
                <p className="truncate font-mono text-xs font-medium text-white">{s.name}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">{s.description}</p>
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Right: Layer Breakdown & Source Editor */}
      <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-[#252C37] bg-[#12161C]">
        <div className="flex items-center justify-between gap-2 border-b border-[#1E2430] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <FileCode2 className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-sm font-semibold text-white">G-Code Source & Layers</h2>
          </div>
          {editing ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-md px-2.5 py-1 text-xs text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={applyEdit}
                className="flex items-center gap-1 rounded-md bg-amber-500 px-3 py-1 text-xs font-semibold text-[#0B0D10] hover:bg-amber-400"
              >
                <RefreshCw className="h-3 w-3" />
                Re-parse & Visualize
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={openEditor}
              className="rounded-md border border-[#323C4A] bg-[#171C24] px-3 py-1 text-xs font-medium text-slate-200 hover:bg-[#1E2430]"
            >
              Edit Raw G-Code
            </button>
          )}
        </div>

        {editing ? (
          <textarea
            value={editorText}
            onChange={(e) => setEditorText(e.target.value)}
            spellCheck={false}
            className="flex-1 resize-none bg-[#0A0C10] p-4 font-mono text-xs leading-relaxed text-slate-200 focus:outline-none"
          />
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-[#1E2430] md:grid-cols-[200px_1fr] md:divide-x md:divide-y-0">
            {/* Layer jump list */}
            <div className="overflow-y-auto bg-[#0E1116] p-2">
              <p className="mb-1.5 px-2 text-[11px] font-medium text-slate-500">Jump to Layer</p>
              {gcode?.layers.map((l) => (
                <button
                  key={l.layer}
                  type="button"
                  onClick={() => onInspectLayerAndJump(l.layer)}
                  className="flex w-full items-center justify-between rounded px-2 py-1 font-mono text-[11px] text-slate-300 hover:bg-[#171C24] hover:text-amber-300"
                >
                  <span>Layer {l.layer + 1}</span>
                  <span className="text-slate-500 tabular-nums">{l.z.toFixed(2)}mm</span>
                </button>
              ))}
            </div>

            {/* Source preview (first 400 lines for snappy DOM) */}
            <div className="overflow-y-auto bg-[#0A0C10] p-3 font-mono text-[11.5px] leading-relaxed">
              {gcode?.lines.slice(0, 450).map((line, i) => {
                const isComment = line.trim().startsWith(';');
                return (
                  <div key={i} className="flex gap-3 hover:bg-[#141820]">
                    <span className="w-9 shrink-0 select-none text-right text-slate-600 tabular-nums">
                      {i + 1}
                    </span>
                    <span className={isComment ? 'text-slate-500' : 'text-slate-200'}>
                      {line || ' '}
                    </span>
                  </div>
                );
              })}
              {gcode && gcode.lines.length > 450 && (
                <p className="mt-3 px-12 text-[11px] text-slate-500">
                  Showing first 450 of {gcode.lines.length.toLocaleString()} lines. Click “Edit Raw G-Code” to modify the full file.
                </p>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
