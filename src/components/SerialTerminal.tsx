import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Trash2, Download, Send, Filter } from 'lucide-react';
import type { TerminalEntry } from '../types/printer';
import { MARLIN_COMMANDS } from '../data/marlinCommands';

interface SerialTerminalProps {
  entries: TerminalEntry[];
  onSendCommand: (cmd: string) => void;
  onClear: () => void;
  draftCommand: string;
  onDraftCommandChange: (val: string) => void;
}

export const SerialTerminal: React.FC<SerialTerminalProps> = ({
  entries,
  onSendCommand,
  onClear,
  draftCommand,
  onDraftCommandChange,
}) => {
  const [hidePolls, setHidePolls] = useState(true);
  const [showTimestamps, setShowTimestamps] = useState(true);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [autoScroll, setAutoScroll] = useState(true);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const visibleEntries = useMemo(() => {
    return hidePolls ? entries.filter((e) => !e.isPoll) : entries;
  }, [entries, hidePolls]);

  const suggestions = useMemo(() => {
    const q = draftCommand.trim().toUpperCase();
    if (!q || q.includes(' ')) return [];
    return MARLIN_COMMANDS.filter(
      (c) => c.code.startsWith(q) || c.title.toUpperCase().includes(q)
    ).slice(0, 5);
  }, [draftCommand]);

  useEffect(() => {
    if (!autoScroll || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [visibleEntries.length, autoScroll]);

  const submit = (raw?: string) => {
    const cmd = (raw ?? draftCommand).trim();
    if (!cmd) return;
    onSendCommand(cmd);
    setHistory((prev) => [cmd, ...prev.filter((h) => h !== cmd)].slice(0, 50));
    setHistoryIdx(-1);
    onDraftCommandChange('');
  };

  const exportLog = () => {
    const text = entries
      .map((e) => `[${e.timestamp}] ${e.direction.toUpperCase()} ${e.text}`)
      .join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `marlindeck-serial-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.log`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      const next = Math.min(history.length - 1, historyIdx + 1);
      setHistoryIdx(next);
      onDraftCommandChange(history[next]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx <= 0) {
        setHistoryIdx(-1);
        onDraftCommandChange('');
      } else {
        const next = historyIdx - 1;
        setHistoryIdx(next);
        onDraftCommandChange(history[next]);
      }
    }
  };

  const dirColor: Record<TerminalEntry['direction'], string> = {
    tx: 'text-amber-400',
    rx: 'text-slate-200',
    ok: 'text-emerald-400',
    err: 'text-rose-400',
    sys: 'text-sky-400',
  };

  return (
    <section className="flex min-h-[250px] flex-1 flex-col overflow-hidden rounded-xl border border-[#252C37] bg-[#12161C]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2430] px-3.5 py-2">
        <h2 className="font-display text-sm font-semibold text-white">Serial Terminal</h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setHidePolls((v) => !v)}
            className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
              hidePolls ? 'bg-amber-500/15 text-amber-300' : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Filter out repetitive M105/M114 background polls"
          >
            <Filter className="h-3 w-3" />
            {hidePolls ? 'Quiet Polls' : 'All Traffic'}
          </button>
          <button
            type="button"
            onClick={() => setShowTimestamps((v) => !v)}
            className={`rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
              showTimestamps ? 'bg-[#252C37] text-slate-200' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            Time
          </button>
          <button
            type="button"
            onClick={() => setAutoScroll((v) => !v)}
            className={`rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
              autoScroll ? 'bg-[#252C37] text-slate-200' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            Follow
          </button>
          <button
            type="button"
            onClick={exportLog}
            className="rounded p-1 text-slate-400 hover:bg-[#1E2430] hover:text-slate-200"
            title="Export terminal log"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClear}
            className="rounded p-1 text-slate-400 hover:bg-[#1E2430] hover:text-rose-300"
            title="Clear terminal"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Console Log Stream */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto bg-[#0A0C10] px-3 py-2 font-mono text-[11.5px] leading-relaxed"
      >
        {visibleEntries.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-600">
            Waiting for serial traffic. Type a Marlin command below (e.g. M115, G28, M503).
          </div>
        ) : (
          visibleEntries.map((entry) => (
            <div key={entry.id} className="flex gap-2 whitespace-pre-wrap break-all">
              {showTimestamps && (
                <span className="shrink-0 text-slate-600 tabular-nums">{entry.timestamp}</span>
              )}
              <span className={`w-7 shrink-0 font-semibold uppercase ${dirColor[entry.direction]}`}>
                {entry.direction}
              </span>
              <span className={entry.direction === 'err' ? 'text-rose-300' : entry.direction === 'tx' ? 'text-amber-200' : 'text-slate-300'}>
                {entry.text}
              </span>
            </div>
          ))
        )}
      </div>

      {/* Autocomplete bar */}
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1 border-t border-[#1E2430] bg-[#0E1116] px-3 py-1.5">
          {suggestions.map((s) => (
            <button
              key={s.code}
              type="button"
              onClick={() => onDraftCommandChange(`${s.code} `)}
              className="rounded bg-[#171C24] px-2 py-0.5 text-[11px] text-slate-300 hover:bg-[#252C37] hover:text-amber-300"
            >
              <span className="font-mono font-semibold text-amber-400">{s.code}</span>{' '}
              <span className="text-slate-400">{s.title}</span>
            </button>
          ))}
        </div>
      )}

      {/* Input Row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex items-center gap-2 border-t border-[#1E2430] bg-[#0E1116] p-2"
      >
        <input
          type="text"
          value={draftCommand}
          onChange={(e) => onDraftCommandChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Send G-code (e.g. G28, M104 S205, M503)..."
          className="flex-1 rounded-lg border border-[#252C37] bg-[#0B0D10] px-3 py-1.5 font-mono text-xs text-white placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
        />
        <button
          type="submit"
          className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-[#0B0D10] transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
        >
          <Send className="h-3.5 w-3.5" />
          Send
        </button>
      </form>
    </section>
  );
};
