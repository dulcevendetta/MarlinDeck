import type { MarlinCategory, MarlinCommandDef } from '../types/printer';

export const MARLIN_CATEGORIES: MarlinCategory[] = [
  'Motion & Homing',
  'Thermal & PID',
  'Extrusion & Filament',
  'Tuning & Steppers',
  'Bed Leveling & Probe',
  'SD Card & Host',
  'Hardware, Fans & LCD',
  'EEPROM & Diagnostics',
  'Toolhead & Mixing',
];

const c = (
  code: string,
  title: string,
  category: MarlinCategory,
  description: string,
  syntax: string,
  params: MarlinCommandDef['params'] = [],
  opts: Partial<Pick<MarlinCommandDef, 'example' | 'notes' | 'danger'>> = {}
): MarlinCommandDef => ({
  code,
  group: code.startsWith('G') ? 'G' : code.startsWith('T') ? 'T' : 'M',
  title,
  category,
  description,
  syntax,
  params,
  ...opts,
});

export const MARLIN_COMMANDS: MarlinCommandDef[] = [
  // ==================== MOTION & HOMING ====================
  c('G0', 'Rapid Linear Move', 'Motion & Homing', 'Non-extrusion rapid positioning move to target coordinates.', 'G0 [X] [Y] [Z] [E] [F]', [
    { flag: 'X', label: 'X Pos', type: 'number', placeholder: '110', unit: 'mm', description: 'Target X coordinate' },
    { flag: 'Y', label: 'Y Pos', type: 'number', placeholder: '110', unit: 'mm', description: 'Target Y coordinate' },
    { flag: 'Z', label: 'Z Pos', type: 'number', placeholder: '10', unit: 'mm', description: 'Target Z coordinate' },
    { flag: 'F', label: 'Feedrate', type: 'number', defaultValue: '3000', unit: 'mm/min', description: 'Movement speed' },
  ], { example: 'G0 X110 Y110 Z20 F3600' }),
  c('G1', 'Controlled Linear Move', 'Motion & Homing', 'Coordinated linear move with optional extrusion and feedrate.', 'G1 [X] [Y] [Z] [E] [F]', [
    { flag: 'X', label: 'X Pos', type: 'number', placeholder: '100', unit: 'mm', description: 'Target X coordinate' },
    { flag: 'Y', label: 'Y Pos', type: 'number', placeholder: '100', unit: 'mm', description: 'Target Y coordinate' },
    { flag: 'Z', label: 'Z Pos', type: 'number', placeholder: '0.2', unit: 'mm', description: 'Target Z coordinate' },
    { flag: 'E', label: 'Extrude', type: 'number', placeholder: '5', unit: 'mm', description: 'Filament position or delta' },
    { flag: 'F', label: 'Feedrate', type: 'number', defaultValue: '1800', unit: 'mm/min', description: 'Move speed' },
  ], { example: 'G1 X50 Y50 E4.2 F1800' }),
  c('G2', 'Clockwise Arc Move', 'Motion & Homing', 'Move along a clockwise circular arc in the active plane.', 'G2 [X] [Y] [I] [J] [R] [E] [F]', [
    { flag: 'X', label: 'End X', type: 'number', defaultValue: '140', unit: 'mm', description: 'Target X end point' },
    { flag: 'Y', label: 'End Y', type: 'number', defaultValue: '110', unit: 'mm', description: 'Target Y end point' },
    { flag: 'I', label: 'Center I', type: 'number', defaultValue: '15', unit: 'mm', description: 'X offset to arc center' },
    { flag: 'J', label: 'Center J', type: 'number', defaultValue: '0', unit: 'mm', description: 'Y offset to arc center' },
    { flag: 'F', label: 'Feedrate', type: 'number', defaultValue: '1500', unit: 'mm/min', description: 'Arc speed' },
  ], { example: 'G2 X140 Y110 I15 J0 F1500' }),
  c('G3', 'Counter-Clockwise Arc Move', 'Motion & Homing', 'Move along a counter-clockwise circular arc in the active plane.', 'G3 [X] [Y] [I] [J] [R] [E] [F]', [
    { flag: 'X', label: 'End X', type: 'number', defaultValue: '110', unit: 'mm', description: 'Target X end point' },
    { flag: 'Y', label: 'End Y', type: 'number', defaultValue: '140', unit: 'mm', description: 'Target Y end point' },
    { flag: 'I', label: 'Center I', type: 'number', defaultValue: '0', unit: 'mm', description: 'X offset to arc center' },
    { flag: 'J', label: 'Center J', type: 'number', defaultValue: '15', unit: 'mm', description: 'Y offset to arc center' },
    { flag: 'F', label: 'Feedrate', type: 'number', defaultValue: '1500', unit: 'mm/min', description: 'Arc speed' },
  ]),
  c('G4', 'Dwell / Pause', 'Motion & Homing', 'Pause the command queue for a specified duration.', 'G4 [P<ms>] [S<sec>]', [
    { flag: 'P', label: 'Milliseconds', type: 'number', placeholder: '500', unit: 'ms', description: 'Pause duration in ms' },
    { flag: 'S', label: 'Seconds', type: 'number', defaultValue: '2', unit: 's', description: 'Pause duration in seconds' },
  ], { example: 'G4 S5' }),
  c('G5', 'Bézier Cubic Spline', 'Motion & Homing', 'Execute a smooth cubic Bézier curve move using control points.', 'G5 X Y I J P Q [E] [F]', [
    { flag: 'X', label: 'End X', type: 'number', unit: 'mm', description: 'Endpoint X' },
    { flag: 'Y', label: 'End Y', type: 'number', unit: 'mm', description: 'Endpoint Y' },
    { flag: 'I', label: 'CP1 X', type: 'number', unit: 'mm', description: 'Control point 1 X offset' },
    { flag: 'J', label: 'CP1 Y', type: 'number', unit: 'mm', description: 'Control point 1 Y offset' },
    { flag: 'P', label: 'CP2 X', type: 'number', unit: 'mm', description: 'Control point 2 X offset' },
    { flag: 'Q', label: 'CP2 Y', type: 'number', unit: 'mm', description: 'Control point 2 Y offset' },
  ]),
  c('G6', 'Direct Stepper Move', 'Motion & Homing', 'Direct uninterpolated stepper pulse move (if enabled).', 'G6 [A] [B] [C] [E] [R]', [
    { flag: 'R', label: 'Relative', type: 'boolean', description: 'Relative move flag' },
  ]),
  c('G10', 'Firmware Retract', 'Motion & Homing', 'Retract filament according to M207 firmware settings.', 'G10 [S1]', [
    { flag: 'S', label: 'Swap (1)', type: 'number', placeholder: '1', description: '1 for tool-swap retract' },
  ]),
  c('G11', 'Firmware Recover', 'Motion & Homing', 'Recover filament after G10 retract using M208 settings.', 'G11'),
  c('G12', 'Clean the Nozzle', 'Motion & Homing', 'Run the configured nozzle wiping/brush cleaning sequence.', 'G12 [P<pattern>] [S<strokes>] [T<triangles>]', [
    { flag: 'P', label: 'Pattern', type: 'number', defaultValue: '0', description: '0=Straight, 1=Zigzag, 2=Circle' },
    { flag: 'S', label: 'Strokes', type: 'number', defaultValue: '3', description: 'Number of wipe strokes' },
  ]),
  c('G17', 'XY Arc Plane Select', 'Motion & Homing', 'Select XY plane for G2/G3 arc moves (default).', 'G17'),
  c('G18', 'ZX Arc Plane Select', 'Motion & Homing', 'Select ZX plane for G2/G3 arc moves.', 'G18'),
  c('G19', 'YZ Arc Plane Select', 'Motion & Homing', 'Select YZ plane for G2/G3 arc moves.', 'G19'),
  c('G20', 'Inch Units', 'Motion & Homing', 'Set coordinate units to inches.', 'G20', [], { danger: 'caution' }),
  c('G21', 'Millimeter Units', 'Motion & Homing', 'Set coordinate units to millimeters (standard).', 'G21'),
  c('G26', 'Mesh Validation Pattern', 'Bed Leveling & Probe', 'Print a test mesh pattern to inspect bed leveling accuracy.', 'G26 [B] [H] [F] [K] [L] [O] [P] [Q] [R] [X] [Y]', [
    { flag: 'B', label: 'Bed Temp', type: 'number', defaultValue: '60', unit: '°C', description: 'Bed temperature' },
    { flag: 'H', label: 'Hotend Temp', type: 'number', defaultValue: '205', unit: '°C', description: 'Hotend temperature' },
    { flag: 'P', label: 'Prime mm', type: 'number', defaultValue: '3', unit: 'mm', description: 'Prime length' },
  ], { danger: 'caution' }),
  c('G27', 'Park Toolhead', 'Motion & Homing', 'Park the nozzle at the configured maintenance position.', 'G27 [P<mode>]', [
    { flag: 'P', label: 'Z Mode', type: 'number', defaultValue: '0', description: '0=relative lift if low, 1=min park Z, 2=raise by park Z' },
  ]),
  c('G28', 'Auto Home', 'Motion & Homing', 'Home selected or all axes to their endstops.', 'G28 [X] [Y] [Z] [L] [O] [R<lift>]', [
    { flag: 'X', label: 'Home X', type: 'boolean', description: 'Home X axis' },
    { flag: 'Y', label: 'Home Y', type: 'boolean', description: 'Home Y axis' },
    { flag: 'Z', label: 'Home Z', type: 'boolean', description: 'Home Z axis' },
    { flag: 'O', label: 'Skip if Trusted', type: 'boolean', description: 'Only home untrusted axes' },
  ], { example: 'G28' }),
  c('G29', 'Bed Leveling', 'Bed Leveling & Probe', 'Probe and calibrate the bed leveling mesh (Bilinear / UBL / 3-Point).', 'G29 [P<phase>] [S] [L] [A] [D] [T] [V]', [
    { flag: 'P', label: 'UBL Phase', type: 'number', placeholder: '1', description: 'UBL phase (0-6)' },
    { flag: 'T', label: 'Report Grid', type: 'boolean', description: 'Print mesh topography map' },
    { flag: 'V', label: 'Verbosity', type: 'number', placeholder: '4', description: 'Output detail level' },
  ], { example: 'G29 T' }),
  c('G30', 'Single Z-Probe', 'Bed Leveling & Probe', 'Probe bed height at a single XY location.', 'G30 [X] [Y] [E<engage>]', [
    { flag: 'X', label: 'X Pos', type: 'number', defaultValue: '110', unit: 'mm', description: 'Probe X coordinate' },
    { flag: 'Y', label: 'Y Pos', type: 'number', defaultValue: '110', unit: 'mm', description: 'Probe Y coordinate' },
  ]),
  c('G31', 'Dock Sled Probe', 'Bed Leveling & Probe', 'Dock the Z probe sled.', 'G31'),
  c('G32', 'Undock Sled Probe', 'Bed Leveling & Probe', 'Undock the Z probe sled.', 'G32'),
  c('G33', 'Delta Auto Calibration', 'Bed Leveling & Probe', 'Automatically calibrate delta geometry, endstops, and radius.', 'G33 [P<level>] [T] [V]', [
    { flag: 'P', label: 'Precision Level', type: 'number', defaultValue: '4', description: 'Calibration level 0-10' },
  ]),
  c('G34', 'Z Steppers Auto-Alignment', 'Bed Leveling & Probe', 'Level dual/multi-Z lead screws automatically using the probe.', 'G34 [I<iter>] [T<tol>] [A<amp>]', [
    { flag: 'I', label: 'Iterations', type: 'number', defaultValue: '5', description: 'Max iterations' },
    { flag: 'T', label: 'Tolerance', type: 'number', defaultValue: '0.02', unit: 'mm', description: 'Target Z tolerance' },
  ]),
  c('G35', 'Tramming Assistant', 'Bed Leveling & Probe', 'Probe bed corners and report manual leveling knob turn adjustments.', 'G35 [S<screw_type>]', [
    { flag: 'S', label: 'Screw Type', type: 'number', defaultValue: '30', description: '30=M3 CW, 40=M4 CW, 31=M3 CCW' },
  ]),
  c('G38.2', 'Probe Toward Workpiece', 'Bed Leveling & Probe', 'Move toward target stopping on probe trigger (error if no hit).', 'G38.2 [X] [Y] [Z] [F]', [
    { flag: 'Z', label: 'Target Z', type: 'number', defaultValue: '-5', unit: 'mm', description: 'Max probe Z' },
    { flag: 'F', label: 'Feedrate', type: 'number', defaultValue: '300', unit: 'mm/min', description: 'Probe speed' },
  ]),
  c('G38.3', 'Probe Toward (No Error)', 'Bed Leveling & Probe', 'Same as G38.2 without raising an error if probe does not trigger.', 'G38.3 [X] [Y] [Z] [F]'),
  c('G42', 'Move to Mesh Coordinate', 'Bed Leveling & Probe', 'Move nozzle directly to an indexed bed mesh point.', 'G42 [I] [J] [F]', [
    { flag: 'I', label: 'Grid X Index', type: 'number', defaultValue: '0', description: 'Mesh column index' },
    { flag: 'J', label: 'Grid Y Index', type: 'number', defaultValue: '0', description: 'Mesh row index' },
  ]),
  c('G53', 'Move in Machine Coordinates', 'Motion & Homing', 'Interpret the next move in raw machine coordinate space.', 'G53'),
  c('G54', 'Workspace Coordinate 1', 'Motion & Homing', 'Switch to workspace coordinate system 1.', 'G54'),
  c('G55', 'Workspace Coordinate 2', 'Motion & Homing', 'Switch to workspace coordinate system 2.', 'G55'),
  c('G56', 'Workspace Coordinate 3', 'Motion & Homing', 'Switch to workspace coordinate system 3.', 'G56'),
  c('G57', 'Workspace Coordinate 4', 'Motion & Homing', 'Switch to workspace coordinate system 4.', 'G57'),
  c('G58', 'Workspace Coordinate 5', 'Motion & Homing', 'Switch to workspace coordinate system 5.', 'G58'),
  c('G59', 'Workspace Coordinate 6', 'Motion & Homing', 'Switch to workspace coordinate system 6.', 'G59'),
  c('G60', 'Save Current Position', 'Motion & Homing', 'Save current XYZ coordinates to a named memory slot.', 'G60 [S<slot>]', [
    { flag: 'S', label: 'Slot', type: 'number', defaultValue: '0', description: 'Memory slot index' },
  ]),
  c('G61', 'Return to Saved Position', 'Motion & Homing', 'Move back to a position previously saved with G60.', 'G61 [S<slot>] [F]', [
    { flag: 'S', label: 'Slot', type: 'number', defaultValue: '0', description: 'Memory slot index' },
  ]),
  c('G76', 'Probe Temperature Calibration', 'Bed Leveling & Probe', 'Calibrate probe thermal drift across bed/probe temperatures.', 'G76 [B] [P]', [
    { flag: 'B', label: 'Calibrate Bed', type: 'boolean', description: 'Include bed temp sweep' },
    { flag: 'P', label: 'Calibrate Probe', type: 'boolean', description: 'Include probe temp sweep' },
  ]),
  c('G80', 'Cancel Current Motion Mode', 'Motion & Homing', 'Clear the active motion mode (e.g., G0/G1/G2/G3).', 'G80'),
  c('G90', 'Absolute Positioning', 'Motion & Homing', 'All XYZ coordinates are interpreted relative to machine origin.', 'G90'),
  c('G91', 'Relative Positioning', 'Motion & Homing', 'All XYZ coordinates are interpreted as offsets from current position.', 'G91'),
  c('G92', 'Set Position', 'Motion & Homing', 'Override logical current position without physical movement.', 'G92 [X] [Y] [Z] [E]', [
    { flag: 'X', label: 'X Value', type: 'number', unit: 'mm', description: 'New X coordinate' },
    { flag: 'Y', label: 'Y Value', type: 'number', unit: 'mm', description: 'New Y coordinate' },
    { flag: 'Z', label: 'Z Value', type: 'number', unit: 'mm', description: 'New Z coordinate' },
    { flag: 'E', label: 'E Value', type: 'number', defaultValue: '0', unit: 'mm', description: 'New E coordinate' },
  ], { example: 'G92 E0' }),
  c('G425', 'Backlash Calibration', 'Bed Leveling & Probe', 'Auto-calibrate backlash using conductive cube/block.', 'G425 [B] [F] [U] [V]', [
    { flag: 'V', label: 'Report Only', type: 'boolean', description: 'Verbose calibration output' },
  ]),

  // ==================== THERMAL & PID ====================
  c('M104', 'Set Hotend Temperature', 'Thermal & PID', 'Begin heating hotend immediately without blocking command queue.', 'M104 [T<index>] S<temp>', [
    { flag: 'T', label: 'Tool Index', type: 'number', placeholder: '0', description: 'Extruder index' },
    { flag: 'S', label: 'Target Temp', type: 'number', defaultValue: '205', unit: '°C', description: 'Target temperature (0=off)' },
  ], { example: 'M104 S205', danger: 'caution' }),
  c('M105', 'Report Temperatures', 'Thermal & PID', 'Query current and target temperatures plus heater PWM output.', 'M105 [T<index>] [R]', [
    { flag: 'R', label: 'Include Redundant', type: 'boolean', description: 'Report redundant sensor' },
  ]),
  c('M108', 'Break and Continue', 'Thermal & PID', 'Cancel active heating wait (M109/M190) or LCD pause prompt.', 'M108'),
  c('M109', 'Wait for Hotend Temperature', 'Thermal & PID', 'Set hotend target and block until temperature stabilizes.', 'M109 [T<index>] [S<temp>] [R<wait_cool>]', [
    { flag: 'S', label: 'Heat Target', type: 'number', defaultValue: '205', unit: '°C', description: 'Wait while heating only' },
    { flag: 'R', label: 'Heat/Cool Target', type: 'number', placeholder: '205', unit: '°C', description: 'Wait heating or cooling' },
  ], { example: 'M109 S205', danger: 'caution' }),
  c('M110', 'Set Line Number', 'Thermal & PID', 'Set the current serial protocol line number counter.', 'M110 N<line>', [
    { flag: 'N', label: 'Line Number', type: 'number', defaultValue: '0', description: 'Reset line counter' },
  ]),
  c('M116', 'Wait for All Temperatures', 'Thermal & PID', 'Wait until all active hotends, bed, and chamber reach targets.', 'M116 [P<index>] [H] [C]', []),
  c('M140', 'Set Bed Temperature', 'Thermal & PID', 'Begin heating the print bed without blocking.', 'M140 S<temp>', [
    { flag: 'S', label: 'Target Temp', type: 'number', defaultValue: '60', unit: '°C', description: 'Target bed temperature (0=off)' },
  ], { example: 'M140 S60', danger: 'caution' }),
  c('M141', 'Set Chamber Temperature', 'Thermal & PID', 'Set heated enclosure chamber target without blocking.', 'M141 S<temp>', [
    { flag: 'S', label: 'Target Temp', type: 'number', defaultValue: '45', unit: '°C', description: 'Chamber target temperature' },
  ]),
  c('M143', 'Set Laser Cooler Temp', 'Thermal & PID', 'Set target temperature for liquid cooler system.', 'M143 S<temp>', [
    { flag: 'S', label: 'Target Temp', type: 'number', defaultValue: '20', unit: '°C', description: 'Cooler target' },
  ]),
  c('M145', 'Set Material Preset', 'Thermal & PID', 'Update preheat preset temperatures for PLA/ABS/etc.', 'M145 S<preset> [H] [B] [F]', [
    { flag: 'S', label: 'Preset Index', type: 'number', defaultValue: '0', description: '0=PLA, 1=ABS, ...' },
    { flag: 'H', label: 'Hotend Temp', type: 'number', defaultValue: '205', unit: '°C', description: 'Preset hotend temp' },
    { flag: 'B', label: 'Bed Temp', type: 'number', defaultValue: '60', unit: '°C', description: 'Preset bed temp' },
    { flag: 'F', label: 'Fan Speed', type: 'number', defaultValue: '255', description: '0-255 fan PWM' },
  ]),
  c('M149', 'Set Temperature Units', 'Thermal & PID', 'Switch temperature unit reporting between C, F, and K.', 'M149 [C] [F] [K]', [
    { flag: 'C', label: 'Celsius', type: 'boolean', description: 'Use °C' },
    { flag: 'F', label: 'Fahrenheit', type: 'boolean', description: 'Use °F' },
    { flag: 'K', label: 'Kelvin', type: 'boolean', description: 'Use K' },
  ]),
  c('M155', 'Temperature Auto-Report', 'Thermal & PID', 'Automatically push M105 temperature reports every S seconds.', 'M155 S<seconds>', [
    { flag: 'S', label: 'Interval', type: 'number', defaultValue: '2', unit: 's', description: 'Seconds between reports (0=disable)' },
  ], { example: 'M155 S1' }),
  c('M190', 'Wait for Bed Temperature', 'Thermal & PID', 'Set heated bed target and wait until stabilized.', 'M190 [S<temp>] [R<wait_cool>]', [
    { flag: 'S', label: 'Heat Target', type: 'number', defaultValue: '60', unit: '°C', description: 'Wait while heating only' },
    { flag: 'R', label: 'Heat/Cool Target', type: 'number', placeholder: '60', unit: '°C', description: 'Wait heating or cooling' },
  ], { example: 'M190 S60', danger: 'caution' }),
  c('M191', 'Wait for Chamber Temp', 'Thermal & PID', 'Wait until heated chamber reaches target temperature.', 'M191 [S<temp>] [R<temp>]', [
    { flag: 'S', label: 'Target Temp', type: 'number', defaultValue: '45', unit: '°C', description: 'Chamber target temp' },
  ]),
  c('M192', 'Wait for Probe Temp', 'Thermal & PID', 'Wait for bed probe temperature sensor to stabilize.', 'M192 [S<temp>] [R<temp>]', [
    { flag: 'S', label: 'Target Temp', type: 'number', defaultValue: '35', unit: '°C', description: 'Target probe temp' },
  ]),
  c('M301', 'Set Hotend PID', 'Thermal & PID', 'Set proportional, integral, and derivative PID gains for hotend.', 'M301 [E<index>] [P] [I] [D] [C] [L] [F]', [
    { flag: 'P', label: 'Kp', type: 'number', defaultValue: '21.73', description: 'Proportional gain' },
    { flag: 'I', label: 'Ki', type: 'number', defaultValue: '1.54', description: 'Integral gain' },
    { flag: 'D', label: 'Kd', type: 'number', defaultValue: '76.55', description: 'Derivative gain' },
  ]),
  c('M302', 'Cold Extrude Control', 'Thermal & PID', 'Allow or forbid cold extrusion and configure minimum temp.', 'M302 [P<0|1>] [S<min_temp>]', [
    { flag: 'P', label: 'Allow Cold (1)', type: 'number', placeholder: '1', description: '1=allow, 0=prevent' },
    { flag: 'S', label: 'Min Temp', type: 'number', defaultValue: '170', unit: '°C', description: 'Minimum extrusion temp' },
  ], { danger: 'caution' }),
  c('M303', 'PID Autotune', 'Thermal & PID', 'Run PID oscillation tuning routine on hotend or bed.', 'M303 [E<index>] [S<temp>] [C<cycles>] [U<apply>]', [
    { flag: 'E', label: 'Heater', type: 'number', defaultValue: '0', description: '0=Hotend, -1=Heated Bed' },
    { flag: 'S', label: 'Test Temp', type: 'number', defaultValue: '210', unit: '°C', description: 'Tuning temperature' },
    { flag: 'C', label: 'Cycles', type: 'number', defaultValue: '8', description: 'Oscillation cycles' },
    { flag: 'U', label: 'Apply Result', type: 'number', defaultValue: '1', description: '1=apply new PID values' },
  ], { example: 'M303 E0 S210 C8 U1', danger: 'caution' }),
  c('M304', 'Set Bed PID', 'Thermal & PID', 'Set PID gains for the heated print bed.', 'M304 [P] [I] [D]', [
    { flag: 'P', label: 'Kp', type: 'number', defaultValue: '46.2', description: 'Proportional gain' },
    { flag: 'I', label: 'Ki', type: 'number', defaultValue: '7.5', description: 'Integral gain' },
    { flag: 'D', label: 'Kd', type: 'number', defaultValue: '70.8', description: 'Derivative gain' },
  ]),
  c('M305', 'User Thermistor Parameters', 'Thermal & PID', 'Configure custom thermistor beta, resistance, and pullup values.', 'M305 [P<index>] [R<pullup>] [T<r25>] [B<beta>]', []),
  c('M306', 'Model Predictive Temp Control', 'Thermal & PID', 'Configure or autotune Marlin MPC thermal model.', 'M306 [T] [P<power>] [H<heat_cap>] [A<ambient>]', [
    { flag: 'T', label: 'Autotune', type: 'boolean', description: 'Run MPC autotune' },
  ]),
  c('M309', 'Set Chamber PID', 'Thermal & PID', 'Set PID gains for the heated enclosure chamber.', 'M309 [P] [I] [D]', []),

  // ==================== EXTRUSION & FILAMENT ====================
  c('M82', 'E Absolute Mode', 'Extrusion & Filament', 'Set extruder axis coordinates to absolute mode.', 'M82'),
  c('M83', 'E Relative Mode', 'Extrusion & Filament', 'Set extruder axis coordinates to relative mode.', 'M83'),
  c('M200', 'Set Filament Diameter', 'Extrusion & Filament', 'Enable volumetric extrusion using filament diameter.', 'M200 [D<mm>] [T<index>]', [
    { flag: 'D', label: 'Diameter', type: 'number', defaultValue: '1.75', unit: 'mm', description: '0 disables volumetric' },
  ]),
  c('M207', 'Firmware Retraction Settings', 'Extrusion & Filament', 'Set length, Z-lift, and feedrate for G10 retractions.', 'M207 [S<len>] [F<speed>] [Z<lift>] [W<swap>]', [
    { flag: 'S', label: 'Length', type: 'number', defaultValue: '0.8', unit: 'mm', description: 'Retract length' },
    { flag: 'F', label: 'Feedrate', type: 'number', defaultValue: '2700', unit: 'mm/min', description: 'Retract speed' },
    { flag: 'Z', label: 'Z Hop', type: 'number', defaultValue: '0.2', unit: 'mm', description: 'Z lift during travel' },
  ]),
  c('M208', 'Firmware Recover Settings', 'Extrusion & Filament', 'Set extra length and speed for G11 recovery.', 'M208 [S<extra>] [F<speed>] [R<swap_extra>]', [
    { flag: 'S', label: 'Extra Length', type: 'number', defaultValue: '0', unit: 'mm', description: 'Extra recover mm' },
    { flag: 'F', label: 'Feedrate', type: 'number', defaultValue: '2700', unit: 'mm/min', description: 'Recover speed' },
  ]),
  c('M209', 'Set Auto Retract', 'Extrusion & Filament', 'Automatically convert negative E moves to firmware retractions.', 'M209 S<0|1>', [
    { flag: 'S', label: 'Enable (1/0)', type: 'number', defaultValue: '1', description: '1=enable, 0=disable' },
  ]),
  c('M221', 'Set Flow Percentage', 'Extrusion & Filament', 'Scale extrusion multiplier percentage live during printing.', 'M221 [S<percent>] [T<index>]', [
    { flag: 'S', label: 'Flow %', type: 'number', defaultValue: '100', unit: '%', description: 'Extrusion flow rate' },
  ], { example: 'M221 S98' }),
  c('M412', 'Filament Runout Sensor', 'Extrusion & Filament', 'Enable, disable, or query the filament runout sensor.', 'M412 [S<0|1>] [D<dist>] [H<host>]', [
    { flag: 'S', label: 'Enable (1/0)', type: 'number', defaultValue: '1', description: 'Sensor enabled flag' },
    { flag: 'D', label: 'Runout Dist', type: 'number', placeholder: '7', unit: 'mm', description: 'Travel before trigger' },
  ]),
  c('M413', 'Power-Loss Recovery', 'Extrusion & Filament', 'Enable or disable power-loss recovery state saving.', 'M413 [S<0|1>]', [
    { flag: 'S', label: 'Enable (1/0)', type: 'number', defaultValue: '1', description: 'Enable PLR' },
  ]),
  c('M600', 'Filament Change', 'Extrusion & Filament', 'Pause print, retract, park nozzle, and prompt filament swap.', 'M600 [E] [L] [X] [Y] [Z] [T]', [
    { flag: 'X', label: 'Park X', type: 'number', placeholder: '10', unit: 'mm', description: 'Park X position' },
    { flag: 'Y', label: 'Park Y', type: 'number', placeholder: '10', unit: 'mm', description: 'Park Y position' },
    { flag: 'Z', label: 'Z Lift', type: 'number', placeholder: '20', unit: 'mm', description: 'Relative Z lift' },
  ], { danger: 'caution' }),
  c('M603', 'Configure Filament Change', 'Extrusion & Filament', 'Set unload and load lengths for M600/M701/M702.', 'M603 [L<load>] [U<unload>]', [
    { flag: 'L', label: 'Load Len', type: 'number', defaultValue: '50', unit: 'mm', description: 'Load distance' },
    { flag: 'U', label: 'Unload Len', type: 'number', defaultValue: '50', unit: 'mm', description: 'Unload distance' },
  ]),
  c('M701', 'Load Filament', 'Extrusion & Filament', 'Load filament into the hotend.', 'M701 [L<len>] [Z<lift>]', [
    { flag: 'L', label: 'Load Length', type: 'number', defaultValue: '50', unit: 'mm', description: 'Extrude distance' },
  ]),
  c('M702', 'Unload Filament', 'Extrusion & Filament', 'Unload filament cleanly from the hotend.', 'M702 [U<len>] [Z<lift>]', [
    { flag: 'U', label: 'Unload Length', type: 'number', defaultValue: '50', unit: 'mm', description: 'Retract distance' },
  ]),
  c('M900', 'Linear Advance Factor', 'Extrusion & Filament', 'Set pressure-advance / Linear Advance K-factor.', 'M900 [K<factor>] [T<index>] [S<slot>]', [
    { flag: 'K', label: 'K-Factor', type: 'number', defaultValue: '0.04', description: 'Linear advance K value (0=off)' },
  ], { example: 'M900 K0.04' }),

  // ==================== TUNING & STEPPERS ====================
  c('M17', 'Enable Steppers', 'Tuning & Steppers', 'Energize selected or all stepper motors to hold position.', 'M17 [X] [Y] [Z] [E]'),
  c('M18', 'Disable Steppers', 'Tuning & Steppers', 'Alias for M84; cut power to stepper motors.', 'M18 [S<sec>] [X] [Y] [Z] [E]'),
  c('M84', 'Disable Steppers / Idle Hold', 'Tuning & Steppers', 'Release stepper motor torque immediately or set idle timeout.', 'M84 [S<sec>] [X] [Y] [Z] [E]', [
    { flag: 'S', label: 'Idle Timeout', type: 'number', placeholder: '60', unit: 's', description: 'Auto-disable timeout' },
  ]),
  c('M92', 'Set Axis Steps-per-Unit', 'Tuning & Steppers', 'Configure calibrated steps/mm for X, Y, Z, and E axes.', 'M92 [X] [Y] [Z] [E]', [
    { flag: 'X', label: 'X steps/mm', type: 'number', defaultValue: '80', description: 'X axis steps/mm' },
    { flag: 'Y', label: 'Y steps/mm', type: 'number', defaultValue: '80', description: 'Y axis steps/mm' },
    { flag: 'Z', label: 'Z steps/mm', type: 'number', defaultValue: '400', description: 'Z axis steps/mm' },
    { flag: 'E', label: 'E steps/mm', type: 'number', defaultValue: '93', description: 'Extruder steps/mm' },
  ], { example: 'M92 E415' }),
  c('M114', 'Get Current Position', 'Tuning & Steppers', 'Report logical XYZ/E position and stepper step counts.', 'M114 [D] [E] [R]', [
    { flag: 'D', label: 'Detailed', type: 'boolean', description: 'Include raw step counts & leveling' },
  ]),
  c('M120', 'Enable Endstops', 'Tuning & Steppers', 'Enable endstop checking during non-homing moves.', 'M120'),
  c('M121', 'Disable Endstops', 'Tuning & Steppers', 'Disable endstop checking during non-homing moves.', 'M121', [], { danger: 'caution' }),
  c('M122', 'TMC Driver Debugging', 'Tuning & Steppers', 'Print detailed diagnostics from Trinamic TMC stepper drivers.', 'M122 [I] [S<0|1>] [V]', [
    { flag: 'V', label: 'Verbose', type: 'boolean', description: 'Full register dump' },
  ]),
  c('M201', 'Set Max Acceleration', 'Tuning & Steppers', 'Set maximum print acceleration (mm/s²) per axis.', 'M201 [X] [Y] [Z] [E]', [
    { flag: 'X', label: 'X Accel', type: 'number', defaultValue: '500', unit: 'mm/s²' , description: 'Max X acceleration'},
    { flag: 'Y', label: 'Y Accel', type: 'number', defaultValue: '500', unit: 'mm/s²' , description: 'Max Y acceleration'},
    { flag: 'Z', label: 'Z Accel', type: 'number', defaultValue: '100', unit: 'mm/s²' , description: 'Max Z acceleration'},
    { flag: 'E', label: 'E Accel', type: 'number', defaultValue: '5000', unit: 'mm/s²' , description: 'Max E acceleration'},
  ]),
  c('M203', 'Set Max Feedrate', 'Tuning & Steppers', 'Set maximum travel speed (mm/s) per axis.', 'M203 [X] [Y] [Z] [E]', [
    { flag: 'X', label: 'X Max', type: 'number', defaultValue: '500', unit: 'mm/s', description: 'Max X speed' },
    { flag: 'Y', label: 'Y Max', type: 'number', defaultValue: '500', unit: 'mm/s', description: 'Max Y speed' },
    { flag: 'Z', label: 'Z Max', type: 'number', defaultValue: '5', unit: 'mm/s', description: 'Max Z speed' },
    { flag: 'E', label: 'E Max', type: 'number', defaultValue: '25', unit: 'mm/s', description: 'Max E speed' },
  ]),
  c('M204', 'Set Starting Acceleration', 'Tuning & Steppers', 'Set default print, retract, and travel acceleration.', 'M204 [P<print>] [R<retract>] [T<travel>]', [
    { flag: 'P', label: 'Print', type: 'number', defaultValue: '500', unit: 'mm/s²', description: 'Printing accel' },
    { flag: 'R', label: 'Retract', type: 'number', defaultValue: '1000', unit: 'mm/s²', description: 'Retract accel' },
    { flag: 'T', label: 'Travel', type: 'number', defaultValue: '1000', unit: 'mm/s²', description: 'Travel accel' },
  ]),
  c('M205', 'Set Advanced Motion Settings', 'Tuning & Steppers', 'Set junction deviation or classic jerk limits and min segment time.', 'M205 [J<jdev>] [X<jerk>] [Y<jerk>] [Z<jerk>] [E<jerk>]', [
    { flag: 'J', label: 'Junction Dev', type: 'number', placeholder: '0.013', unit: 'mm', description: 'Junction deviation' },
    { flag: 'X', label: 'X Jerk', type: 'number', defaultValue: '8', unit: 'mm/s', description: 'Classic X jerk' },
    { flag: 'Y', label: 'Y Jerk', type: 'number', defaultValue: '8', unit: 'mm/s', description: 'Classic Y jerk' },
  ]),
  c('M206', 'Set Home Offsets', 'Tuning & Steppers', 'Apply persistent XYZ coordinate offsets after homing.', 'M206 [X] [Y] [Z]', [
    { flag: 'X', label: 'X Offset', type: 'number', defaultValue: '0', unit: 'mm', description: 'X home offset' },
    { flag: 'Y', label: 'Y Offset', type: 'number', defaultValue: '0', unit: 'mm', description: 'Y home offset' },
    { flag: 'Z', label: 'Z Offset', type: 'number', defaultValue: '0', unit: 'mm', description: 'Z home offset' },
  ]),
  c('M211', 'Software Endstops', 'Tuning & Steppers', 'Enable or disable soft min/max travel boundaries.', 'M211 [S<0|1>]', [
    { flag: 'S', label: 'Enable (1/0)', type: 'number', defaultValue: '1', description: '1=enable, 0=allow out-of-bounds' },
  ], { danger: 'caution' }),
  c('M220', 'Set Feedrate Percentage', 'Tuning & Steppers', 'Scale overall movement speed live during printing.', 'M220 [S<percent>] [B] [R]', [
    { flag: 'S', label: 'Speed %', type: 'number', defaultValue: '100', unit: '%', description: 'Global speed multiplier' },
  ], { example: 'M220 S120' }),
  c('M290', 'Babystep Z', 'Tuning & Steppers', 'Live micro-adjust nozzle Z height while printing the first layer.', 'M290 [Z<delta>] [P<persist>]', [
    { flag: 'Z', label: 'Z Delta', type: 'number', defaultValue: '-0.025', unit: 'mm', description: 'Fine Z nudge' },
  ]),
  c('M350', 'Set Micro-Stepping', 'Tuning & Steppers', 'Configure stepper driver micro-stepping mode.', 'M350 [X] [Y] [Z] [E] [S]', [
    { flag: 'S', label: 'All Axes', type: 'number', defaultValue: '16', description: 'Microsteps (1/2/4/8/16/32)' },
  ]),
  c('M425', 'Backlash Compensation', 'Tuning & Steppers', 'Set X/Y/Z backlash compensation distance and smoothing.', 'M425 [F<amount>] [X] [Y] [Z] [S]', []),
  c('M569', 'TMC Stepping Mode', 'Tuning & Steppers', 'Toggle StealthChop vs SpreadCycle on TMC drivers.', 'M569 [S<0|1>] [X] [Y] [Z] [E]', [
    { flag: 'S', label: 'StealthChop (1)', type: 'number', defaultValue: '1', description: '1=StealthChop, 0=SpreadCycle' },
    { flag: 'X', label: 'X Axis', type: 'boolean', description: 'Apply to X' },
    { flag: 'Y', label: 'Y Axis', type: 'boolean', description: 'Apply to Y' },
  ]),
  c('M593', 'Input Shaping', 'Tuning & Steppers', 'Configure zero-vibration input shaping frequency and damping.', 'M593 [X] [Y] [F<hz>] [D<damping>]', [
    { flag: 'F', label: 'Frequency', type: 'number', defaultValue: '40', unit: 'Hz', description: 'Resonance frequency (0=off)' },
    { flag: 'D', label: 'Damping', type: 'number', defaultValue: '0.15', description: 'Zeta damping ratio' },
  ]),
  c('M906', 'TMC Motor Current', 'Tuning & Steppers', 'Set RMS drive current (mA) for TMC stepper drivers.', 'M906 [X] [Y] [Z] [E] [T]', [
    { flag: 'X', label: 'X mA', type: 'number', defaultValue: '580', unit: 'mA', description: 'X motor RMS current' },
    { flag: 'Y', label: 'Y mA', type: 'number', defaultValue: '580', unit: 'mA', description: 'Y motor RMS current' },
    { flag: 'Z', label: 'Z mA', type: 'number', defaultValue: '580', unit: 'mA', description: 'Z motor RMS current' },
    { flag: 'E', label: 'E mA', type: 'number', defaultValue: '650', unit: 'mA', description: 'E motor RMS current' },
  ], { danger: 'caution' }),
  c('M911', 'TMC Pre-Warn Condition', 'Tuning & Steppers', 'Report TMC driver over-temperature pre-warning flags.', 'M911'),
  c('M912', 'Clear TMC Pre-Warn', 'Tuning & Steppers', 'Clear TMC driver over-temperature pre-warning flags.', 'M912'),
  c('M913', 'Set Hybrid Threshold Speed', 'Tuning & Steppers', 'Set velocity threshold to switch StealthChop to SpreadCycle.', 'M913 [X] [Y] [Z] [E]', []),
  c('M914', 'TMC Bump Sensitivity', 'Tuning & Steppers', 'Set StallGuard sensitivity for sensorless homing.', 'M914 [X] [Y] [Z]', [
    { flag: 'X', label: 'X Sens', type: 'number', defaultValue: '80', description: 'StallGuard threshold' },
    { flag: 'Y', label: 'Y Sens', type: 'number', defaultValue: '80', description: 'StallGuard threshold' },
  ]),

  // ==================== BED LEVELING & PROBE ====================
  c('M48', 'Probe Repeatability Test', 'Bed Leveling & Probe', 'Probe the same point repeatedly and report standard deviation.', 'M48 [P<samples>] [X] [Y] [V<verbose>]', [
    { flag: 'P', label: 'Samples', type: 'number', defaultValue: '10', description: 'Number of probes' },
    { flag: 'V', label: 'Verbosity', type: 'number', defaultValue: '2', description: 'Output detail 0-4' },
  ], { example: 'M48 P10 V2' }),
  c('M401', 'Deploy Z Probe', 'Bed Leveling & Probe', 'Deploy the bed leveling probe (BLTouch/Servo).', 'M401'),
  c('M402', 'Stow Z Probe', 'Bed Leveling & Probe', 'Retract/stow the bed leveling probe.', 'M402'),
  c('M420', 'Bed Leveling State', 'Bed Leveling & Probe', 'Enable/disable bed leveling mesh compensation and set fade height.', 'M420 [S<0|1>] [Z<fade>] [V] [L<slot>]', [
    { flag: 'S', label: 'Enable (1/0)', type: 'number', defaultValue: '1', description: '1=enable, 0=disable' },
    { flag: 'Z', label: 'Fade Height', type: 'number', defaultValue: '10', unit: 'mm', description: 'Fade correction by Z' },
    { flag: 'V', label: 'Print Mesh', type: 'boolean', description: 'Print current mesh grid' },
  ], { example: 'M420 S1 Z10' }),
  c('M421', 'Set Mesh Point Value', 'Bed Leveling & Probe', 'Manually edit a single Z height value inside the bed mesh.', 'M421 [I] [J] [Z] [Q<offset>]', [
    { flag: 'I', label: 'Grid X', type: 'number', defaultValue: '0', description: 'Column index' },
    { flag: 'J', label: 'Grid Y', type: 'number', defaultValue: '0', description: 'Row index' },
    { flag: 'Z', label: 'Z Value', type: 'number', defaultValue: '0.0', unit: 'mm', description: 'Mesh Z height' },
  ]),
  c('M422', 'Set Z-Stepper Screw Position', 'Bed Leveling & Probe', 'Define XY coordinates for G34 multi-Z alignment.', 'M422 [S<index>] [X] [Y]', []),
  c('M423', 'X Twist Compensation', 'Bed Leveling & Probe', 'Set or report X-axis gantry twist Z correction.', 'M423 [A] [I] [Z] [R]', []),
  c('M851', 'XYZ Probe Offset', 'Bed Leveling & Probe', 'Set nozzle-to-probe X, Y, and Z offset distances.', 'M851 [X] [Y] [Z]', [
    { flag: 'X', label: 'X Offset', type: 'number', placeholder: '-44', unit: 'mm', description: 'Probe X offset' },
    { flag: 'Y', label: 'Y Offset', type: 'number', placeholder: '-7', unit: 'mm', description: 'Probe Y offset' },
    { flag: 'Z', label: 'Z Offset', type: 'number', defaultValue: '-1.85', unit: 'mm', description: 'Probe Z offset' },
  ], { example: 'M851 Z-1.85', danger: 'caution' }),
  c('M852', 'Bed Skew Compensation', 'Bed Leveling & Probe', 'Set XY/XZ/YZ mechanical skew correction factors.', 'M852 [I<xy>] [J<xz>] [K<yz>]', []),

  // ==================== SD CARD & HOST ====================
  c('M20', 'List SD Card Files', 'SD Card & Host', 'List printable G-code files stored on the printer SD card.', 'M20 [L] [T]', [
    { flag: 'L', label: 'Long Filenames', type: 'boolean', description: 'Include long filenames' },
  ]),
  c('M21', 'Init SD Card', 'SD Card & Host', 'Mount and initialize the printer SD card.', 'M21'),
  c('M22', 'Release SD Card', 'SD Card & Host', 'Unmount the SD card cleanly before removal.', 'M22'),
  c('M23', 'Select SD File', 'SD Card & Host', 'Select an SD card file for printing with M24.', 'M23 <filename>', [
    { flag: '', label: 'Filename', type: 'string', defaultValue: 'benchy.gco', description: 'SD filename' },
  ]),
  c('M24', 'Start / Resume SD Print', 'SD Card & Host', 'Start or resume printing the selected SD card file.', 'M24'),
  c('M25', 'Pause SD Print', 'SD Card & Host', 'Pause the active SD card print job.', 'M25'),
  c('M26', 'Set SD Position', 'SD Card & Host', 'Seek to byte offset inside the selected SD file.', 'M26 S<bytes>', []),
  c('M27', 'Report SD Print Status', 'SD Card & Host', 'Report SD card print byte progress.', 'M27 [C] [S<interval>]', [
    { flag: 'C', label: 'Report Filename', type: 'boolean', description: 'Output active filename' },
  ]),
  c('M28', 'Begin SD Write', 'SD Card & Host', 'Start streaming G-code directly to a file on the SD card.', 'M28 <filename>'),
  c('M29', 'Stop SD Write', 'SD Card & Host', 'Close and finalize the SD file write.', 'M29'),
  c('M30', 'Delete SD File', 'SD Card & Host', 'Delete a file from the SD card.', 'M30 <filename>', [], { danger: 'caution' }),
  c('M32', 'Select and Start SD Print', 'SD Card & Host', 'Select a file and immediately start printing.', 'M32 <filename>'),
  c('M33', 'Get Long Path', 'SD Card & Host', 'Convert an 8.3 DOS filename to its full long name.', 'M33 <path>'),
  c('M524', 'Abort SD Print', 'SD Card & Host', 'Abort the currently running SD print job immediately.', 'M524', [], { danger: 'caution' }),
  c('M530', 'Start Printing Notification', 'SD Card & Host', 'Notify printer firmware that a host print job has started.', 'M530 S1 [L<layers>]'),
  c('M531', 'Specify Filename', 'SD Card & Host', 'Display the current host print filename on the LCD.', 'M531 <filename>'),
  c('M532', 'Update Print Progress', 'SD Card & Host', 'Send host print percentage and layer index to printer LCD.', 'M532 X<pct> L<layer>'),
  c('M876', 'Handle Host Prompt Response', 'SD Card & Host', 'Respond to an active Marlin host action prompt.', 'M876 S<button_index>', [
    { flag: 'S', label: 'Choice Index', type: 'number', defaultValue: '0', description: 'Prompt button index' },
  ]),

  // ==================== HARDWARE, FANS & LCD ====================
  c('M42', 'Set Pin State', 'Hardware, Fans & LCD', 'Directly write PWM or digital value to an MCU pin.', 'M42 P<pin> S<val>', [
    { flag: 'P', label: 'Pin #', type: 'number', description: 'Hardware pin number' },
    { flag: 'S', label: 'Value', type: 'number', defaultValue: '0', description: '0-255 PWM value' },
  ], { danger: 'caution' }),
  c('M43', 'Pin Debug Info', 'Hardware, Fans & LCD', 'Display MCU pin assignments and states.', 'M43 [P<pin>] [W]'),
  c('M73', 'Set Print Progress', 'Hardware, Fans & LCD', 'Update LCD progress bar percentage and remaining minutes.', 'M73 [P<pct>] [R<min>]', [
    { flag: 'P', label: 'Percent', type: 'number', defaultValue: '50', unit: '%', description: 'Completion %' },
    { flag: 'R', label: 'Remaining', type: 'number', defaultValue: '25', unit: 'min', description: 'ETA minutes' },
  ]),
  c('M75', 'Start Print Job Timer', 'Hardware, Fans & LCD', 'Start the printer onboard print timer.', 'M75'),
  c('M76', 'Pause Print Job Timer', 'Hardware, Fans & LCD', 'Pause the print timer.', 'M76'),
  c('M77', 'Stop Print Job Timer', 'Hardware, Fans & LCD', 'Stop the print timer.', 'M77'),
  c('M78', 'Print Job Statistics', 'Hardware, Fans & LCD', 'Report lifetime prints, successes, failures, and runtime.', 'M78 [S85]'),
  c('M80', 'ATX Power On', 'Hardware, Fans & LCD', 'Turn on the controlled ATX / smart power supply.', 'M80'),
  c('M81', 'ATX Power Off', 'Hardware, Fans & LCD', 'Shut down the ATX power supply.', 'M81', [], { danger: 'caution' }),
  c('M85', 'Inactivity Shutdown', 'Hardware, Fans & LCD', 'Set max idle timer before disabling heaters/steppers.', 'M85 S<seconds>', [
    { flag: 'S', label: 'Seconds', type: 'number', defaultValue: '0', unit: 's', description: '0 disables timeout' },
  ]),
  c('M106', 'Set Fan Speed', 'Hardware, Fans & LCD', 'Set part cooling fan speed (0-255 PWM).', 'M106 [P<index>] [S<0-255>]', [
    { flag: 'P', label: 'Fan Index', type: 'number', defaultValue: '0', description: 'Fan index' },
    { flag: 'S', label: 'PWM Speed', type: 'number', defaultValue: '255', description: '0 (off) to 255 (100%)' },
  ], { example: 'M106 S180' }),
  c('M107', 'Fan Off', 'Hardware, Fans & LCD', 'Turn off the part cooling fan.', 'M107 [P<index>]'),
  c('M117', 'Set LCD Message', 'Hardware, Fans & LCD', 'Display a custom text message on the printer screen.', 'M117 <message>', [
    { flag: '', label: 'Message', type: 'string', defaultValue: 'Ready from MarlinDeck', description: 'Status text' },
  ], { example: 'M117 Ready from MarlinDeck' }),
  c('M118', 'Serial Print Echo', 'Hardware, Fans & LCD', 'Send a message back over serial to the host terminal.', 'M118 [A1] [E1] <text>', [
    { flag: '', label: 'Text', type: 'string', defaultValue: 'Ping from host', description: 'Message to echo' },
  ]),
  c('M150', 'Set RGB(W) LED Color', 'Hardware, Fans & LCD', 'Control printer chassis RGB/NeoPixel LED strips.', 'M150 [R] [U] [B] [W] [P]', [
    { flag: 'R', label: 'Red', type: 'number', defaultValue: '255', description: '0-255' },
    { flag: 'U', label: 'Green', type: 'number', defaultValue: '160', description: '0-255' },
    { flag: 'B', label: 'Blue', type: 'number', defaultValue: '40', description: '0-255' },
  ]),
  c('M250', 'Set LCD Contrast', 'Hardware, Fans & LCD', 'Adjust character/graphical LCD contrast level.', 'M250 C<0-63>', [
    { flag: 'C', label: 'Contrast', type: 'number', defaultValue: '32', description: 'Contrast level' },
  ]),
  c('M280', 'Servo Position', 'Hardware, Fans & LCD', 'Set angle of a connected servo or query current angle.', 'M280 P<index> [S<angle>]', [
    { flag: 'P', label: 'Servo Index', type: 'number', defaultValue: '0', description: 'Servo channel' },
    { flag: 'S', label: 'Angle', type: 'number', defaultValue: '90', unit: '°', description: 'Target angle' },
  ]),
  c('M300', 'Play Tone / Beep', 'Hardware, Fans & LCD', 'Play an audible buzzer tone at frequency S (Hz) for P (ms).', 'M300 [S<hz>] [P<ms>]', [
    { flag: 'S', label: 'Frequency', type: 'number', defaultValue: '880', unit: 'Hz', description: 'Tone frequency' },
    { flag: 'P', label: 'Duration', type: 'number', defaultValue: '200', unit: 'ms', description: 'Tone length' },
  ], { example: 'M300 S880 P180' }),
  c('M355', 'Case Light Control', 'Hardware, Fans & LCD', 'Turn chamber lighting on/off or set brightness.', 'M355 [S<0|1>] [P<0-255>]', [
    { flag: 'S', label: 'Power (1/0)', type: 'number', defaultValue: '1', description: 'On/Off' },
    { flag: 'P', label: 'Brightness', type: 'number', defaultValue: '200', description: '0-255 PWM' },
  ]),
  c('M380', 'Activate Solenoid', 'Hardware, Fans & LCD', 'Energize the configured solenoid output.', 'M380'),
  c('M381', 'Deactivate Solenoid', 'Hardware, Fans & LCD', 'Turn off all solenoids.', 'M381'),
  c('M710', 'Controller Fan Settings', 'Hardware, Fans & LCD', 'Configure electronics bay cooling fan behavior.', 'M710 [S<active>] [I<idle>] [D<sec>]', []),

  // ==================== EEPROM & DIAGNOSTICS ====================
  c('M100', 'Free Memory', 'EEPROM & Diagnostics', 'Report available SRAM / free heap memory on controller.', 'M100 [D]'),
  c('M111', 'Set Debug Level', 'EEPROM & Diagnostics', 'Enable Marlin firmware serial debugging flags.', 'M111 [S<bitmask>]', [
    { flag: 'S', label: 'Flags', type: 'number', defaultValue: '0', description: '1=ECHO 2=INFO 4=ERRORS 8=DRYRUN 16=COMM' },
  ]),
  c('M112', 'Emergency Stop', 'EEPROM & Diagnostics', 'Immediately halt all motors and heaters; requires reset to recover.', 'M112', [], { danger: 'critical' }),
  c('M115', 'Firmware Info & Capabilities', 'EEPROM & Diagnostics', 'Report Marlin version, UUID, board, and protocol capabilities.', 'M115'),
  c('M119', 'Endstop States', 'EEPROM & Diagnostics', 'Report open/triggered state of all endstops and Z probe.', 'M119'),
  c('M400', 'Finish Moves', 'EEPROM & Diagnostics', 'Wait until all queued motion commands complete.', 'M400'),
  c('M410', 'Quickstop', 'EEPROM & Diagnostics', 'Abort all queued moves instantly without resetting firmware.', 'M410', [], { danger: 'caution' }),
  c('M500', 'Save Settings to EEPROM', 'EEPROM & Diagnostics', 'Persist current steps/mm, PID, offsets, and mesh to non-volatile memory.', 'M500'),
  c('M501', 'Restore Settings from EEPROM', 'EEPROM & Diagnostics', 'Reload saved configuration values from EEPROM.', 'M501'),
  c('M502', 'Factory Reset Settings', 'EEPROM & Diagnostics', 'Restore compiled firmware default settings in RAM (follow with M500).', 'M502', [], { danger: 'caution' }),
  c('M503', 'Report Settings', 'EEPROM & Diagnostics', 'Print all active configuration parameters as G-code commands.', 'M503 [S<0|1>]'),
  c('M504', 'Validate EEPROM Contents', 'EEPROM & Diagnostics', 'Verify EEPROM checksum integrity.', 'M504'),
  c('M510', 'Lock Machine', 'EEPROM & Diagnostics', 'Lock the printer interface with a passcode.', 'M510'),
  c('M511', 'Unlock Machine', 'EEPROM & Diagnostics', 'Unlock the printer interface.', 'M511 P<passcode>'),
  c('M540', 'Endstops Abort SD', 'EEPROM & Diagnostics', 'Toggle whether endstop hits abort an active SD print.', 'M540 S<0|1>'),
  c('M994', 'Check Free Memory / Debug', 'EEPROM & Diagnostics', 'Internal diagnostic status query.', 'M994'),
  c('M997', 'Firmware Update Mode', 'EEPROM & Diagnostics', 'Reboot controller into bootloader / DFU update mode.', 'M997', [], { danger: 'critical' }),
  c('M999', 'STOP Restart', 'EEPROM & Diagnostics', 'Clear halted/killed state and return printer to operational mode.', 'M999'),

  // ==================== TOOLHEAD & MIXING ====================
  c('M163', 'Set Mix Factor', 'Toolhead & Mixing', 'Set extrusion mix weight for a single stepper channel.', 'M163 S<extruder> P<weight>', [
    { flag: 'S', label: 'Extruder', type: 'number', defaultValue: '0', description: 'Channel index' },
    { flag: 'P', label: 'Weight', type: 'number', defaultValue: '1', description: 'Mix ratio weight' },
  ]),
  c('M164', 'Save Mix', 'Toolhead & Mixing', 'Save current mix weights as a virtual tool.', 'M164 S<vtool>'),
  c('M217', 'Filament Swap Parameters', 'Toolhead & Mixing', 'Configure tool-change retract/purge lengths.', 'M217 [S] [B] [E] [P] [R] [U]', []),
  c('M218', 'Set Hotend Offset', 'Toolhead & Mixing', 'Define XYZ physical offset between multi-extruder nozzles.', 'M218 T<index> [X] [Y] [Z]', [
    { flag: 'T', label: 'Tool Index', type: 'number', defaultValue: '1', description: 'Secondary extruder' },
    { flag: 'X', label: 'X Offset', type: 'number', defaultValue: '18', unit: 'mm', description: 'X distance from T0' },
    { flag: 'Y', label: 'Y Offset', type: 'number', defaultValue: '0', unit: 'mm', description: 'Y distance from T0' },
  ]),
  c('M605', 'IDEX Dual X-Carriage Mode', 'Toolhead & Mixing', 'Set mode for Dual-X independent carriage printers.', 'M605 S<mode>', [
    { flag: 'S', label: 'Mode', type: 'number', defaultValue: '0', description: '0=Full, 1=Auto-park, 2=Duplicate, 3=Mirror' },
  ]),
  c('T0', 'Select Tool 0', 'Toolhead & Mixing', 'Switch active extruder/toolhead to Extruder 0.', 'T0'),
  c('T1', 'Select Tool 1', 'Toolhead & Mixing', 'Switch active extruder/toolhead to Extruder 1.', 'T1'),
  c('T2', 'Select Tool 2', 'Toolhead & Mixing', 'Switch active extruder/toolhead to Extruder 2.', 'T2'),
  c('T3', 'Select Tool 3', 'Toolhead & Mixing', 'Switch active extruder/toolhead to Extruder 3.', 'T3'),
  c('T4', 'Select Tool 4', 'Toolhead & Mixing', 'Switch active extruder/toolhead to Extruder 4.', 'T4'),
  c('T5', 'Select Tool 5', 'Toolhead & Mixing', 'Switch active extruder/toolhead to Extruder 5.', 'T5'),
];

export const MARLIN_COMMAND_MAP = new Map<string, MarlinCommandDef>(
  MARLIN_COMMANDS.map((cmd) => [cmd.code.toUpperCase(), cmd])
);

export function formatMarlinCommand(
  cmd: MarlinCommandDef,
  values: Record<string, string | boolean>
): string {
  const parts: string[] = [cmd.code];
  for (const param of cmd.params) {
    const val = values[param.flag];
    if (param.type === 'boolean') {
      if (val === true) parts.push(param.flag);
    } else if (typeof val === 'string' && val.trim().length > 0) {
      if (param.flag === '') {
        parts.push(val.trim());
      } else {
        parts.push(`${param.flag}${val.trim()}`);
      }
    }
  }
  return parts.join(' ');
}
