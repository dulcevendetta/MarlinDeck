import type { MachineSettings, MacroButton } from '../types/printer';

export interface PrinterProfilePreset {
  id: string;
  name: string;
  bedX: number;
  bedY: number;
  buildZ: number;
  origin: 'corner' | 'center';
  baudRate: number;
}

export const PRINTER_PRESETS: PrinterProfilePreset[] = [
  { id: 'ender3', name: 'Creality Ender 3 / V2 / S1', bedX: 220, bedY: 220, buildZ: 250, origin: 'corner', baudRate: 115200 },
  { id: 'prusa_mk4', name: 'Prusa MK3S+ / MK4', bedX: 250, bedY: 210, buildZ: 220, origin: 'corner', baudRate: 115200 },
  { id: 'voron_24', name: 'Voron 2.4 (300mm)', bedX: 300, bedY: 300, buildZ: 300, origin: 'corner', baudRate: 250000 },
  { id: 'bambu_256', name: '256×256 CoreXY', bedX: 256, bedY: 256, buildZ: 256, origin: 'corner', baudRate: 250000 },
  { id: 'cr10', name: 'Creality CR-10 / Large', bedX: 300, bedY: 300, buildZ: 400, origin: 'corner', baudRate: 115200 },
  { id: 'delta_240', name: 'Delta Kossel (Center Origin)', bedX: 240, bedY: 240, buildZ: 280, origin: 'center', baudRate: 250000 },
];

export const BAUD_RATES = [9600, 19200, 38400, 57600, 115200, 230400, 250000, 500000, 921600];

export const DEFAULT_SETTINGS: MachineSettings = {
  profileName: 'Creality Ender 3 / V2 / S1',
  bedX: 220,
  bedY: 220,
  buildZ: 250,
  origin: 'corner',
  baudRate: 115200,
  pollIntervalMs: 1200,
  useChecksums: false,
  dtrResetOnConnect: true,
  maxHotendTemp: 300,
  maxBedTemp: 120,
  defaultJogFeedrate: 3000,
  defaultZFeedrate: 600,
  defaultEFeedrate: 300,
};

export const DEFAULT_MACROS: MacroButton[] = [
  {
    id: 'macro-preheat-pla',
    name: 'Preheat PLA',
    category: 'Thermal',
    gcode: 'M140 S60\nM104 S205\nM117 Preheating PLA...',
    color: 'amber',
    shortcut: '1',
    pinToCockpit: true,
    description: 'Set hotend to 205°C and bed to 60°C without waiting.',
  },
  {
    id: 'macro-preheat-petg',
    name: 'Preheat PETG',
    category: 'Thermal',
    gcode: 'M140 S80\nM104 S240\nM117 Preheating PETG...',
    color: 'cyan',
    shortcut: '2',
    pinToCockpit: true,
    description: 'Set hotend to 240°C and bed to 80°C.',
  },
  {
    id: 'macro-cooldown',
    name: 'Cooldown All',
    category: 'Thermal',
    gcode: 'M104 S0\nM140 S0\nM106 S0\nM117 Cooling Down',
    color: 'slate',
    shortcut: '3',
    pinToCockpit: true,
    description: 'Turn off hotend, heated bed, and part cooling fan.',
  },
  {
    id: 'macro-home-center',
    name: 'Home & Center',
    category: 'Motion',
    gcode: 'G28\nG90\nG0 X110 Y110 Z25 F3600\nM114',
    color: 'emerald',
    shortcut: '4',
    pinToCockpit: true,
    description: 'Home all axes and park nozzle above bed center.',
  },
  {
    id: 'macro-bed-mesh',
    name: 'Auto Bed Level',
    category: 'Calibration',
    gcode: 'G28\nG29\nM500\nM420 S1',
    color: 'cyan',
    confirmBeforeRun: true,
    pinToCockpit: true,
    description: 'Home, probe bed mesh, save to EEPROM, and enable leveling.',
  },
  {
    id: 'macro-filament-change',
    name: 'Filament Change',
    category: 'Filament',
    gcode: 'M117 Filament Change\nM600',
    color: 'amber',
    confirmBeforeRun: true,
    pinToCockpit: true,
    description: 'Trigger Marlin M600 park, retract, and purge sequence.',
  },
  {
    id: 'macro-present-print',
    name: 'Present Bed',
    category: 'Motion',
    gcode: 'G91\nG0 Z15 F600\nG90\nG0 X10 Y210 F3000\nM84',
    color: 'slate',
    pinToCockpit: false,
    description: 'Lift Z, slide bed forward for part removal, disable steppers.',
  },
  {
    id: 'macro-pid-pla',
    name: 'PID Tune 210°C',
    category: 'Calibration',
    gcode: 'M106 S128\nM303 E0 S210 C8 U1\nM500',
    color: 'rose',
    confirmBeforeRun: true,
    pinToCockpit: false,
    description: 'Run 8-cycle PID autotune at 210°C with 50% fan and save.',
  },
  {
    id: 'macro-purge-line',
    name: 'Prime & Purge',
    category: 'Filament',
    gcode: 'G92 E0\nG1 Z0.28 F600\nG1 X10 Y20 F3000\nG1 X10 Y160 E12 F1200\nG1 X12 Y160 F3000\nG1 X12 Y20 E24 F1200\nG92 E0\nG1 Z2 F600',
    color: 'amber',
    confirmBeforeRun: true,
    pinToCockpit: false,
    description: 'Print a two-pass nozzle prime line along the left edge.',
  },
  {
    id: 'macro-diagnostics',
    name: 'Dump Diagnostics',
    category: 'System',
    gcode: 'M115\nM114\nM119\nM503',
    color: 'emerald',
    pinToCockpit: false,
    description: 'Query firmware info, position, endstops, and EEPROM settings.',
  },
];
