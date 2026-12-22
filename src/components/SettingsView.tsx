import React, { useEffect, useState } from 'react';
import { MonitorDown, RotateCcw, Usb } from 'lucide-react';
import { BAUD_RATES, DEFAULT_SETTINGS, PRINTER_PRESETS } from '../data/defaults';
import { isWebSerialSupported } from '../engine/serialAndSimulator';
import type { MachineSettings } from '../types/printer';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface SettingsViewProps {
  settings: MachineSettings;
  onUpdateSettings: (next: MachineSettings) => void;
  onResetMacros: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onResetMacros,
}) => {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches;
    setInstalled(standalone);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const installDesktopApp = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const res = await installEvent.userChoice;
    if (res.outcome === 'accepted') setInstalled(true);
    setInstallEvent(null);
  };

  const applyPreset = (id: string) => {
    const p = PRINTER_PRESETS.find((x) => x.id === id);
    if (!p) return;
    onUpdateSettings({
      ...settings,
      profileName: p.name,
      bedX: p.bedX,
      bedY: p.bedY,
      buildZ: p.buildZ,
      origin: p.origin,
      baudRate: p.baudRate,
    });
  };

  const serialSupported = isWebSerialSupported();

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 overflow-y-auto pb-8 md:grid-cols-2">
      {/* Printer Dimensions */}
      <section className="rounded-xl border border-[#252C37] bg-[#12161C] p-5">
        <h2 className="font-display text-base font-semibold text-white">Printer Geometry</h2>
        <p className="mt-1 text-xs text-slate-400">
          Updates the 3D build plate, frame columns, and axis travel clamps live.
        </p>

        <div className="mt-4 space-y-3">
          <div>
            <label className="text-[11px] font-medium text-slate-400">Machine Preset</label>
            <select
              value={PRINTER_PRESETS.find((p) => p.name === settings.profileName)?.id ?? 'custom'}
              onChange={(e) => applyPreset(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
            >
              {PRINTER_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.bedX}×{p.bedY}×{p.buildZ} mm)
                </option>
              ))}
              <option value="custom">Custom Dimensions</option>
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="text-[11px] font-medium text-slate-400">Bed X (mm)</label>
              <input
                type="number"
                min={80}
                max={600}
                value={settings.bedX}
                onChange={(e) => onUpdateSettings({ ...settings, bedX: Math.max(80, Number(e.target.value)) })}
                className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-white tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-400">Bed Y (mm)</label>
              <input
                type="number"
                min={80}
                max={600}
                value={settings.bedY}
                onChange={(e) => onUpdateSettings({ ...settings, bedY: Math.max(80, Number(e.target.value)) })}
                className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-white tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-400">Height Z (mm)</label>
              <input
                type="number"
                min={80}
                max={600}
                value={settings.buildZ}
                onChange={(e) => onUpdateSettings({ ...settings, buildZ: Math.max(80, Number(e.target.value)) })}
                className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-white tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-400">Coordinate Origin</label>
            <div className="mt-1 grid grid-cols-2 gap-1.5 rounded-lg bg-[#0B0D10] p-1">
              {(['corner', 'center'] as const).map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, origin: o })}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                    settings.origin === o
                      ? 'bg-[#252C37] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {o === 'corner' ? 'Front-Left (0,0)' : 'Bed Center (Delta)'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* USB Serial Connection */}
      <section className="rounded-xl border border-[#252C37] bg-[#12161C] p-5">
        <div className="flex items-center gap-2">
          <Usb className="h-4 w-4 text-sky-400" />
          <h2 className="font-display text-base font-semibold text-white">USB Serial Protocol</h2>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          {serialSupported
            ? 'Web Serial API is active in this browser. Plug in your printer via USB and click Connect USB.'
            : 'Use Microsoft Edge or Google Chrome on Windows to enable direct USB COM port control.'}
        </p>

        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-medium text-slate-400">Baud Rate</label>
              <select
                value={settings.baudRate}
                onChange={(e) => onUpdateSettings({ ...settings, baudRate: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-white focus:border-amber-500 focus:outline-none"
              >
                {BAUD_RATES.map((b) => (
                  <option key={b} value={b}>
                    {b} bps
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-400">Poll Interval (ms)</label>
              <input
                type="number"
                min={500}
                max={10000}
                step={100}
                value={settings.pollIntervalMs}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, pollIntervalMs: Math.max(500, Number(e.target.value)) })
                }
                className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-white tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#1E2430] bg-[#0E1116] px-3 py-2 text-xs text-slate-300">
            <span>Line numbers & XOR checksums (N… *CS)</span>
            <input
              type="checkbox"
              checked={settings.useChecksums}
              onChange={(e) => onUpdateSettings({ ...settings, useChecksums: e.target.checked })}
              className="h-4 w-4 accent-amber-500"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#1E2430] bg-[#0E1116] px-3 py-2 text-xs text-slate-300">
            <span>DTR/RTS reset pulse on connect</span>
            <input
              type="checkbox"
              checked={settings.dtrResetOnConnect}
              onChange={(e) => onUpdateSettings({ ...settings, dtrResetOnConnect: e.target.checked })}
              className="h-4 w-4 accent-amber-500"
            />
          </label>
        </div>
      </section>

      {/* Thermal & Jog Safety */}
      <section className="rounded-xl border border-[#252C37] bg-[#12161C] p-5">
        <h2 className="font-display text-base font-semibold text-white">Safety & Motion Defaults</h2>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-[11px] font-medium text-slate-400">Max Hotend (°C)</label>
            <input
              type="number"
              value={settings.maxHotendTemp}
              onChange={(e) =>
                onUpdateSettings({ ...settings, maxHotendTemp: Math.max(150, Number(e.target.value)) })
              }
              className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-white tabular-nums"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-slate-400">Max Bed (°C)</label>
            <input
              type="number"
              value={settings.maxBedTemp}
              onChange={(e) =>
                onUpdateSettings({ ...settings, maxBedTemp: Math.max(50, Number(e.target.value)) })
              }
              className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-white tabular-nums"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-slate-400">XY Jog Speed (mm/min)</label>
            <input
              type="number"
              value={settings.defaultJogFeedrate}
              onChange={(e) =>
                onUpdateSettings({ ...settings, defaultJogFeedrate: Math.max(300, Number(e.target.value)) })
              }
              className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-white tabular-nums"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-slate-400">Z Jog Speed (mm/min)</label>
            <input
              type="number"
              value={settings.defaultZFeedrate}
              onChange={(e) =>
                onUpdateSettings({ ...settings, defaultZFeedrate: Math.max(60, Number(e.target.value)) })
              }
              className="mt-1 w-full rounded-lg border border-[#252C37] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-white tabular-nums"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-[#1E2430] pt-3">
          <button
            type="button"
            onClick={() => onUpdateSettings(DEFAULT_SETTINGS)}
            className="flex items-center gap-1.5 rounded-lg border border-[#323C4A] bg-[#171C24] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#1E2430]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Settings
          </button>
          <button
            type="button"
            onClick={onResetMacros}
            className="rounded-lg border border-[#323C4A] bg-[#171C24] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#1E2430]"
          >
            Restore Default Macros
          </button>
        </div>
      </section>

      {/* Install as Windows Desktop App */}
      <section className="rounded-xl border border-[#252C37] bg-[#12161C] p-5">
        <div className="flex items-center gap-2">
          <MonitorDown className="h-4 w-4 text-amber-400" />
          <h2 className="font-display text-base font-semibold text-white">Install as Windows App</h2>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
          MarlinDeck runs in its own standalone Windows window with direct USB COM port access to
          Marlin boards (CH340, CP210x, FTDI, STM32 CDC, SKR, Ender, and Prusa controllers).
        </p>

        {installed ? (
          <p className="mt-3 text-xs font-medium text-emerald-400">
            Running as an installed standalone desktop app.
          </p>
        ) : installEvent ? (
          <button
            type="button"
            onClick={installDesktopApp}
            className="mt-4 flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-amber-400"
          >
            <MonitorDown className="h-4 w-4" />
            Install MarlinDeck on Windows
          </button>
        ) : (
          <ol className="mt-3 space-y-1.5 text-xs text-slate-400">
            <li>1. Open this page in Microsoft Edge or Google Chrome on Windows 10/11.</li>
            <li>2. Click the Install icon in the address bar (or Menu → Apps → Install site as app).</li>
            <li>3. Launch MarlinDeck directly from your Start Menu or taskbar and plug in USB.</li>
          </ol>
        )}
      </section>
    </div>
  );
};
