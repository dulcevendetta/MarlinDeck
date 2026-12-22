export interface SampleGCodeFile {
  id: string;
  name: string;
  description: string;
  generate: (bedX: number, bedY: number) => string;
}

function f(n: number): string {
  return n.toFixed(2);
}

function generateCalibrationCube(bedX: number, bedY: number): string {
  const cx = bedX / 2;
  const cy = bedY / 2;
  const lines: string[] = [
    '; MarlinDeck Sample: XYZ Calibration Cube (30mm)',
    '; Layer height: 0.40mm (preview scale) | PLA 205/60',
    'G21 ; millimeter units',
    'G90 ; absolute positioning',
    'M82 ; absolute extruder',
    'M140 S60 ; heat bed',
    'M104 S205 ; heat hotend',
    'G28 ; home all axes',
    'G92 E0',
  ];

  let e = 0;
  const eRate = 0.045;
  const addExtrude = (x1: number, y1: number, x2: number, y2: number, feed = 1800) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    e += len * eRate;
    lines.push(`G1 X${f(x2)} Y${f(y2)} E${e.toFixed(4)} F${feed}`);
  };

  // Skirt
  const sk = 28;
  lines.push(`G0 X${f(cx - sk)} Y${f(cy - sk)} Z0.40 F4800`);
  addExtrude(cx - sk, cy - sk, cx + sk, cy - sk, 1500);
  addExtrude(cx + sk, cy - sk, cx + sk, cy + sk, 1500);
  addExtrude(cx + sk, cy + sk, cx - sk, cy + sk, 1500);
  addExtrude(cx - sk, cy + sk, cx - sk, cy - sk, 1500);

  const layers = 38;
  const layerH = 0.8;
  const half = 18;
  const inner = 16.2;

  for (let l = 0; l < layers; l++) {
    const z = 0.4 + l * layerH;
    lines.push(`; LAYER:${l}`);
    lines.push(`G0 X${f(cx - half)} Y${f(cy - half)} Z${f(z)} F4800`);

    // Outer perimeter
    addExtrude(cx - half, cy - half, cx + half, cy - half, 1800);
    addExtrude(cx + half, cy - half, cx + half, cy + half, 1800);
    addExtrude(cx + half, cy + half, cx - half, cy + half, 1800);
    addExtrude(cx - half, cy + half, cx - half, cy - half, 1800);

    // Inner perimeter
    lines.push(`G0 X${f(cx - inner)} Y${f(cy - inner)} F4800`);
    addExtrude(cx - inner, cy - inner, cx + inner, cy - inner, 2100);
    addExtrude(cx + inner, cy - inner, cx + inner, cy + inner, 2100);
    addExtrude(cx + inner, cy + inner, cx - inner, cy + inner, 2100);
    addExtrude(cx - inner, cy + inner, cx - inner, cy - inner, 2100);

    // Alternating infill / solid top & bottom
    const isSolid = l < 3 || l >= layers - 3;
    const step = isSolid ? 2.2 : 5.4;
    let dir = 1;
    if (l % 2 === 0) {
      for (let yy = cy - inner + step; yy <= cy + inner - step; yy += step) {
        const xA = dir > 0 ? cx - inner + 0.6 : cx + inner - 0.6;
        const xB = dir > 0 ? cx + inner - 0.6 : cx - inner + 0.6;
        lines.push(`G0 X${f(xA)} Y${f(yy)} F4800`);
        addExtrude(xA, yy, xB, yy, isSolid ? 2000 : 2800);
        dir *= -1;
      }
    } else {
      for (let xx = cx - inner + step; xx <= cx + inner - step; xx += step) {
        const yA = dir > 0 ? cy - inner + 0.6 : cy + inner - 0.6;
        const yB = dir > 0 ? cy + inner - 0.6 : cy - inner + 0.6;
        lines.push(`G0 X${f(xx)} Y${f(yA)} F4800`);
        addExtrude(xx, yA, xx, yB, isSolid ? 2000 : 2800);
        dir *= -1;
      }
    }
  }

  lines.push('G91');
  lines.push('G0 Z15 F600');
  lines.push('G90');
  lines.push('M104 S0 ; hotend off');
  lines.push('M140 S0 ; bed off');
  lines.push('M84 ; disable steppers');
  return lines.join('\n');
}

