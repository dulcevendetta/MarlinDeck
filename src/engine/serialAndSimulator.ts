import type { MachineSettings, PrinterTelemetry, TerminalDirection } from '../types/printer';

export interface SerialPortLike {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  setSignals?(signals: { dataTerminalReady?: boolean; requestToSend?: boolean }): Promise<void>;
}

export interface SerialCallbacks {
  onLine: (direction: TerminalDirection, text: string, isPoll?: boolean) => void;
  onTelemetry: (telemetry: PrinterTelemetry) => void;
  onDisconnect: (reason?: string) => void;
}

export function createInitialTelemetry(settings?: MachineSettings): PrinterTelemetry {
  return {
    position: {
      x: settings ? settings.bedX / 2 : 110,
      y: settings ? settings.bedY / 2 : 110,
      z: 24,
      e: 0,
    },
    homed: { x: true, y: true, z: true },
    absoluteMode: true,
    extruderAbsolute: true,
    metricUnits: true,
    hotend: { actual: 26.4, target: 0, power: 0 },
    bed: { actual: 24.8, target: 0, power: 0 },
    chamber: { actual: 24.1, target: 0, power: 0 },
    fanSpeed: 0,
    feedratePercent: 100,
    flowPercent: 100,
    steppersEnabled: false,
    sdPrinting: false,
    sdProgress: 0,
    statusMessage: 'Printer Ready',
    firmwareName: 'Marlin 2.1.2.4 (Virtual Simulator)',
    activeTool: 0,
    bedLevelingEnabled: true,
    zOffset: -1.85,
    stepsPerMm: { x: 80, y: 80, z: 400, e: 93 },
    linearAdvance: 0.04,
    pidHotend: { p: 21.73, i: 1.54, d: 76.55 },
    pidBed: { p: 46.2, i: 7.5, d: 70.8 },
    tmcCurrents: { x: 580, y: 580, z: 580, e: 650 },
  };
}

export function computeMarlinChecksum(lineWithNumber: string): number {
  let cs = 0;
  for (let i = 0; i < lineWithNumber.length; i++) {
    cs ^= lineWithNumber.charCodeAt(i);
  }
  return cs & 0xff;
}

export function frameWithChecksum(command: string, lineNumber: number): string {
  const clean = command.split(';')[0].trim();
  const base = `N${lineNumber} ${clean}`;
  return `${base}*${computeMarlinChecksum(base)}`;
}

/**
 * Parse Marlin M105 response:
 * e.g. ok T:205.2 /210.0 B:59.8 /60.0 C:31.0 /0.0 @:64 B@:42
 */
export function parseTemperatureReport(line: string, current: PrinterTelemetry): PrinterTelemetry | null {
  const hasTemp = /\b[TBC]\d?:/.test(line);
  if (!hasTemp) return null;

  const next: PrinterTelemetry = {
    ...current,
    hotend: { ...current.hotend },
    bed: { ...current.bed },
    chamber: { ...current.chamber },
  };

  const tMatch = line.match(/\bT\d?:\s*(-?\d+(?:\.\d+)?)\s*(?:\/\s*(-?\d+(?:\.\d+)?))?/);
  if (tMatch) {
    next.hotend.actual = parseFloat(tMatch[1]);
    if (tMatch[2] !== undefined) next.hotend.target = parseFloat(tMatch[2]);
  }

  const bMatch = line.match(/\bB:\s*(-?\d+(?:\.\d+)?)\s*(?:\/\s*(-?\d+(?:\.\d+)?))?/);
  if (bMatch) {
    next.bed.actual = parseFloat(bMatch[1]);
    if (bMatch[2] !== undefined) next.bed.target = parseFloat(bMatch[2]);
  }

  const cMatch = line.match(/\bC:\s*(-?\d+(?:\.\d+)?)\s*(?:\/\s*(-?\d+(?:\.\d+)?))?/);
  if (cMatch) {
    next.chamber.actual = parseFloat(cMatch[1]);
    if (cMatch[2] !== undefined) next.chamber.target = parseFloat(cMatch[2]);
  }

  const hpMatch = line.match(/(?:^|\s)@:\s*(\d+)/);
  if (hpMatch) next.hotend.power = Math.min(100, Math.round((parseInt(hpMatch[1], 10) / 127) * 100));

  const bpMatch = line.match(/B@:\s*(\d+)/);
  if (bpMatch) next.bed.power = Math.min(100, Math.round((parseInt(bpMatch[1], 10) / 127) * 100));

  return next;
}

