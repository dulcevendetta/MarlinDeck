import React, { useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Home,
  Fan,
  LockOpen,
  RotateCcw,
  Plus,
} from 'lucide-react';
import type { MachineSettings, MacroButton, PrinterTelemetry } from '../types/printer';

interface AxisJogPanelProps {
  telemetry: PrinterTelemetry;
  settings: MachineSettings;
  pinnedMacros: MacroButton[];
  onSendCommand: (cmd: string) => void;
  onRunMacro: (macro: MacroButton) => void;
  onOpenMacrosTab: () => void;
}

const STEPS = [0.1, 1, 10, 50];

const MACRO_COLOR_CLASSES: Record<MacroButton['color'], string> = {
  amber: 'border-amber-500/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20',
  cyan: 'border-sky-500/30 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20',
  emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20',
  rose: 'border-rose-500/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20',
  slate: 'border-[#323C4A] bg-[#171C24] text-slate-200 hover:bg-[#1F2632]',
};

export const AxisJogPanel: React.FC<AxisJogPanelProps> = ({
  telemetry,
  settings,
  pinnedMacros,
  onSendCommand,
  onRunMacro,
  onOpenMacrosTab,
}) => {
  const [step, setStep] = useState<number>(10);
  const [eStep, setEStep] = useState<number>(5);

  const jog = (axis: 'X' | 'Y' | 'Z' | 'E', delta: number) => {
    const feed =
      axis === 'Z'
        ? settings.defaultZFeedrate
        : axis === 'E'
        ? settings.defaultEFeedrate
        : settings.defaultJogFeedrate;
    onSendCommand('G91');
    onSendCommand(`G0 ${axis}${delta.toFixed(2)} F${feed}`);
    onSendCommand('G90');
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Axis Jog & Homing Card */}
      <section className="rounded-xl border border-[#252C37] bg-[#12161C] p-3.5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-white">Axis Control</h2>
          <div className="flex items-center gap-0.5 rounded-lg bg-[#0B0D10] p-0.5">
            {STEPS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStep(s)}
                className={`rounded-md px-2 py-0.5 font-mono text-[11px] tabular-nums transition-colors ${
                  step === s ? 'bg-amber-500 font-semibold text-[#0B0D10]' : 'text-slate-400 hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* XY Pad + Z Column + E Column */}
        <div className="grid grid-cols-[1fr_auto_auto] items-center gap-3">
          {/* XY Compass */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onSendCommand('G28 X')}
              className="flex h-9 items-center justify-center rounded-lg border border-[#252C37] bg-[#171C24] font-mono text-[11px] font-medium text-rose-300 hover:bg-[#1E2430]"
              title="Home X Axis (G28 X)"
            >
              HX
            </button>
            <button
              type="button"
              onClick={() => jog('Y', step)}
              className="flex h-9 items-center justify-center rounded-lg border border-[#252C37] bg-[#171C24] text-emerald-300 hover:bg-[#1E2430]"
              title={`Move Y +${step} mm`}
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSendCommand('G28 Y')}
              className="flex h-9 items-center justify-center rounded-lg border border-[#252C37] bg-[#171C24] font-mono text-[11px] font-medium text-emerald-300 hover:bg-[#1E2430]"
              title="Home Y Axis (G28 Y)"
            >
              HY
            </button>

            <button
              type="button"
              onClick={() => jog('X', -step)}
              className="flex h-9 items-center justify-center rounded-lg border border-[#252C37] bg-[#171C24] text-rose-300 hover:bg-[#1E2430]"
              title={`Move X -${step} mm`}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSendCommand('G28')}
              className="flex h-9 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
              title="Home All Axes (G28)"
            >
              <Home className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => jog('X', step)}
              className="flex h-9 items-center justify-center rounded-lg border border-[#252C37] bg-[#171C24] text-rose-300 hover:bg-[#1E2430]"
              title={`Move X +${step} mm`}
            >
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onSendCommand('G28 Z')}
              className="flex h-9 items-center justify-center rounded-lg border border-[#252C37] bg-[#171C24] font-mono text-[11px] font-medium text-sky-300 hover:bg-[#1E2430]"
              title="Home Z Axis (G28 Z)"
            >
              HZ
            </button>
            <button
              type="button"
              onClick={() => jog('Y', -step)}
              className="flex h-9 items-center justify-center rounded-lg border border-[#252C37] bg-[#171C24] text-emerald-300 hover:bg-[#1E2430]"
              title={`Move Y -${step} mm`}
            >
              <ArrowDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSendCommand('G92 X0 Y0 Z0 E0')}
              className="flex h-9 items-center justify-center rounded-lg border border-[#252C37] bg-[#171C24] text-slate-300 hover:bg-[#1E2430]"
              title="Zero Logical Origin (G92)"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Z Column */}
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => jog('Z', step)}
              className="flex h-9 w-12 items-center justify-center rounded-lg border border-[#252C37] bg-[#171C24] font-mono text-[11px] font-semibold text-sky-300 hover:bg-[#1E2430]"
            >
              +Z
            </button>
            <div className="flex h-9 w-12 items-center justify-center font-mono text-[11px] text-slate-400 tabular-nums">
              {telemetry.position.z.toFixed(1)}
            </div>
            <button
              type="button"
              onClick={() => jog('Z', -step)}
              className="flex h-9 w-12 items-center justify-center rounded-lg border border-[#252C37] bg-[#171C24] font-mono text-[11px] font-semibold text-sky-300 hover:bg-[#1E2430]"
            >
              −Z
            </button>
          </div>

          {/* Extruder Column */}
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => jog('E', eStep)}
              className="flex h-9 w-14 items-center justify-center rounded-lg border border-amber-500/25 bg-[#171C24] font-mono text-[11px] font-semibold text-amber-300 hover:bg-[#1E2430]"
              title="Extrude Filament"
            >
              Ext
            </button>
            <button
              type="button"
              onClick={() => setEStep((v) => (v === 1 ? 5 : v === 5 ? 10 : v === 10 ? 25 : 1))}
              className="flex h-9 w-14 items-center justify-center rounded-md font-mono text-[11px] text-slate-300 tabular-nums hover:bg-[#171C24]"
              title="Cycle extrude step length"
            >
              {eStep}mm
            </button>
            <button
              type="button"
              onClick={() => jog('E', -eStep)}
              className="flex h-9 w-14 items-center justify-center rounded-lg border border-[#252C37] bg-[#171C24] font-mono text-[11px] font-semibold text-slate-300 hover:bg-[#1E2430]"
              title="Retract Filament"
            >
              Ret
            </button>
          </div>
        </div>

        {/* Live Sliders: Fan + Speed + Motors Off */}
        <div className="mt-3 space-y-2 border-t border-[#1E2430] pt-2.5 text-[11px]">
          <div className="flex items-center gap-2.5">
            <Fan className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span className="w-10 text-slate-400">Fan</span>
            <input
              type="range"
              min={0}
              max={255}
              value={telemetry.fanSpeed}
              onChange={(e) => onSendCommand(`M106 S${e.target.value}`)}
              className="precision-slider flex-1"
              aria-label="Part cooling fan speed"
            />
            <span className="w-9 text-right font-mono text-slate-300 tabular-nums">
              {Math.round((telemetry.fanSpeed / 255) * 100)}%
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="ml-6 w-10 text-slate-400">Speed</span>
            <input
              type="range"
              min={20}
              max={250}
              step={5}
              value={telemetry.feedratePercent}
              onChange={(e) => onSendCommand(`M220 S${e.target.value}`)}
              className="precision-slider flex-1"
              aria-label="Global feedrate percentage"
            />
            <span className="w-9 text-right font-mono text-slate-300 tabular-nums">
              {telemetry.feedratePercent}%
            </span>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onSendCommand('M84')}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#252C37] bg-[#171C24] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-[#1E2430]"
            >
              <LockOpen className="h-3 w-3" />
              Motors Off (M84)
            </button>
            <button
              type="button"
              onClick={() => onSendCommand('M114')}
              className="rounded-lg border border-[#252C37] bg-[#171C24] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-[#1E2430] whitespace-nowrap"
            >
              Query M114
            </button>
          </div>
        </div>
      </section>

      {/* Pinned Custom Macro Buttons */}
      <section className="rounded-xl border border-[#252C37] bg-[#12161C] p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-white">Macros</h2>
          <button
            type="button"
            onClick={onOpenMacrosTab}
            className="flex items-center gap-1 text-[11px] font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
          >
            <Plus className="h-3 w-3" />
            Customize
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {pinnedMacros.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onRunMacro(m)}
              className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors ${MACRO_COLOR_CLASSES[m.color]}`}
              title={m.description || m.gcode}
            >
              <span className="truncate">{m.name}</span>
              {m.shortcut && (
                <span className="font-mono text-[10px] opacity-60 shrink-0">{m.shortcut}</span>
              )}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