function generateSteppedNozzle(bedX: number, bedY: number): string {
  const cx = bedX / 2;
  const cy = bedY / 2;
  const lines: string[] = [
    '; MarlinDeck Sample: Stepped Turbine Shroud',
    'G21',
    'G90',
    'M82',
    'G28',
    'G92 E0',
  ];

  let e = 0;
  const segs = 36;
  const layers = 44;

  for (let l = 0; l < layers; l++) {
    const z = 0.4 + l * 0.9;
    const t = l / (layers - 1);
    const radius =
      t < 0.25
        ? 34 - t * 20
        : t < 0.65
        ? 29 - Math.sin(((t - 0.25) / 0.4) * Math.PI) * 10
        : 22 - (t - 0.65) * 18;
    const twist = l * 0.08;
    lines.push(`; LAYER:${l}`);

    for (let ring = 0; ring < 2; ring++) {
      const rBase = Math.max(8, radius - ring * 2.2);
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2 + twist;
        const lobe = ring === 0 ? Math.sin(a * 6) * 2.1 : 0;
        const px = cx + Math.cos(a) * (rBase + lobe);
        const py = cy + Math.sin(a) * (rBase + lobe);
        if (i === 0) {
          lines.push(`G0 X${f(px)} Y${f(py)} Z${f(z)} F4800`);
        } else {
          e += 0.14;
          lines.push(`G1 X${f(px)} Y${f(py)} E${e.toFixed(4)} F2100`);
        }
      }
    }
  }

  lines.push('M104 S0');
  lines.push('M140 S0');
  lines.push('M84');
  return lines.join('\n');
}

function generateBedLevelGrid(bedX: number, bedY: number): string {
  const lines: string[] = [
    '; MarlinDeck Sample: 5-Pad First Layer Calibration',
    'G21',
    'G90',
    'M82',
    'G28',
    'G92 E0',
    '; LAYER:0',
  ];

  const padPositions = [
    [bedX * 0.5, bedY * 0.5],
    [bedX * 0.2, bedY * 0.2],
    [bedX * 0.8, bedY * 0.2],
    [bedX * 0.8, bedY * 0.8],
    [bedX * 0.2, bedY * 0.8],
  ];

  let e = 0;
  for (const [px, py] of padPositions) {
    const s = 18;
    lines.push(`G0 X${f(px - s)} Y${f(py - s)} Z0.28 F5000`);
    for (let r = s; r >= 2; r -= 2.2) {
      lines.push(`G0 X${f(px - r)} Y${f(py - r)} F4200`);
      const pts: [number, number][] = [
        [px + r, py - r],
        [px + r, py + r],
        [px - r, py + r],
        [px - r, py - r],
      ];
      for (const [tx, ty] of pts) {
        e += 0.85;
        lines.push(`G1 X${f(tx)} Y${f(ty)} E${e.toFixed(4)} F1500`);
      }
    }
  }

  lines.push('G0 Z10 F600');
  lines.push('M84');
  return lines.join('\n');
}

export const SAMPLE_GCODE_FILES: SampleGCodeFile[] = [
  {
    id: 'calib-cube',
    name: 'XYZ_Calibration_Cube.gcode',
    description: '38-layer calibration cube with skirt, dual perimeters, and alternating infill.',
    generate: generateCalibrationCube,
  },
  {
    id: 'turbine-shroud',
    name: 'Twisted_Turbine_Shroud.gcode',
    description: '44-layer fluted vase-style tower showing organic contours and Z progression.',
    generate: generateSteppedNozzle,
  },
  {
    id: 'first-layer',
    name: 'Bed_Level_5Pad_Test.gcode',
    description: 'Single-layer 5-zone bed adhesion calibration squares across the build plate.',
    generate: generateBedLevelGrid,
  },
];