/**
 * Parse Marlin M114 response:
 * e.g. X:110.00 Y:110.00 Z:10.00 E:0.00 Count X:8800 Y:8800 Z:4000
 */
export function parsePositionReport(line: string, current: PrinterTelemetry): PrinterTelemetry | null {
  const match = line.match(
    /X:\s*(-?\d+(?:\.\d+)?)\s+Y:\s*(-?\d+(?:\.\d+)?)\s+Z:\s*(-?\d+(?:\.\d+)?)\s+E:\s*(-?\d+(?:\.\d+)?)/
  );
  if (!match) return null;
  return {
    ...current,
    position: {
      x: parseFloat(match[1]),
      y: parseFloat(match[2]),
      z: parseFloat(match[3]),
      e: parseFloat(match[4]),
    },
  };
}

function getParam(line: string, flag: string): number | undefined {
  const re = new RegExp(`(?:^|\\s)${flag}(-?\\d+(?:\\.\\d+)?)`, 'i');
  const m = line.match(re);
  return m ? parseFloat(m[1]) : undefined;
}

function hasFlag(line: string, flag: string): boolean {
  const re = new RegExp(`(?:^|\\s)${flag}(?:\\s|$)`, 'i');
  return re.test(line);
}

/**
 * Virtual Marlin 2.1 firmware simulator for testing without physical USB hardware.
 */
export class MarlinSimulator {
  private telemetry: PrinterTelemetry;
  private settings: MachineSettings;
  private callbacks: SerialCallbacks;
  private timerId: number | null = null;
  private mesh: number[][] = [
    [-0.08, -0.02, 0.03, 0.01, -0.04],
    [-0.05, 0.01, 0.06, 0.04, -0.01],
    [-0.02, 0.04, 0.08, 0.05, 0.00],
    [-0.04, 0.02, 0.05, 0.02, -0.03],
    [-0.09, -0.03, 0.01, -0.02, -0.07],
  ];
  private halted = false;
  private lineCounter = 0;

  constructor(settings: MachineSettings, callbacks: SerialCallbacks) {
    this.settings = settings;
    this.callbacks = callbacks;
    this.telemetry = createInitialTelemetry(settings);
  }

  updateSettings(settings: MachineSettings) {
    this.settings = settings;
  }

  getTelemetry(): PrinterTelemetry {
    return this.telemetry;
  }

  start() {
    this.halted = false;
    this.callbacks.onLine('sys', 'Virtual Marlin 2.1.2.4 USB serial bridge ready');
    this.callbacks.onLine('rx', 'start');
    this.callbacks.onLine('rx', 'echo:Marlin 2.1.2.4');
    this.callbacks.onLine('rx', 'echo:Last Updated: 2026-10-12 | Author: MarlinDeck Virtual MCU');
    this.callbacks.onLine('rx', 'echo:SD card ok');
    this.callbacks.onTelemetry({ ...this.telemetry });

    this.timerId = window.setInterval(() => this.stepPhysics(), 350);
  }

