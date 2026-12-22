import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Flame, Thermometer } from 'lucide-react';
import type { MachineSettings, PrinterTelemetry, TemperatureSample } from '../types/printer';

interface TemperatureMonitorProps {
  samples: TemperatureSample[];
  telemetry: PrinterTelemetry;
  settings: MachineSettings;
  onSendCommand: (cmd: string) => void;
}

const PRESETS = [
  { label: 'Off', hotend: 0, bed: 0 },
  { label: 'PLA', hotend: 205, bed: 60 },
  { label: 'PETG', hotend: 240, bed: 80 },
  { label: 'ABS', hotend: 255, bed: 100 },
];

export const TemperatureMonitor: React.FC<TemperatureMonitorProps> = ({
  samples,
  telemetry,
  settings,
  onSendCommand,
}) => {
  const [windowMin, setWindowMin] = useState<2 | 5 | 15>(5);
  const [showChamber, setShowChamber] = useState(false);
  const [hotendInput, setHotendInput] = useState('');
  const [bedInput, setBedInput] = useState('');

  const chartData = useMemo(() => {
    const cutoff = Date.now() - windowMin * 60_000;
    const filtered = samples.filter((s) => s.time >= cutoff);
    return filtered.length > 0 ? filtered : samples.slice(-20);
  }, [samples, windowMin]);

  const applyHotend = () => {
    const val = parseFloat(hotendInput);
    if (Number.isNaN(val)) return;
    const clamped = Math.max(0, Math.min(settings.maxHotendTemp, Math.round(val)));
    onSendCommand(`M104 S${clamped}`);
    setHotendInput('');
  };

  const applyBed = () => {
    const val = parseFloat(bedInput);
    if (Number.isNaN(val)) return;
    const clamped = Math.max(0, Math.min(settings.maxBedTemp, Math.round(val)));
    onSendCommand(`M140 S${clamped}`);
    setBedInput('');
  };

  return (
    <section className="flex flex-col rounded-xl border border-[#252C37] bg-[#12161C] p-3.5">
      {/* Header Row */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Thermometer className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-sm font-semibold text-white">Temperature Monitor</h2>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="font-mono tabular-nums text-amber-400">
              E0 {telemetry.hotend.actual.toFixed(1)}°
              <span className="text-slate-500"> / {telemetry.hotend.target.toFixed(0)}°</span>
              <span className="ml-1 text-[10px] text-slate-500">({telemetry.hotend.power}%)</span>
            </span>
            <span className="text-slate-700">·</span>
            <span className="font-mono tabular-nums text-sky-400">
              Bed {telemetry.bed.actual.toFixed(1)}°
              <span className="text-slate-500"> / {telemetry.bed.target.toFixed(0)}°</span>
              <span className="ml-1 text-[10px] text-slate-500">({telemetry.bed.power}%)</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Presets */}
          <div className="flex items-center gap-1 rounded-lg bg-[#0E1116] p-0.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  onSendCommand(`M104 S${p.hotend}`);
                  onSendCommand(`M140 S${p.bed}`);
                }}
                className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:bg-[#1E2430] hover:text-amber-300 whitespace-nowrap shrink-0"
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Rolling Window */}
          <div className="flex items-center gap-0.5 rounded-lg bg-[#0E1116] p-0.5">
            {([2, 5, 15] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setWindowMin(m)}
                className={`rounded-md px-2 py-1 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                  windowMin === m
                    ? 'bg-[#252C37] text-white'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {m}m
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowChamber((v) => !v)}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              showChamber ? 'bg-emerald-500/15 text-emerald-300' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            Chamber
          </button>
        </div>
      </div>

      {/* Live Recharts Line Plot */}
      <div className="h-[168px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
            <CartesianGrid stroke="#1E2430" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              stroke="#475569"
              tick={{ fill: '#64748B', fontSize: 10, fontFamily: 'JetBrains Mono' }}
              minTickGap={30}
            />
            <YAxis
              stroke="#475569"
              tick={{ fill: '#64748B', fontSize: 10, fontFamily: 'JetBrains Mono' }}
              domain={[0, (max: number) => Math.max(120, Math.ceil((max + 20) / 20) * 20)]}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0E1218',
                border: '1px solid #323C4A',
                borderRadius: '8px',
                fontSize: '11px',
                fontFamily: 'JetBrains Mono',
                color: '#E6EBF2',
              }}
              labelStyle={{ color: '#94A3B8', marginBottom: '4px' }}
            />
            <Line
              type="monotone"
              dataKey="hotend"
              name="Hotend °C"
              stroke="#F59E0B"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="stepAfter"
              dataKey="hotendTarget"
              name="Hotend Target"
              stroke="#F59E0B"
              strokeWidth={1.2}
              strokeOpacity={0.5}
              strokeDasharray="4 4"
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="bed"
              name="Bed °C"
              stroke="#38BDF8"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="stepAfter"
              dataKey="bedTarget"
              name="Bed Target"
              stroke="#38BDF8"
              strokeWidth={1.2}
              strokeOpacity={0.5}
              strokeDasharray="4 4"
              dot={false}
              isAnimationActive={false}
            />
            {showChamber && (
              <Line
                type="monotone"
                dataKey="chamber"
                name="Chamber °C"
                stroke="#10B981"
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Direct Setpoint Inputs */}
      <div className="mt-2.5 flex flex-wrap items-center gap-4 border-t border-[#1E2430] pt-2.5 text-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyHotend();
          }}
          className="flex items-center gap-2"
        >
          <Flame className="h-3.5 w-3.5 text-amber-400" />
          <label htmlFor="hotend-setpoint" className="text-slate-400 whitespace-nowrap">
            Hotend
          </label>
          <input
            id="hotend-setpoint"
            type="number"
            min={0}
            max={settings.maxHotendTemp}
            value={hotendInput}
            onChange={(e) => setHotendInput(e.target.value)}
            placeholder={String(telemetry.hotend.target)}
            className="w-16 rounded-md border border-[#252C37] bg-[#0B0D10] px-2 py-1 font-mono text-xs text-white tabular-nums focus:border-amber-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-[#1E2430] px-2.5 py-1 text-[11px] font-medium text-amber-300 hover:bg-[#2A3242] whitespace-nowrap"
          >
            Set M104
          </button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyBed();
          }}
          className="flex items-center gap-2"
        >
          <label htmlFor="bed-setpoint" className="text-slate-400 whitespace-nowrap">
            Bed
          </label>
          <input
            id="bed-setpoint"
            type="number"
            min={0}
            max={settings.maxBedTemp}
            value={bedInput}
            onChange={(e) => setBedInput(e.target.value)}
            placeholder={String(telemetry.bed.target)}
            className="w-16 rounded-md border border-[#252C37] bg-[#0B0D10] px-2 py-1 font-mono text-xs text-white tabular-nums focus:border-sky-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-[#1E2430] px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-[#2A3242] whitespace-nowrap"
          >
            Set M140
          </button>
        </form>

        <div className="ml-auto hidden items-center gap-2 font-mono text-[11px] text-slate-400 sm:flex">
          <span>Fan {Math.round((telemetry.fanSpeed / 255) * 100)}%</span>
          <span className="text-slate-700">·</span>
          <span>Spd {telemetry.feedratePercent}%</span>
          <span className="text-slate-700">·</span>
          <span>Flow {telemetry.flowPercent}%</span>
        </div>
      </div>
    </section>
  );
};
