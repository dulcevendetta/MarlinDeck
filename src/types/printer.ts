export type ConnectionMode = 'simulator' | 'usb';
export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export type WorkspaceTab = 'control' | 'commands' | 'gcode' | 'macros' | 'settings';

export type TerminalDirection = 'tx' | 'rx' | 'ok' | 'err' | 'sys';

export interface TerminalEntry {
  id: number;
  timestamp: string;
  direction: TerminalDirection;
  text: string;
  isPoll?: boolean;
}

export interface AxisPosition {
  x: number;
  y: number;
  z: number;
  e: number;
}

export interface HomedState {
  x: boolean;
  y: boolean;
  z: boolean;
}

export interface HeaterReading {
  actual: number;
  target: number;
  power: number; // 0..127 or 0..255 raw @ value normalized to 0..100%
}

export interface TemperatureSample {
  time: number; // unix ms
  label: string;
  hotend: number;
  hotendTarget: number;
  bed: number;
  bedTarget: number;
  chamber: number;
  chamberTarget: number;
  hotendPower: number;
  bedPower: number;
}

export interface PrinterTelemetry {
  position: AxisPosition;
  homed: HomedState;
  absoluteMode: boolean; // G90 / G91
  extruderAbsolute: boolean; // M82 / M83
  metricUnits: boolean; // G21 / G20
  hotend: HeaterReading;
  bed: HeaterReading;
  chamber: HeaterReading;
  fanSpeed: number; // 0..255
  feedratePercent: number; // M220
  flowPercent: number; // M221
  steppersEnabled: boolean;
  sdPrinting: boolean;
  sdProgress: number; // 0..100
  statusMessage: string; // M117 message
  firmwareName: string;
  activeTool: number; // T0..T5
  bedLevelingEnabled: boolean;
  zOffset: number; // M851
  stepsPerMm: AxisPosition; // M92
  linearAdvance: number; // M900 K
  pidHotend: { p: number; i: number; d: number };
  pidBed: { p: number; i: number; d: number };
  tmcCurrents: { x: number; y: number; z: number; e: number };
}

export interface MacroButton {
  id: string;
  name: string;
  category: string;
  gcode: string;
  color: 'amber' | 'cyan' | 'emerald' | 'rose' | 'slate';
  shortcut?: string;
  confirmBeforeRun?: boolean;
  pinToCockpit: boolean;
  description?: string;
}

export type BedOrigin = 'corner' | 'center';

export interface MachineSettings {
  profileName: string;
  bedX: number;
  bedY: number;
  buildZ: number;
  origin: BedOrigin;
  baudRate: number;
  pollIntervalMs: number;
  useChecksums: boolean;
  dtrResetOnConnect: boolean;
  maxHotendTemp: number;
  maxBedTemp: number;
  defaultJogFeedrate: number;
  defaultZFeedrate: number;
  defaultEFeedrate: number;
}

export type MarlinCategory =
  | 'Motion & Homing'
  | 'Thermal & PID'
  | 'Extrusion & Filament'
  | 'Tuning & Steppers'
  | 'Bed Leveling & Probe'
  | 'SD Card & Host'
  | 'Hardware, Fans & LCD'
  | 'EEPROM & Diagnostics'
  | 'Toolhead & Mixing';

export interface MarlinParam {
  flag: string;
  label: string;
  type: 'number' | 'string' | 'boolean';
  defaultValue?: string;
  placeholder?: string;
  unit?: string;
  description: string;
}

export interface MarlinCommandDef {
  code: string;
  group: 'G' | 'M' | 'T';
  title: string;
  category: MarlinCategory;
  description: string;
  syntax: string;
  params: MarlinParam[];
  example?: string;
  notes?: string;
  danger?: 'caution' | 'critical';
}

export interface GCodeMove {
  lineIndex: number;
  raw: string;
  layer: number;
  x1: number;
  y1: number;
  z1: number;
  x2: number;
  y2: number;
  z2: number;
  type: 'extrude' | 'travel' | 'retract';
  feedrate: number;
  eDelta: number;
}

export interface GCodeLayerMeta {
  layer: number;
  z: number;
  startMoveIndex: number;
  endMoveIndex: number;
  extrudeMoves: number;
  travelMoves: number;
}

export interface ParsedGCode {
  name: string;
  source: string;
  lines: string[];
  moves: GCodeMove[];
  layers: GCodeLayerMeta[];
  totalLayers: number;
  estimatedSeconds: number;
  filamentMm: number;
  filamentGrams: number;
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
  };
  stats: {
    totalLines: number;
    extrudeMoves: number;
    travelMoves: number;
    retractions: number;
    maxFeedrate: number;
  };
}

export interface PrintJobState {
  status: 'idle' | 'printing' | 'paused' | 'completed' | 'cancelled';
  currentLine: number;
  totalLines: number;
  currentLayer: number;
  startedAt: number | null;
  elapsedSec: number;
  speedMultiplier: number; // simulator speed
}