  stop() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private stepPhysics() {
    if (this.halted) return;
    const dt = 0.35;
    const ambient = 24.5;

    const updateHeater = (
      h: { actual: number; target: number; power: number },
      heatRate: number,
      coolRate: number
    ) => {
      const err = h.target > 0 ? h.target - h.actual : ambient - h.actual;
      if (h.target > 0) {
        if (err > 1.5) {
          h.power = Math.min(100, Math.round(45 + err * 3.2));
          h.actual += Math.min(err, (h.power / 100) * heatRate * dt);
        } else if (err < -1.0) {
          h.power = 0;
          h.actual += Math.max(err, -(h.actual - ambient) * coolRate * dt - 0.15 * dt);
        } else {
          // Steady PID oscillation around setpoint
          const jitter = (Math.random() - 0.5) * 0.35;
          h.actual = h.target + jitter;
          h.power = Math.max(8, Math.min(58, Math.round((h.target - ambient) * 0.24)));
        }
      } else {
        h.power = 0;
        if (h.actual > ambient + 0.05) {
          h.actual -= (h.actual - ambient) * coolRate * dt;
        } else {
          h.actual = ambient + (Math.random() - 0.5) * 0.12;
        }
      }
      h.actual = Math.round(h.actual * 10) / 10;
    };

    updateHeater(this.telemetry.hotend, 4.6, 0.045);
    updateHeater(this.telemetry.bed, 1.35, 0.022);
    updateHeater(this.telemetry.chamber, 0.45, 0.012);

    this.callbacks.onTelemetry({
      ...this.telemetry,
      position: { ...this.telemetry.position },
      homed: { ...this.telemetry.homed },
      hotend: { ...this.telemetry.hotend },
      bed: { ...this.telemetry.bed },
      chamber: { ...this.telemetry.chamber },
    });
  }

