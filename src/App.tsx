import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { OctagonAlert, Usb, Cpu } from 'lucide-react';
import { DEFAULT_MACROS, DEFAULT_SETTINGS } from './data/defaults';
import { SAMPLE_GCODE_FILES } from './data/sampleGcode';
import { parseGCode } from './engine/gcodeParser';
import {
  MarlinSimulator,
  WebSerialBridge,
  createInitialTelemetry,
  isWebSerialSupported,
} from './engine/serialAndSimulator';
import type {
  ConnectionMode,
  ConnectionStatus,
  MachineSettings,
  MacroButton,
  ParsedGCode,
  PrinterTelemetry,
  PrintJobState,
  TemperatureSample,
  TerminalDirection,
  TerminalEntry,
  WorkspaceTab,
} from './types/printer';
import { PrinterViewport3D } from './components/PrinterViewport3D';
import { TemperatureMonitor } from './components/TemperatureMonitor';
import { AxisJogPanel } from './components/AxisJogPanel';
import { SerialTerminal } from './components/SerialTerminal';
import { MarlinReferenceView } from './components/MarlinReferenceView';
import { GCodeLabView } from './components/GCodeLabView';
import { MacrosStudioView } from './components/MacrosStudioView';
import { SettingsView } from './components/SettingsView';

const STORAGE_SETTINGS = 'marlindeck_settings_v1';
const STORAGE_MACROS = 'marlindeck_macros_v1';

function nowTimeLabel(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

function loadSettings(): MachineSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SETTINGS;
}

