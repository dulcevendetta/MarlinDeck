import React, { useMemo, useState } from 'react';
import { Search, Send, Terminal, Plus, AlertTriangle } from 'lucide-react';
import {
  MARLIN_CATEGORIES,
  MARLIN_COMMANDS,
  formatMarlinCommand,
} from '../data/marlinCommands';
import type { MarlinCategory, MarlinCommandDef } from '../types/printer';

interface MarlinReferenceViewProps {
  onSendCommand: (cmd: string) => void;
  onInsertTerminal: (cmd: string) => void;
  onSaveAsMacro: (name: string, gcode: string, category: string) => void;
}

export const MarlinReferenceView: React.FC<MarlinReferenceViewProps> = ({
  onSendCommand,
  onInsertTerminal,
  onSaveAsMacro,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<MarlinCategory | 'All'>('All');
  const [groupFilter, setGroupFilter] = useState<'ALL' | 'G' | 'M' | 'T'>('ALL');
  const [selectedCode, setSelectedCode] = useState<string>('G28');
  const [paramValues, setParamValues] = useState<Record<string, string | boolean>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MARLIN_COMMANDS.filter((cmd) => {
      if (category !== 'All' && cmd.category !== category) return false;
      if (groupFilter !== 'ALL' && cmd.group !== groupFilter) return false;
      if (!q) return true;
      return (
        cmd.code.toLowerCase().includes(q) ||
        cmd.title.toLowerCase().includes(q) ||
        cmd.description.toLowerCase().includes(q) ||
        cmd.category.toLowerCase().includes(q)
      );
    });
  }, [query, category, groupFilter]);

  const selected: MarlinCommandDef | undefined = useMemo(() => {
    return (
      MARLIN_COMMANDS.find((c) => c.code === selectedCode) ??
      filtered[0] ??
      MARLIN_COMMANDS[0]
    );
  }, [selectedCode, filtered]);

  const selectCommand = (cmd: MarlinCommandDef) => {
    setSelectedCode(cmd.code);
    const defaults: Record<string, string | boolean> = {};
    for (const p of cmd.params) {
      if (p.type === 'boolean') defaults[p.flag] = false;
      else if (p.defaultValue !== undefined) defaults[p.flag] = p.defaultValue;
    }
    setParamValues(defaults);
  };

  const builtCommand = selected ? formatMarlinCommand(selected, paramValues) : '';

  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-4 lg:grid-cols-[230px_1fr_360px]">
      {/* Left Category Rail */}
      <aside className="flex flex-col gap-1 overflow-y-auto rounded-xl border border-[#252C37] bg-[#12161C] p-3">
        <h2 className="mb-1 px-2 font-display text-xs font-semibold text-slate-400">
          Categories · {MARLIN_COMMANDS.length} codes
        </h2>
        <button
          type="button"
          onClick={() => setCategory('All')}
          className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
            category === 'All'
              ? 'bg-amber-500/15 text-amber-300'
              : 'text-slate-300 hover:bg-[#171C24]'
          }`}
        >
          <span>All Commands</span>
          <span className="font-mono text-[10px] text-slate-500 tabular-nums">
            {MARLIN_COMMANDS.length}
          </span>
        </button>
        {MARLIN_CATEGORIES.map((cat) => {
          const count = MARLIN_COMMANDS.filter((c) => c.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                category === cat
                  ? 'bg-amber-500/15 text-amber-300'
                  : 'text-slate-300 hover:bg-[#171C24]'
              }`}
            >
              <span className="truncate">{cat}</span>
              <span className="font-mono text-[10px] text-slate-500 tabular-nums">{count}</span>
            </button>
          );
        })}
      </aside>

      {/* Middle Command Directory */}
      <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-[#252C37] bg-[#12161C]">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#1E2430] p-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search code or description (e.g. M303, PID, mesh, Z offset)..."
              className="w-full rounded-lg border border-[#252C37] bg-[#0B0D10] py-1.5 pr-3 pl-8 text-xs text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-0.5 rounded-lg bg-[#0B0D10] p-0.5">
            {(['ALL', 'G', 'M', 'T'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroupFilter(g)}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                  groupFilter === g ? 'bg-[#252C37] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 divide-y divide-[#1A2029] overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No Marlin commands match “{query}”.
            </div>
          ) : (
            filtered.map((cmd) => {
              const isSelected = selected?.code === cmd.code;
              return (
                <button
                  key={cmd.code}
                  type="button"
                  onClick={() => selectCommand(cmd)}
                  className={`flex w-full items-start justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                    isSelected ? 'bg-[#19202B]' : 'hover:bg-[#151A22]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`font-mono text-xs font-semibold ${
                          cmd.group === 'G'
                            ? 'text-sky-400'
                            : cmd.group === 'T'
                            ? 'text-emerald-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {cmd.code}
                      </span>
                      <span className="truncate text-xs font-medium text-white">{cmd.title}</span>
                      {cmd.danger === 'critical' && (
                        <span className="text-[10px] font-medium text-rose-400">Critical</span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">{cmd.description}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-slate-500 hidden sm:inline">
                    {cmd.syntax}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Right Interactive Builder */}
      <aside className="flex flex-col gap-3 overflow-y-auto rounded-xl border border-[#252C37] bg-[#12161C] p-4">
        {selected && (
          <>
            <div>
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-xl font-semibold text-amber-400">
                  {selected.code}
                </span>
                <span className="text-xs text-slate-500">· {selected.category}</span>
              </div>
              <h3 className="mt-1 font-display text-base font-semibold text-white">
                {selected.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {selected.description}
              </p>
              <div className="mt-2.5 rounded-lg border border-[#1E2430] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-[11px] text-slate-400">
                {selected.syntax}
              </div>
              {selected.danger && (
                <div
                  className={`mt-2.5 flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] ${
                    selected.danger === 'critical'
                      ? 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {selected.danger === 'critical'
                      ? 'Stops heaters/motion or reboots firmware immediately. Verify clearance before executing.'
                      : 'This command triggers physical motion or heating. Confirm safe workspace clearance.'}
                  </span>
                </div>
              )}
            </div>

            {selected.params.length > 0 && (
              <div className="space-y-2.5 border-t border-[#1E2430] pt-3">
                <h4 className="text-xs font-semibold text-slate-300">Parameters</h4>
                {selected.params.map((p) => (
                  <div key={p.flag || p.label} className="space-y-1">
                    {p.type === 'boolean' ? (
                      <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#1E2430] bg-[#0E1116] px-3 py-2 text-xs">
                        <div>
                          <span className="font-mono font-semibold text-amber-400">{p.flag}</span>{' '}
                          <span className="text-slate-200">{p.label}</span>
                          <p className="text-[10px] text-slate-500">{p.description}</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={Boolean(paramValues[p.flag])}
                          onChange={(e) =>
                            setParamValues((prev) => ({ ...prev, [p.flag]: e.target.checked }))
                          }
                          className="h-4 w-4 accent-amber-500"
                        />
                      </label>
                    ) : (
                      <div>
                        <div className="flex items-center justify-between text-[11px]">
                          <label className="text-slate-300">
                            {p.flag && (
                              <span className="mr-1 font-mono font-semibold text-amber-400">
                                {p.flag}
                              </span>
                            )}
                            {p.label}
                          </label>
                          {p.unit && <span className="font-mono text-[10px] text-slate-500">{p.unit}</span>}
                        </div>
                        <input
                          type={p.type === 'number' ? 'number' : 'text'}
                          step="any"
                          value={typeof paramValues[p.flag] === 'string' ? (paramValues[p.flag] as string) : ''}
                          onChange={(e) =>
                            setParamValues((prev) => ({ ...prev, [p.flag]: e.target.value }))
                          }
                          placeholder={p.placeholder ?? p.description}
                          className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-white placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Live Built Command Preview */}
            <div className="mt-auto space-y-2 border-t border-[#1E2430] pt-3">
              <label className="text-[11px] font-medium text-slate-400">Generated Command</label>
              <div className="rounded-lg border border-[#323C4A] bg-[#0A0C10] px-3 py-2 font-mono text-sm font-semibold text-amber-300 break-all">
                {builtCommand}
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  onClick={() => onSendCommand(builtCommand)}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-amber-400"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send to Printer
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onInsertTerminal(builtCommand)}
                    className="flex items-center justify-center gap-1 rounded-lg border border-[#252C37] bg-[#171C24] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-[#1E2430]"
                  >
                    <Terminal className="h-3 w-3" />
                    To Terminal
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveAsMacro(`${selected.code} ${selected.title}`, builtCommand, selected.category)
                    }
                    className="flex items-center justify-center gap-1 rounded-lg border border-[#252C37] bg-[#171C24] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-[#1E2430]"
                  >
                    <Plus className="h-3 w-3" />
                    Save Macro
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
};