  sendCommand(rawCommand: string, options?: { isPoll?: boolean; useChecksum?: boolean }) {
    const clean = rawCommand.split(';')[0].trim();
    if (!clean) return;

    const txText = options?.useChecksum
      ? frameWithChecksum(clean, ++this.lineCounter)
      : clean;

    this.callbacks.onLine('tx', txText, options?.isPoll);

    const upper = clean.toUpperCase();
    const token = upper.split(/\s+/)[0];

    if (token === 'M112') {
      this.halted = true;
      this.telemetry.hotend.target = 0;
      this.telemetry.hotend.power = 0;
      this.telemetry.bed.target = 0;
      this.telemetry.bed.power = 0;
      this.telemetry.fanSpeed = 0;
      this.telemetry.steppersEnabled = false;
      this.telemetry.statusMessage = 'EMERGENCY HALT (M112)';
      this.callbacks.onLine('err', 'Error:Printer halted. kill() called!');
      this.callbacks.onTelemetry({ ...this.telemetry });
      return;
    }

    if (token === 'M999') {
      this.halted = false;
      this.telemetry.statusMessage = 'Printer Ready';
      this.callbacks.onLine('rx', 'echo:Resetting error state');
      this.callbacks.onLine('ok', 'ok');
      this.callbacks.onTelemetry({ ...this.telemetry });
      return;
    }

    if (this.halted) {
      this.callbacks.onLine('err', 'Error:Printer halted — send M999 to resume');
      return;
    }

    switch (token) {
      case 'M105': {
        const hp = Math.round((this.telemetry.hotend.power / 100) * 127);
        const bp = Math.round((this.telemetry.bed.power / 100) * 127);
        const line = `ok T:${this.telemetry.hotend.actual.toFixed(1)} /${this.telemetry.hotend.target.toFixed(1)} B:${this.telemetry.bed.actual.toFixed(1)} /${this.telemetry.bed.target.toFixed(1)} C:${this.telemetry.chamber.actual.toFixed(1)} /${this.telemetry.chamber.target.toFixed(1)} @:${hp} B@:${bp}`;
        this.callbacks.onLine('ok', line, options?.isPoll);
        return;
      }

      case 'M114': {
        const p = this.telemetry.position;
        const sx = Math.round(p.x * this.telemetry.stepsPerMm.x);
        const sy = Math.round(p.y * this.telemetry.stepsPerMm.y);
        const sz = Math.round(p.z * this.telemetry.stepsPerMm.z);
        this.callbacks.onLine(
          'rx',
          `X:${p.x.toFixed(2)} Y:${p.y.toFixed(2)} Z:${p.z.toFixed(2)} E:${p.e.toFixed(2)} Count X:${sx} Y:${sy} Z:${sz}`,
          options?.isPoll
        );
        this.callbacks.onLine('ok', 'ok', options?.isPoll);
        return;
      }

      case 'M115': {
        this.callbacks.onLine(
          'rx',
          `FIRMWARE_NAME:${this.telemetry.firmwareName} PROTOCOL_VERSION:1.0 MACHINE_TYPE:${this.settings.profileName} EXTRUDER_COUNT:1 UUID:md-sim-92f4`
        );
        this.callbacks.onLine('rx', 'Cap:SERIAL_XON_XOFF:0');
        this.callbacks.onLine('rx', 'Cap:AUTOLEVEL:1');
        this.callbacks.onLine('rx', 'Cap:EEPROM:1');
        this.callbacks.onLine('rx', 'Cap:PID:1');
        this.callbacks.onLine('rx', 'Cap:PROGRESS:1');
        this.callbacks.onLine('rx', 'Cap:AUTOREPORT_TEMP:1');
        this.callbacks.onLine('ok', 'ok');
        return;
      }

      case 'M119': {
        this.callbacks.onLine('rx', 'Reporting endstop status');
        this.callbacks.onLine('rx', `x_min: ${this.telemetry.position.x <= 0.1 ? 'TRIGGERED' : 'open'}`);
        this.callbacks.onLine('rx', `y_min: ${this.telemetry.position.y <= 0.1 ? 'TRIGGERED' : 'open'}`);
        this.callbacks.onLine('rx', `z_min: ${this.telemetry.position.z <= 0.1 ? 'TRIGGERED' : 'open'}`);
        this.callbacks.onLine('ok', 'ok');
        return;
      }

      case 'G90':
        this.telemetry.absoluteMode = true;
        break;
      case 'G91':
        this.telemetry.absoluteMode = false;
        break;
      case 'M82':
        this.telemetry.extruderAbsolute = true;
        break;
      case 'M83':
        this.telemetry.extruderAbsolute = false;
        break;
      case 'G20':
        this.telemetry.metricUnits = false;
        break;
      case 'G21':
        this.telemetry.metricUnits = true;
        break;

      case 'G92': {
        const x = getParam(upper, 'X');
        const y = getParam(upper, 'Y');
        const z = getParam(upper, 'Z');
        const e = getParam(upper, 'E');
        if (x !== undefined) this.telemetry.position.x = x;
        if (y !== undefined) this.telemetry.position.y = y;
        if (z !== undefined) this.telemetry.position.z = z;
        if (e !== undefined) this.telemetry.position.e = e;
        break;
      }

      case 'G28': {
        const hx = hasFlag(upper, 'X');
        const hy = hasFlag(upper, 'Y');
        const hz = hasFlag(upper, 'Z');
        const all = !hx && !hy && !hz;
        const originX = this.settings.origin === 'center' ? 0 : 0;
        const originY = this.settings.origin === 'center' ? 0 : 0;
        if (all || hx) {
          this.telemetry.position.x = originX;
          this.telemetry.homed.x = true;
        }
        if (all || hy) {
          this.telemetry.position.y = originY;
          this.telemetry.homed.y = true;
        }
        if (all || hz) {
          this.telemetry.position.z = all ? 10 : 0;
          this.telemetry.homed.z = true;
        }
        this.telemetry.steppersEnabled = true;
        this.telemetry.statusMessage = 'Homed OK';
        this.callbacks.onLine('rx', `X:${this.telemetry.position.x.toFixed(2)} Y:${this.telemetry.position.y.toFixed(2)} Z:${this.telemetry.position.z.toFixed(2)} E:${this.telemetry.position.e.toFixed(2)}`);
        break;
      }

      case 'G0':
      case 'G1':
      case 'G2':
      case 'G3': {
        const scale = this.telemetry.metricUnits ? 1 : 25.4;
        const dx = getParam(upper, 'X');
        const dy = getParam(upper, 'Y');
        const dz = getParam(upper, 'Z');
        const de = getParam(upper, 'E');
        const minX = this.settings.origin === 'center' ? -this.settings.bedX / 2 : 0;
        const maxX = this.settings.origin === 'center' ? this.settings.bedX / 2 : this.settings.bedX;
        const minY = this.settings.origin === 'center' ? -this.settings.bedY / 2 : 0;
        const maxY = this.settings.origin === 'center' ? this.settings.bedY / 2 : this.settings.bedY;

        if (dx !== undefined) {
          const val = this.telemetry.absoluteMode ? dx * scale : this.telemetry.position.x + dx * scale;
          this.telemetry.position.x = Math.max(minX, Math.min(maxX, val));
        }
        if (dy !== undefined) {
          const val = this.telemetry.absoluteMode ? dy * scale : this.telemetry.position.y + dy * scale;
          this.telemetry.position.y = Math.max(minY, Math.min(maxY, val));
        }
        if (dz !== undefined) {
          const val = this.telemetry.absoluteMode ? dz * scale : this.telemetry.position.z + dz * scale;
          this.telemetry.position.z = Math.max(0, Math.min(this.settings.buildZ, val));
        }
        if (de !== undefined) {
          const val = this.telemetry.extruderAbsolute && this.telemetry.absoluteMode
            ? de * scale
            : this.telemetry.position.e + de * scale;
          this.telemetry.position.e = Math.round(val * 1000) / 1000;
        }
        this.telemetry.steppersEnabled = true;
        break;
      }

      case 'G29': {
        this.callbacks.onLine('rx', 'Bilinear Leveling Grid:');
        this.callbacks.onLine('rx', '      0      1      2      3      4');
        this.mesh.forEach((row, i) => {
          this.callbacks.onLine('rx', ` ${i} ${row.map((v) => (v >= 0 ? `+${v.toFixed(3)}` : v.toFixed(3))).join(' ')}`);
        });
        this.telemetry.bedLevelingEnabled = true;
        this.telemetry.statusMessage = 'Bed mesh updated';
        break;
      }

      case 'G30': {
        const px = getParam(upper, 'X') ?? this.telemetry.position.x;
        const py = getParam(upper, 'Y') ?? this.telemetry.position.y;
        const zSample = (Math.sin(px * 0.02) * 0.04 + Math.cos(py * 0.02) * 0.03).toFixed(3);
        this.callbacks.onLine('rx', `Bed X: ${px.toFixed(2)} Y: ${py.toFixed(2)} Z: ${zSample}`);
        break;
      }

      case 'M104':
      case 'M109': {
        const s = getParam(upper, 'S') ?? getParam(upper, 'R');
        if (s !== undefined) {
          this.telemetry.hotend.target = Math.max(0, Math.min(this.settings.maxHotendTemp, s));
          this.telemetry.statusMessage = s > 0 ? `Heating hotend to ${s}°C` : 'Hotend off';
        }
        break;
      }

      case 'M140':
      case 'M190': {
        const s = getParam(upper, 'S') ?? getParam(upper, 'R');
        if (s !== undefined) {
          this.telemetry.bed.target = Math.max(0, Math.min(this.settings.maxBedTemp, s));
          this.telemetry.statusMessage = s > 0 ? `Heating bed to ${s}°C` : 'Bed off';
        }
        break;
      }

      case 'M141':
      case 'M191': {
        const s = getParam(upper, 'S');
        if (s !== undefined) {
          this.telemetry.chamber.target = Math.max(0, Math.min(80, s));
        }
        break;
      }

      case 'M106': {
        const s = getParam(upper, 'S');
        this.telemetry.fanSpeed = Math.max(0, Math.min(255, Math.round(s ?? 255)));
        break;
      }

      case 'M107':
        this.telemetry.fanSpeed = 0;
        break;

      case 'M117': {
        const msg = clean.slice(4).trim();
        if (msg) this.telemetry.statusMessage = msg;
        this.callbacks.onLine('rx', `echo:${msg || 'LCD cleared'}`);
        break;
      }

      case 'M118': {
        const msg = clean.slice(4).trim();
        this.callbacks.onLine('rx', msg || '(empty echo)');
        break;
      }

      case 'M17':
        this.telemetry.steppersEnabled = true;
        break;

      case 'M18':
      case 'M84':
        this.telemetry.steppersEnabled = false;
        this.telemetry.statusMessage = 'Steppers disabled';
        break;

      case 'M220': {
        const s = getParam(upper, 'S');
        if (s !== undefined) this.telemetry.feedratePercent = Math.max(10, Math.min(500, s));
        break;
      }

      case 'M221': {
        const s = getParam(upper, 'S');
        if (s !== undefined) this.telemetry.flowPercent = Math.max(10, Math.min(300, s));
        break;
      }

      case 'M92': {
        const x = getParam(upper, 'X');
        const y = getParam(upper, 'Y');
        const z = getParam(upper, 'Z');
        const e = getParam(upper, 'E');
        if (x !== undefined) this.telemetry.stepsPerMm.x = x;
        if (y !== undefined) this.telemetry.stepsPerMm.y = y;
        if (z !== undefined) this.telemetry.stepsPerMm.z = z;
        if (e !== undefined) this.telemetry.stepsPerMm.e = e;
        break;
      }

      case 'M290': {
        const z = getParam(upper, 'Z');
        if (z !== undefined) this.telemetry.zOffset = Math.round((this.telemetry.zOffset + z) * 1000) / 1000;
        break;
      }

      case 'M301': {
        const p = getParam(upper, 'P');
        const i = getParam(upper, 'I');
        const d = getParam(upper, 'D');
        if (p !== undefined) this.telemetry.pidHotend.p = p;
        if (i !== undefined) this.telemetry.pidHotend.i = i;
        if (d !== undefined) this.telemetry.pidHotend.d = d;
        break;
      }

      case 'M303': {
        const isBed = getParam(upper, 'E') === -1;
        this.callbacks.onLine('rx', `PID Autotune start (${isBed ? 'Bed' : 'Hotend'})`);
        this.callbacks.onLine('rx', isBed ? 'Kp: 45.82 Ki: 7.41 Kd: 70.95' : 'Kp: 21.95 Ki: 1.58 Kd: 76.22');
        this.callbacks.onLine('rx', 'PID Autotune finished! Put the last Kp, Ki and Kd constants from below into Configuration.h');
        break;
      }

      case 'M304': {
        const p = getParam(upper, 'P');
        const i = getParam(upper, 'I');
        const d = getParam(upper, 'D');
        if (p !== undefined) this.telemetry.pidBed.p = p;
        if (i !== undefined) this.telemetry.pidBed.i = i;
        if (d !== undefined) this.telemetry.pidBed.d = d;
        break;
      }

      case 'M420': {
        const s = getParam(upper, 'S');
        if (s !== undefined) this.telemetry.bedLevelingEnabled = s === 1;
        this.callbacks.onLine('rx', `echo:Bed Leveling ${this.telemetry.bedLevelingEnabled ? 'ON' : 'OFF'}`);
        break;
      }

      case 'M500':
        this.callbacks.onLine('rx', 'echo:Settings Stored (682 bytes; crc 42191)');
        this.telemetry.statusMessage = 'EEPROM saved';
        break;

      case 'M501':
        this.callbacks.onLine('rx', 'echo:Settings Loaded from EEPROM');
        break;

      case 'M502':
        this.telemetry.stepsPerMm = { x: 80, y: 80, z: 400, e: 93 };
        this.telemetry.zOffset = -1.85;
        this.callbacks.onLine('rx', 'echo:Hardcoded Default Settings Loaded');
        break;

      case 'M503': {
        const t = this.telemetry;
        this.callbacks.onLine('rx', 'echo:  G21    ; Units in mm (mm)');
        this.callbacks.onLine('rx', `echo:  M92 X${t.stepsPerMm.x.toFixed(2)} Y${t.stepsPerMm.y.toFixed(2)} Z${t.stepsPerMm.z.toFixed(2)} E${t.stepsPerMm.e.toFixed(2)}`);
        this.callbacks.onLine('rx', `echo:  M220 S${t.feedratePercent}`);
        this.callbacks.onLine('rx', `echo:  M221 S${t.flowPercent}`);
        this.callbacks.onLine('rx', `echo:  M301 P${t.pidHotend.p.toFixed(2)} I${t.pidHotend.i.toFixed(2)} D${t.pidHotend.d.toFixed(2)}`);
        this.callbacks.onLine('rx', `echo:  M304 P${t.pidBed.p.toFixed(2)} I${t.pidBed.i.toFixed(2)} D${t.pidBed.d.toFixed(2)}`);
        this.callbacks.onLine('rx', `echo:  M420 S${t.bedLevelingEnabled ? 1 : 0} Z10.00`);
        this.callbacks.onLine('rx', `echo:  M851 X-44.00 Y-7.00 Z${t.zOffset.toFixed(2)}`);
        this.callbacks.onLine('rx', `echo:  M900 K${t.linearAdvance.toFixed(3)}`);
        this.callbacks.onLine('rx', `echo:  M906 X${t.tmcCurrents.x} Y${t.tmcCurrents.y} Z${t.tmcCurrents.z} E${t.tmcCurrents.e}`);
        break;
      }

      case 'M851': {
        const z = getParam(upper, 'Z');
        if (z !== undefined) this.telemetry.zOffset = z;
        this.callbacks.onLine('rx', `  M851 X-44.00 Y-7.00 Z${this.telemetry.zOffset.toFixed(2)}`);
        break;
      }

      case 'M900': {
        const k = getParam(upper, 'K');
        if (k !== undefined) this.telemetry.linearAdvance = k;
        this.callbacks.onLine('rx', `echo:Advance K=${this.telemetry.linearAdvance.toFixed(3)}`);
        break;
      }

      case 'M906': {
        const x = getParam(upper, 'X');
        const y = getParam(upper, 'Y');
        const z = getParam(upper, 'Z');
        const e = getParam(upper, 'E');
        if (x !== undefined) this.telemetry.tmcCurrents.x = x;
        if (y !== undefined) this.telemetry.tmcCurrents.y = y;
        if (z !== undefined) this.telemetry.tmcCurrents.z = z;
        if (e !== undefined) this.telemetry.tmcCurrents.e = e;
        break;
      }

      case 'M20':
        this.callbacks.onLine('rx', 'Begin file list');
        this.callbacks.onLine('rx', 'CALIBR~1.GCO 28412');
        this.callbacks.onLine('rx', 'BENCHY~1.GCO 1842304');
        this.callbacks.onLine('rx', 'FIRST_~1.GCO 12944');
        this.callbacks.onLine('rx', 'End file list');
        break;

      case 'M48':
        this.callbacks.onLine('rx', 'M48 Z-Probe Repeatability Test');
        this.callbacks.onLine('rx', 'Mean: -0.002100 Min: -0.008 Max: 0.004 Range: 0.012');
        this.callbacks.onLine('rx', 'Standard Deviation: 0.003421');
        break;

      case 'M122':
        this.callbacks.onLine('rx', 'TMC2209 Driver Status: X:OK Y:OK Z:OK E:OK (StealthChop enabled)');
        break;

      case 'M600':
        this.telemetry.position.x = 10;
        this.telemetry.position.y = 10;
        this.telemetry.position.z = Math.min(this.settings.buildZ, this.telemetry.position.z + 20);
        this.telemetry.statusMessage = 'Paused for Filament Change';
        this.callbacks.onLine('rx', '//action:paused filament_change');
        break;

      case 'T0':
      case 'T1':
      case 'T2':
      case 'T3':
      case 'T4':
      case 'T5':
        this.telemetry.activeTool = parseInt(token.slice(1), 10);
        break;

      default:
        break;
    }

    this.callbacks.onLine('ok', 'ok', options?.isPoll);
    this.callbacks.onTelemetry({
      ...this.telemetry,
      position: { ...this.telemetry.position },
      homed: { ...this.telemetry.homed },
      hotend: { ...this.telemetry.hotend },
      bed: { ...this.telemetry.bed },
      chamber: { ...this.telemetry.chamber },
    });
  }
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

/**
 * Direct USB Serial bridge using the Web Serial API (Chrome/Edge on Windows 10/11).
 */
export class WebSerialBridge {
  private port: SerialPortLike | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private callbacks: SerialCallbacks;
  private telemetry: PrinterTelemetry;
  private pollTimer: number | null = null;
  private lineCounter = 0;
  private reading = false;
  private textDecoder = new TextDecoder();
  private textEncoder = new TextEncoder();