function loadMacros(): MacroButton[] {
  try {
    const raw = localStorage.getItem(STORAGE_MACROS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_MACROS;
}

const NAV_TABS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'control', label: 'Control' },
  { id: 'commands', label: 'Commands' },
  { id: 'gcode', label: 'G-Code Lab' },
  { id: 'macros', label: 'Macros' },
  { id: 'settings', label: 'Settings' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('control');
  const [settings, setSettings] = useState<MachineSettings>(loadSettings);
  const [macros, setMacros] = useState<MacroButton[]>(loadMacros);

  const [mode, setMode] = useState<ConnectionMode>('simulator');
  const [status, setStatus] = useState<ConnectionStatus>('connected');
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const [telemetry, setTelemetry] = useState<PrinterTelemetry>(() => createInitialTelemetry(settings));
  const [tempSamples, setTempSamples] = useState<TemperatureSample[]>([]);
  const [terminalEntries, setTerminalEntries] = useState<TerminalEntry[]>([]);
  const [draftCommand, setDraftCommand] = useState('');

  // G-Code state
  const [selectedSampleId, setSelectedSampleId] = useState<string>(SAMPLE_GCODE_FILES[0].id);
  const [gcode, setGcode] = useState<ParsedGCode>(() =>
    parseGCode(
      SAMPLE_GCODE_FILES[0].name,
      SAMPLE_GCODE_FILES[0].generate(settings.bedX, settings.bedY)
    )
  );
  const [activeLayerLimit, setActiveLayerLimit] = useState<number>(Math.max(0, gcode.totalLayers - 1));

  // Streaming print job state
  const [printJob, setPrintJob] = useState<PrintJobState>({
    status: 'idle',
    currentLine: 0,
    totalLines: gcode.lines.length,
    currentLayer: 0,
    startedAt: null,
    elapsedSec: 0,
    speedMultiplier: 1,
  });

  // Confirm modal for safety-flagged macros (never window.confirm)
  const [pendingMacro, setPendingMacro] = useState<MacroButton | null>(null);

  const logIdRef = useRef(1);
  const simulatorRef = useRef<MarlinSimulator | null>(null);
  const serialRef = useRef<WebSerialBridge | null>(null);
  const settingsRef = useRef(settings);
  const telemetryRef = useRef(telemetry);
  const printCursorRef = useRef(0);
  const printStartMsRef = useRef(0);
  settingsRef.current = settings;
  telemetryRef.current = telemetry;

  // Persist user settings & macros locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(settings));
    } catch {
      // ignore quota errors
    }
    simulatorRef.current?.updateSettings(settings);
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MACROS, JSON.stringify(macros));
    } catch {
      // ignore quota errors
    }
  }, [macros]);

  const appendLog = useCallback((direction: TerminalDirection, text: string, isPoll = false) => {
    const entry: TerminalEntry = {
      id: logIdRef.current++,
      timestamp: nowTimeLabel(),
      direction,
      text,
      isPoll,
    };
    setTerminalEntries((prev) => {
      const next = [...prev, entry];
      return next.length > 600 ? next.slice(next.length - 600) : next;
    });
  }, []);

  const recordTempSample = useCallback((t: PrinterTelemetry) => {
    const now = Date.now();
    const sample: TemperatureSample = {
      time: now,
      label: nowTimeLabel(),
      hotend: Math.round(t.hotend.actual * 10) / 10,
      hotendTarget: Math.round(t.hotend.target),
      bed: Math.round(t.bed.actual * 10) / 10,
      bedTarget: Math.round(t.bed.target),
      chamber: Math.round(t.chamber.actual * 10) / 10,
      chamberTarget: Math.round(t.chamber.target),
      hotendPower: t.hotend.power,
      bedPower: t.bed.power,
    };
    setTempSamples((prev) => {
      const next = [...prev, sample];
      return next.length > 600 ? next.slice(next.length - 600) : next;
    });
  }, []);

  // Boot Virtual Marlin Simulator on mount for instant full functionality
  useEffect(() => {
    const sim = new MarlinSimulator(settingsRef.current, {
      onLine: appendLog,
      onTelemetry: (t) => {
        setTelemetry(t);
      },
      onDisconnect: () => setStatus('disconnected'),
    });
    simulatorRef.current = sim;
    sim.start();

    // Seed initial baseline points so the graph looks crisp immediately
    const now = Date.now();
    const seed: TemperatureSample[] = [];
    for (let i = 15; i >= 0; i--) {
      const d = new Date(now - i * 2000);
      seed.push({
        time: d.getTime(),
        label: d.toTimeString().slice(0, 8),
        hotend: 26.2 + Math.sin(i * 0.4) * 0.2,
        hotendTarget: 0,
        bed: 24.7 + Math.cos(i * 0.3) * 0.15,
        bedTarget: 0,
        chamber: 24.0,
        chamberTarget: 0,
        hotendPower: 0,
        bedPower: 0,
      });
    }
    setTempSamples(seed);

    const tempTimer = window.setInterval(() => {
      recordTempSample(telemetryRef.current);
    }, 1500);

    return () => {
      window.clearInterval(tempTimer);
      sim.stop();
      void serialRef.current?.disconnect();
    };
  }, [appendLog, recordTempSample]);

  const sendCommand = useCallback(
    (raw: string, opts?: { isPoll?: boolean }) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      if (mode === 'usb' && serialRef.current && status === 'connected') {
        void serialRef.current.sendCommand(trimmed, {
          isPoll: opts?.isPoll,
          useChecksum: settingsRef.current.useChecksums,
        });
      } else if (simulatorRef.current) {
        simulatorRef.current.sendCommand(trimmed, {
          isPoll: opts?.isPoll,
          useChecksum: settingsRef.current.useChecksums,
        });
      }
    },
    [mode, status]
  );

  const executeMacro = useCallback(
    (macro: MacroButton) => {
      const t = telemetryRef.current;
      const lines = macro.gcode
        .split(/\r?\n/)
        .map((l) =>
          l
            .replace(/\{x\}/gi, t.position.x.toFixed(2))
            .replace(/\{y\}/gi, t.position.y.toFixed(2))
            .replace(/\{z\}/gi, t.position.z.toFixed(2))
            .replace(/\{hotend\}/gi, t.hotend.actual.toFixed(0))
            .replace(/\{bed\}/gi, t.bed.actual.toFixed(0))
            .trim()
        )
        .filter((l) => l && !l.startsWith(';'));

      appendLog('sys', `Macro: ${macro.name} (${lines.length} commands)`);
      lines.forEach((line, idx) => {
        window.setTimeout(() => sendCommand(line), idx * 90);
      });
    },
    [appendLog, sendCommand]
  );

  const handleRunMacro = useCallback(
    (macro: MacroButton) => {
      if (macro.confirmBeforeRun) {
        setPendingMacro(macro);
      } else {
        executeMacro(macro);
      }
    },
    [executeMacro]
  );

  // Connect / Disconnect USB Serial
  const handleConnectUsb = async () => {
    setConnectionError(null);
    if (mode === 'usb' && status === 'connected') {
      await serialRef.current?.disconnect();
      serialRef.current = null;
      setMode('simulator');
      setStatus('connected');
      simulatorRef.current?.start();
      return;
    }

    if (!isWebSerialSupported()) {
      setConnectionError(
        'Direct USB Serial requires Chrome or Edge on Windows. Staying in Simulator mode.'
      );
      appendLog('err', 'Web Serial API unavailable in this browser. Open in Edge or Chrome on Windows for USB.');
      return;
    }

    try {
      setStatus('connecting');
      const bridge = new WebSerialBridge(settingsRef.current, {
        onLine: appendLog,
        onTelemetry: (t) => setTelemetry(t),
        onDisconnect: () => {
          setStatus('disconnected');
          setMode('simulator');
          simulatorRef.current?.start();
        },
      });
      await bridge.connect(settingsRef.current);
      simulatorRef.current?.stop();
      serialRef.current = bridge;
      setMode('usb');
      setStatus('connected');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setConnectionError(msg);
      appendLog('err', `USB connection cancelled or failed: ${msg}`);
      setStatus('connected');
      setMode('simulator');
    }
  };

  // Switch back to Simulator safely
  const handleSwitchMode = async (next: ConnectionMode) => {
    if (next === mode) return;
    if (next === 'usb') {
      await handleConnectUsb();
    } else {
      await serialRef.current?.disconnect();
      serialRef.current = null;
      setMode('simulator');
      setStatus('connected');
      simulatorRef.current?.start();
    }
  };

  // Load sample or custom G-code
  const loadGCodeText = useCallback((name: string, text: string, sampleId: string) => {
    const parsed = parseGCode(name, text);
    setGcode(parsed);
    setSelectedSampleId(sampleId);
    setActiveLayerLimit(Math.max(0, parsed.totalLayers - 1));
    printCursorRef.current = 0;
    setPrintJob({
      status: 'idle',
      currentLine: 0,
      totalLines: parsed.lines.length,
      currentLayer: 0,
      startedAt: null,
      elapsedSec: 0,
      speedMultiplier: 1,
    });
    appendLog('sys', `Loaded ${name} (${parsed.totalLayers} layers, ${parsed.moves.length} moves)`);
  }, [appendLog]);

  const handleSelectSample = (sampleId: string) => {
    const s = SAMPLE_GCODE_FILES.find((x) => x.id === sampleId);
    if (!s) return;
    loadGCodeText(s.name, s.generate(settings.bedX, settings.bedY), s.id);
  };

  const handleUploadFile = async (file: File) => {
    const text = await file.text();
    loadGCodeText(file.name, text, 'custom');
  };

  // Stream print loop
  useEffect(() => {
    if (printJob.status !== 'printing') return;
    const id = window.setInterval(() => {
      let sent = 0;
      while (printCursorRef.current < gcode.lines.length && sent < 1) {
        const lineIdx = printCursorRef.current;
        printCursorRef.current += 1;
        const raw = gcode.lines[lineIdx];
        const clean = raw.split(';')[0].trim();
        if (!clean) continue;
        sent += 1;
        sendCommand(clean, { isPoll: true });

        // Track layer from move index
        const move = gcode.moves.find((m) => m.lineIndex >= lineIdx);
        const layer = move ? move.layer : Math.max(0, gcode.totalLayers - 1);
        setActiveLayerLimit(layer);
        setPrintJob((prev) => ({
          ...prev,
          currentLine: lineIdx,
          currentLayer: layer,
          elapsedSec: Math.floor((Date.now() - printStartMsRef.current) / 1000),
        }));
      }

      if (printCursorRef.current >= gcode.lines.length) {
        setPrintJob((prev) => ({
          ...prev,
          status: 'completed',
          currentLine: gcode.lines.length,
        }));
        appendLog('sys', `Print completed: ${gcode.name}`);
      }
    }, mode === 'usb' ? 85 : 38);

    return () => window.clearInterval(id);
  }, [printJob.status, gcode, mode, sendCommand, appendLog]);

  const handleStartPrint = () => {
    if (printJob.status === 'paused') {
      setPrintJob((prev) => ({ ...prev, status: 'printing' }));
      appendLog('sys', 'Print job resumed');
      return;
    }
    printCursorRef.current = 0;
    printStartMsRef.current = Date.now();
    setActiveLayerLimit(0);
    setPrintJob({
      status: 'printing',
      currentLine: 0,
      totalLines: gcode.lines.length,
      currentLayer: 0,
      startedAt: Date.now(),
      elapsedSec: 0,
      speedMultiplier: 1,
    });
    appendLog('sys', `Streaming print job: ${gcode.name}`);
    setActiveTab('control');
  };

  const handlePausePrint = () => {
    setPrintJob((prev) => ({ ...prev, status: 'paused' }));
    appendLog('sys', 'Print job paused');
  };

  const handleStopPrint = () => {
    setPrintJob((prev) => ({
      ...prev,
      status: 'idle',
      currentLine: 0,
      elapsedSec: 0,
    }));
    printCursorRef.current = 0;
    setActiveLayerLimit(Math.max(0, gcode.totalLayers - 1));
    sendCommand('M104 S0');
    sendCommand('M140 S0');
    appendLog('sys', 'Print job stopped');
  };

  const handleEmergencyStop = () => {
    setPrintJob((prev) => ({ ...prev, status: 'cancelled' }));
    printCursorRef.current = 0;
    sendCommand('M112');
  };

  // Macro number shortcuts when not focused in an input
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const hit = macros.find((m) => m.shortcut && m.shortcut.toLowerCase() === e.key.toLowerCase());
      if (hit) {
        e.preventDefault();
        handleRunMacro(hit);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [macros, handleRunMacro]);

  const pinnedMacros = useMemo(() => macros.filter((m) => m.pinToCockpit), [macros]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0B0D10] text-[#E6EBF2]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-8 border-b border-[#252C37] bg-[#0E1116] px-5">
        <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          MarlinDeck
        </span>

        <nav className="flex items-center gap-5 overflow-x-auto" aria-label="Primary Workspace">
          {NAV_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`relative py-4 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? 'text-amber-400 after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-amber-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleConnectUsb}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === 'usb' && status === 'connected'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
                : 'bg-amber-500 text-[#0B0D10] hover:bg-amber-400'
            }`}
          >
            <Usb className="h-3.5 w-3.5" />
            {mode === 'usb' && status === 'connected' ? 'Disconnect USB' : 'Connect USB'}
          </button>
        </div>
      </header>

      {/* Workspace Action Toolbar (Mode Switch, Baud, Status Message, E-Stop) */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#1A2029] bg-[#0B0D10] px-5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-0.5 rounded-lg bg-[#12161C] p-0.5">
            <button
              type="button"
              onClick={() => void handleSwitchMode('simulator')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                mode === 'simulator' ? 'bg-[#252C37] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Cpu className="h-3 w-3" />
              Simulator
            </button>
            <button
              type="button"
              onClick={() => void handleSwitchMode('usb')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                mode === 'usb' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Usb className="h-3 w-3" />
              USB Serial
            </button>
          </div>

          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            {settings.baudRate} bps
          </span>
          <span className="text-slate-700">·</span>
          <span className="text-[11px] text-slate-300">{telemetry.statusMessage}</span>
          <span className="hidden text-slate-700 sm:inline">·</span>
          <span className="hidden font-mono text-[11px] text-slate-500 sm:inline">
            {telemetry.absoluteMode ? 'G90 ABS' : 'G91 REL'} / {telemetry.metricUnits ? 'mm' : 'in'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {connectionError && (
            <span className="hidden max-w-[300px] truncate text-[11px] text-rose-400 lg:inline">
              {connectionError}
            </span>
          )}
          <button
            type="button"
            onClick={handleEmergencyStop}
            className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-rose-500 whitespace-nowrap shrink-0"
            title="Immediately halt motors and heaters (M112)"
          >
            <OctagonAlert className="h-3.5 w-3.5" />
            Stop M112
          </button>
        </div>
      </div>

      {/* Main Content Viewport */}
      <main className="min-h-0 flex-1 overflow-y-auto p-4 lg:overflow-hidden">
        {activeTab === 'control' && (
          <div className="grid h-full min-h-0 grid-cols-1 gap-4 lg:grid-cols-[1fr_390px]">
            {/* Left Hero Column: 3D Printer + Temperature Monitoring */}
            <div className="flex min-h-0 flex-col gap-3">
              <div className="min-h-[380px] flex-1">
                <PrinterViewport3D
                  telemetry={telemetry}
                  settings={settings}
                  gcode={gcode}
                  activeLayerLimit={activeLayerLimit}
                  onActiveLayerLimitChange={setActiveLayerLimit}
                  printJob={printJob}
                  onStartPrint={handleStartPrint}
                  onPausePrint={handlePausePrint}
                  onStopPrint={handleStopPrint}
                  onUploadGCode={(f) => void handleUploadFile(f)}
                  onSelectSample={handleSelectSample}
                  samples={SAMPLE_GCODE_FILES.map((s) => ({ id: s.id, name: s.name }))}
                  selectedSampleId={selectedSampleId}
                />
              </div>

              <TemperatureMonitor
                samples={tempSamples}
                telemetry={telemetry}
                settings={settings}
                onSendCommand={sendCommand}
              />
            </div>

            {/* Right Precision Control Rail: Axis Jog + Macros + Live Serial Terminal */}
            <div className="flex min-h-0 flex-col gap-3">
              <AxisJogPanel
                telemetry={telemetry}
                settings={settings}
                pinnedMacros={pinnedMacros}
                onSendCommand={sendCommand}
                onRunMacro={handleRunMacro}
                onOpenMacrosTab={() => setActiveTab('macros')}
              />

              <SerialTerminal
                entries={terminalEntries}
                onSendCommand={sendCommand}
                onClear={() => setTerminalEntries([])}
                draftCommand={draftCommand}
                onDraftCommandChange={setDraftCommand}
              />
            </div>
          </div>
        )}

        {activeTab === 'commands' && (
          <MarlinReferenceView
            onSendCommand={(cmd) => sendCommand(cmd)}
            onInsertTerminal={(cmd) => {
              setDraftCommand(cmd);
              setActiveTab('control');
            }}
            onSaveAsMacro={(name, code, category) => {
              const m: MacroButton = {
                id: `macro-${Date.now()}`,
                name: name.slice(0, 26),
                category,
                gcode: code,
                color: 'amber',
                pinToCockpit: true,
              };
              setMacros((prev) => [...prev, m]);
              setActiveTab('macros');
            }}
          />
        )}

        {activeTab === 'gcode' && (
          <GCodeLabView
            gcode={gcode}
            samples={SAMPLE_GCODE_FILES.map((s) => ({
              id: s.id,
              name: s.name,
              description: s.description,
            }))}
            selectedSampleId={selectedSampleId}
            onSelectSample={handleSelectSample}
            onUploadFile={(f) => void handleUploadFile(f)}
            onApplyRawGCode={(name, raw) => loadGCodeText(name, raw, 'custom')}
            onInspectLayerAndJump={(layer) => {
              setActiveLayerLimit(layer);
              setActiveTab('control');
            }}
            onStartPrint={handleStartPrint}
          />
        )}

        {activeTab === 'macros' && (
          <MacrosStudioView
            macros={macros}
            onSaveMacros={setMacros}
            onRunMacro={(m) => {
              handleRunMacro(m);
              setActiveTab('control');
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={setSettings}
            onResetMacros={() => setMacros(DEFAULT_MACROS)}
          />
        )}
      </main>

      {/* Safe In-App Confirmation Dialog for Hazardous Macros */}
      {pendingMacro && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#323C4A] bg-[#12161C] p-5">
            <h3 className="font-display text-base font-semibold text-white">
              Run “{pendingMacro.name}”?
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Confirm physical bed clearance before executing the following sequence:
            </p>
            <pre className="mt-3 max-h-40 overflow-auto rounded-lg border border-[#252C37] bg-[#0A0C10] p-3 font-mono text-xs text-amber-200">
              {pendingMacro.gcode}
            </pre>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingMacro(null)}
                className="rounded-lg border border-[#323C4A] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#1E2430]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  executeMacro(pendingMacro);
                  setPendingMacro(null);
                }}
                className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-[#0B0D10] hover:bg-amber-400"
              >
                Execute Macro
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
