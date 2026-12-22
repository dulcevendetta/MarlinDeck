import type { GCodeLayerMeta, GCodeMove, ParsedGCode } from '../types/printer';

function parseWords(code: string): Record<string, number> {
  const words: Record<string, number> = {};
  const re = /([A-Z])(-?\d+(?:\.\d+)?)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) {
    words[m[1].toUpperCase()] = parseFloat(m[2]);
  }
  return words;
}

export function parseGCode(name: string, source: string): ParsedGCode {
  const lines = source.split(/\r?\n/);
  const moves: GCodeMove[] = [];
  const layers: GCodeLayerMeta[] = [];

  let absXYZ = true;
  let absE = true;
  let x = 0;
  let y = 0;
  let z = 0;
  let e = 0;
  let feedrate = 1800; // mm/min

  let currentLayer = 0;
  let lastExtrudeZ = -1;
  let layerStartMove = 0;
  let layerExtrudes = 0;
  let layerTravels = 0;

  let totalFilament = 0;
  let totalTimeSec = 0;
  let extrudeMoves = 0;
  let travelMoves = 0;
  let retractions = 0;
  let maxFeedrate = 0;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  const commitLayer = (endIdx: number) => {
    if (endIdx > layerStartMove && (layerExtrudes > 0 || layerTravels > 0)) {
      layers.push({
        layer: currentLayer,
        z: lastExtrudeZ >= 0 ? lastExtrudeZ : z,
        startMoveIndex: layerStartMove,
        endMoveIndex: endIdx - 1,
        extrudeMoves: layerExtrudes,
        travelMoves: layerTravels,
      });
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const clean = raw.split(';')[0].trim();
    if (!clean) continue;

    const upper = clean.toUpperCase();
    const cmd = upper.split(/\s+/)[0];

    if (cmd === 'G90') {
      absXYZ = true;
      continue;
    }
    if (cmd === 'G91') {
      absXYZ = false;
      continue;
    }
    if (cmd === 'M82') {
      absE = true;
      continue;
    }
    if (cmd === 'M83') {
      absE = false;
      continue;
    }
    if (cmd === 'G28') {
      x = 0;
      y = 0;
      z = 0;
      continue;
    }

    const words = parseWords(upper);

    if (cmd === 'G92') {
      if (words.X !== undefined) x = words.X;
      if (words.Y !== undefined) y = words.Y;
      if (words.Z !== undefined) z = words.Z;
      if (words.E !== undefined) e = words.E;
      continue;
    }

    if (cmd === 'G0' || cmd === 'G1') {
      const nx = words.X !== undefined ? (absXYZ ? words.X : x + words.X) : x;
      const ny = words.Y !== undefined ? (absXYZ ? words.Y : y + words.Y) : y;
      const nz = words.Z !== undefined ? (absXYZ ? words.Z : z + words.Z) : z;
      const ne = words.E !== undefined ? (absE ? words.E : e + words.E) : e;
      if (words.F !== undefined && words.F > 0) {
        feedrate = words.F;
        if (feedrate > maxFeedrate) maxFeedrate = feedrate;
      }

      const eDelta = ne - e;
      const dx = nx - x;
      const dy = ny - y;
      const dz = nz - z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (dist > 0.0001 || Math.abs(eDelta) > 0.0001) {
        const type: GCodeMove['type'] =
          eDelta > 0.00001 && dist > 0.0001
            ? 'extrude'
            : eDelta < -0.0001
            ? 'retract'
            : 'travel';

        if (type === 'extrude') {
          if (Math.abs(nz - lastExtrudeZ) > 0.02) {
            if (lastExtrudeZ >= 0) {
              commitLayer(moves.length);
              currentLayer += 1;
            }
            lastExtrudeZ = nz;
            layerStartMove = moves.length;
            layerExtrudes = 0;
            layerTravels = 0;
          }
          totalFilament += eDelta;
          extrudeMoves += 1;
          layerExtrudes += 1;

          if (nx < minX) minX = nx;
          if (nx > maxX) maxX = nx;
          if (ny < minY) minY = ny;
          if (ny > maxY) maxY = ny;
          if (nz < minZ) minZ = nz;
          if (nz > maxZ) maxZ = nz;
        } else if (type === 'retract') {
          retractions += 1;
        } else {
          travelMoves += 1;
          layerTravels += 1;
        }

        if (dist > 0 && feedrate > 0) {
          totalTimeSec += dist / (feedrate / 60);
        }

        moves.push({
          lineIndex: i,
          raw,
          layer: currentLayer,
          x1: x,
          y1: y,
          z1: z,
          x2: nx,
          y2: ny,
          z2: nz,
          type,
          feedrate,
          eDelta,
        });
      }

      x = nx;
      y = ny;
      z = nz;
      e = ne;
    } else if (cmd === 'G2' || cmd === 'G3') {
      // Approximate arc moves as small linear segments for visualization
      const cw = cmd === 'G2';
      const nx = words.X !== undefined ? (absXYZ ? words.X : x + words.X) : x;
      const ny = words.Y !== undefined ? (absXYZ ? words.Y : y + words.Y) : y;
      const nz = words.Z !== undefined ? (absXYZ ? words.Z : z + words.Z) : z;
      const ne = words.E !== undefined ? (absE ? words.E : e + words.E) : e;
      const cx = x + (words.I ?? 0);
      const cy = y + (words.J ?? 0);
      const radius = Math.hypot(x - cx, y - cy);
      if (words.F !== undefined && words.F > 0) feedrate = words.F;

      if (radius > 0.01) {
        let aStart = Math.atan2(y - cy, x - cx);
        let aEnd = Math.atan2(ny - cy, nx - cx);
        if (cw && aEnd >= aStart) aEnd -= Math.PI * 2;
        if (!cw && aEnd <= aStart) aEnd += Math.PI * 2;
        const segments = Math.max(8, Math.min(48, Math.ceil((Math.abs(aEnd - aStart) * radius) / 1.5)));
        let px = x;
        let py = y;
        let pz = z;
        const eTotal = ne - e;
        const eSeg = eTotal / segments;
        const type: GCodeMove['type'] = eTotal > 0.0001 ? 'extrude' : 'travel';

        if (type === 'extrude' && Math.abs(nz - lastExtrudeZ) > 0.02) {
          if (lastExtrudeZ >= 0) {
            commitLayer(moves.length);
            currentLayer += 1;
          }
          lastExtrudeZ = nz;
          layerStartMove = moves.length;
          layerExtrudes = 0;
          layerTravels = 0;
        }

        for (let s = 1; s <= segments; s++) {
          const t = s / segments;
          const ang = aStart + (aEnd - aStart) * t;
          const sx = cx + Math.cos(ang) * radius;
          const sy = cy + Math.sin(ang) * radius;
          const sz = z + (nz - z) * t;
          moves.push({
            lineIndex: i,
            raw,
            layer: currentLayer,
            x1: px,
            y1: py,
            z1: pz,
            x2: sx,
            y2: sy,
            z2: sz,
            type,
            feedrate,
            eDelta: eSeg,
          });
          if (type === 'extrude') {
            extrudeMoves += 1;
            layerExtrudes += 1;
            if (sx < minX) minX = sx;
            if (sx > maxX) maxX = sx;
            if (sy < minY) minY = sy;
            if (sy > maxY) maxY = sy;
            if (sz < minZ) minZ = sz;
            if (sz > maxZ) maxZ = sz;
          } else {
            travelMoves += 1;
            layerTravels += 1;
          }
          totalTimeSec += Math.hypot(sx - px, sy - py, sz - pz) / (feedrate / 60);
          px = sx;
          py = sy;
          pz = sz;
        }
        if (eTotal > 0) totalFilament += eTotal;
      }

      x = nx;
      y = ny;
      z = nz;
      e = ne;
    }
  }

  commitLayer(moves.length);

  if (minX === Infinity) {
    minX = 0; maxX = 0; minY = 0; maxY = 0; minZ = 0; maxZ = 0;
  }

  // Approximate PLA mass for 1.75mm filament (area 2.405 mm², density 1.24 g/cm³)
  const filamentGrams = (totalFilament * 2.405 * 1.24) / 1000;

  return {
    name,
    source,
    lines,
    moves,
    layers,
    totalLayers: Math.max(1, layers.length),
    estimatedSeconds: Math.round(totalTimeSec),
    filamentMm: Math.round(totalFilament * 10) / 10,
    filamentGrams: Math.round(filamentGrams * 10) / 10,
    bounds: {
      minX: Math.round(minX * 10) / 10,
      maxX: Math.round(maxX * 10) / 10,
      minY: Math.round(minY * 10) / 10,
      maxY: Math.round(maxY * 10) / 10,
      minZ: Math.round(minZ * 10) / 10,
      maxZ: Math.round(maxZ * 10) / 10,
    },
    stats: {
      totalLines: lines.length,
      extrudeMoves,
      travelMoves,
      retractions,
      maxFeedrate,
    },
  };
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${m}m ${rem}s`;
  if (m > 0) return `${m}m ${rem}s`;
  return `${rem}s`;
}