  constructor(settings: MachineSettings, callbacks: SerialCallbacks) {
    this.callbacks = callbacks;
    this.telemetry = createInitialTelemetry(settings);
  }

  async connect(settings: MachineSettings): Promise<void> {
    if (!isWebSerialSupported()) {
      throw new Error('Web Serial API is not available. Use Chrome or Edge on Windows to connect via USB.');
    }
    const navSerial = (navigator as unknown as { serial: { requestPort(): Promise<SerialPortLike> } }).serial;
    const port = await navSerial.requestPort();
    await port.open({ baudRate: settings.baudRate });
    this.port = port;

    if (settings.dtrResetOnConnect && port.setSignals) {
      try {
        await port.setSignals({ dataTerminalReady: false, requestToSend: false });
        await new Promise((r) => setTimeout(r, 120));
        await port.setSignals({ dataTerminalReady: true, requestToSend: true });
      } catch {
        // Some USB-UART adapters ignore signal toggling
      }
    }

    if (port.writable) {
      this.writer = port.writable.getWriter();
    }

    this.callbacks.onLine('sys', `Connected via USB Serial at ${settings.baudRate} baud`);
    this.reading = true;
    void this.readLoop();

    // Send initial probe commands
    window.setTimeout(() => {
      void this.sendCommand('M115');
      void this.sendCommand('M105', { isPoll: true });
      void this.sendCommand('M114', { isPoll: true });
    }, 600);

    this.startPolling(settings.pollIntervalMs);
  }

