import React, { useRef, useState } from 'react';
import { Play, Plus, Trash2, Copy, Download, Upload, Pin } from 'lucide-react';
import type { MacroButton } from '../types/printer';

interface MacrosStudioViewProps {
  macros: MacroButton[];
  onSaveMacros: (macros: MacroButton[]) => void;
  onRunMacro: (macro: MacroButton) => void;
}

const COLORS: Array<{ id: MacroButton['color']; label: string; dot: string }> = [
  { id: 'amber', label: 'Amber', dot: 'bg-amber-400' },
  { id: 'cyan', label: 'Steel Cyan', dot: 'bg-sky-400' },
  { id: 'emerald', label: 'Emerald', dot: 'bg-emerald-400' },
  { id: 'rose', label: 'Crimson', dot: 'bg-rose-400' },
  { id: 'slate', label: 'Neutral', dot: 'bg-slate-400' },
];

export const MacrosStudioView: React.FC<MacrosStudioViewProps> = ({
  macros,
  onSaveMacros,
  onRunMacro,
}) => {
  const [selectedId, setSelectedId] = useState<string>(macros[0]?.id ?? '');
  const importRef = useRef<HTMLInputElement | null>(null);

  const active = macros.find((m) => m.id === selectedId) ?? macros[0] ?? null;

  const updateActive = (patch: Partial<MacroButton>) => {
    if (!active) return;
    onSaveMacros(macros.map((m) => (m.id === active.id ? { ...m, ...patch } : m)));
  };

  const addMacro = () => {
    const newMacro: MacroButton = {
      id: `macro-${Date.now()}`,
      name: 'New Macro',
      category: 'Custom',
      gcode: 'M117 Running Custom Macro\nG28',
      color: 'amber',
      pinToCockpit: true,
      description: '',
    };
    onSaveMacros([...macros, newMacro]);
    setSelectedId(newMacro.id);
  };

  const duplicateActive = () => {
    if (!active) return;
    const copy: MacroButton = {
      ...active,
      id: `macro-${Date.now()}`,
      name: `${active.name} (Copy)`,
    };
    onSaveMacros([...macros, copy]);
    setSelectedId(copy.id);
  };

  const deleteActive = () => {
    if (!active) return;
    const next = macros.filter((m) => m.id !== active.id);
    onSaveMacros(next);
    setSelectedId(next[0]?.id ?? '');
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(macros, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'marlindeck-macros.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      if (Array.isArray(parsed)) {
        onSaveMacros(parsed);
        if (parsed[0]?.id) setSelectedId(parsed[0].id);
      }
    } catch {
      // ignore invalid file
    }
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
      {/* Macro List */}
      <aside className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-[#252C37] bg-[#12161C]">
        <div className="flex items-center justify-between gap-2 border-b border-[#1E2430] p-3">
          <h2 className="font-display text-sm font-semibold text-white">
            Macros ({macros.length})
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={exportJson}
              className="rounded p-1.5 text-slate-400 hover:bg-[#1E2430] hover:text-white"
              title="Export macros JSON"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="rounded p-1.5 text-slate-400 hover:bg-[#1E2430] hover:text-white"
              title="Import macros JSON"
            >
              <Upload className="h-3.5 w-3.5" />
            </button>
            <input
              ref={importRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImport(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={addMacro}
              className="flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-xs font-semibold text-[#0B0D10] hover:bg-amber-400"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </button>
          </div>
        </div>

        <div className="flex-1 divide-y divide-[#1A2029] overflow-y-auto">
          {macros.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedId(m.id)}
              className={`flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors ${
                active?.id === m.id ? 'bg-[#19202B]' : 'hover:bg-[#151A22]'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      COLORS.find((c) => c.id === m.color)?.dot ?? 'bg-slate-400'
                    }`}
                  />
                  <span className="truncate text-xs font-medium text-white">{m.name}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {m.category} · {m.gcode.split('\n').filter(Boolean).length} cmds
                  {m.pinToCockpit ? ' · Pinned' : ''}
                </p>
              </div>
              {m.shortcut && (
                <span className="font-mono text-[10px] text-slate-500 shrink-0">
                  [{m.shortcut}]
                </span>
              )}
            </button>
          ))}
        </div>
      </aside>

      {/* Editor */}
      <section className="flex flex-col gap-4 overflow-y-auto rounded-xl border border-[#252C37] bg-[#12161C] p-5">
        {!active ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center text-slate-400">
            <p className="text-sm">No macro selected.</p>
            <button
              type="button"
              onClick={addMacro}
              className="mt-3 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-[#0B0D10]"
            >
              Create First Macro
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2430] pb-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">{active.name}</h3>
                <p className="text-xs text-slate-400">
                  Saved automatically in browser storage · supports template vars{' '}
                  <span className="font-mono text-amber-300">
                    {'{x}'} {'{y}'} {'{z}'} {'{hotend}'} {'{bed}'}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onRunMacro(active)}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-[#0B0D10] hover:bg-amber-400"
                >
                  <Play className="h-3.5 w-3.5" />
                  Run Macro
                </button>
                <button
                  type="button"
                  onClick={duplicateActive}
                  className="rounded-lg border border-[#323C4A] bg-[#171C24] p-1.5 text-slate-300 hover:bg-[#1E2430]"
                  title="Duplicate macro"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={deleteActive}
                  className="rounded-lg border border-[#323C4A] bg-[#171C24] p-1.5 text-rose-400 hover:bg-rose-500/20"
                  title="Delete macro"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="text-[11px] font-medium text-slate-400">Button Label</label>
                <input
                  type="text"
                  value={active.name}
                  onChange={(e) => updateActive({ name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-3 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-400">Category</label>
                <input
                  type="text"
                  value={active.category}
                  onChange={(e) => updateActive({ category: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-3 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-400">Shortcut Tag</label>
                <input
                  type="text"
                  maxLength={6}
                  value={active.shortcut ?? ''}
                  onChange={(e) => updateActive({ shortcut: e.target.value })}
                  placeholder="e.g. 5 or F8"
                  className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-3 py-1.5 font-mono text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-medium text-slate-400">Description</label>
              <input
                type="text"
                value={active.description ?? ''}
                onChange={(e) => updateActive({ description: e.target.value })}
                placeholder="Brief note displayed on hover"
                className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-3 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-slate-400">Color</span>
                <div className="flex items-center gap-1.5">
                  {COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => updateActive({ color: c.id })}
                      className={`h-6 w-6 rounded-full border-2 transition-transform ${c.dot} ${
                        active.color === c.id ? 'scale-110 border-white' : 'border-transparent opacity-60 hover:opacity-100'
                      }`}
                      title={c.label}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs">
                <label className="flex cursor-pointer items-center gap-2 text-slate-300">
                  <input
                    type="checkbox"
                    checked={active.pinToCockpit}
                    onChange={(e) => updateActive({ pinToCockpit: e.target.checked })}
                    className="h-4 w-4 accent-amber-500"
                  />
                  <Pin className="h-3.5 w-3.5 text-amber-400" />
                  Pin to Control View
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-slate-300">
                  <input
                    type="checkbox"
                    checked={Boolean(active.confirmBeforeRun)}
                    onChange={(e) => updateActive({ confirmBeforeRun: e.target.checked })}
                    className="h-4 w-4 accent-amber-500"
                  />
                  Confirm before run
                </label>
              </div>
            </div>

            <div className="flex min-h-[200px] flex-1 flex-col">
              <label className="mb-1 text-[11px] font-medium text-slate-400">
                G-Code Sequence (one command per line)
              </label>
              <textarea
                value={active.gcode}
                onChange={(e) => updateActive({ gcode: e.target.value })}
                spellCheck={false}
                className="flex-1 resize-none rounded-xl border border-[#252C37] bg-[#0A0C10] p-3.5 font-mono text-xs leading-relaxed text-amber-200 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </>
        )}
      </section>
    </div>
  );
};