  startPolling(intervalMs: number) {
    if (this.pollTimer !== null) window.clearInterval(this.pollTimer);
    if (intervalMs <= 0) return;
    this.pollTimer = window.setInterval(() => {
      if (!this.reading) return;
      void this.sendCommand('M105', { isPoll: true });
      void this.sendCommand('M114', { isPoll: true });
    }, Math.max(500, intervalMs));
  }

  private async readLoop() {
    if (!this.port?.readable) return;
    let buffer = '';
    try {
      this.reader = this.port.readable.getReader();
      while (this.reading) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (value) {
          buffer += this.textDecoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? '';
          for (const raw of lines) {
            const line = raw.trim();
            if (!line) continue;
            this.handleIncomingLine(line);
          }
        }
      }
    } catch (err) {
      if (this.reading) {
        this.callbacks.onLine('err', `USB read error: ${err instanceof Error ? err.message : String(err)}`);
        this.callbacks.onDisconnect('Read stream closed');
      }
    } finally {
      this.reader?.releaseLock();
      this.reader = null;
    }
  }

  private handleIncomingLine(line: string) {
    const tempParsed = parseTemperatureReport(line, this.telemetry);
    if (tempParsed) {
      this.telemetry = tempParsed;
      this.callbacks.onTelemetry(this.telemetry);
      this.callbacks.onLine('ok', line, true);
      return;
    }

    const posParsed = parsePositionReport(line, this.telemetry);
    if (posParsed) {
      this.telemetry = posParsed;
      this.callbacks.onTelemetry(this.telemetry);
      this.callbacks.onLine('rx', line, true);
      return;
    }

    if (line.toLowerCase().startsWith('error:')) {
      this.callbacks.onLine('err', line);
    } else if (line.toLowerCase() === 'ok' || line.toLowerCase().startsWith('ok ')) {
      this.callbacks.onLine('ok', line, line.toLowerCase() === 'ok');
    } else {
      this.callbacks.onLine('rx', line);
    }
  }

  async sendCommand(rawCommand: string, options?: { isPoll?: boolean; useChecksum?: boolean }) {
    const clean = rawCommand.split(';')[0].trim();
    if (!clean || !this.writer) return;
    const payload = options?.useChecksum
      ? frameWithChecksum(clean, ++this.lineCounter)
      : clean;
    this.callbacks.onLine('tx', payload, options?.isPoll);
    try {
      await this.writer.write(this.textEncoder.encode(`${payload}\n`));
    } catch (err) {
      this.callbacks.onLine('err', `USB write error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async disconnect() {
    this.reading = false;
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    try {
      await this.reader?.cancel();
    } catch {
      // ignore
    }
    try {
      this.writer?.releaseLock();
      this.writer = null;
    } catch {
      // ignore
    }
    try {
      await this.port?.close();
    } catch {
      // ignore
    }
    this.port = null;
    this.callbacks.onLine('sys', 'USB serial port disconnected');
  }
}
