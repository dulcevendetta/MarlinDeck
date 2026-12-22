import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Play,
  Pause,
  Square,
  Upload,
  Layers,
  Crosshair,
  Box,
} from 'lucide-react';
import type {
  MachineSettings,
  ParsedGCode,
  PrinterTelemetry,
  PrintJobState,
} from '../types/printer';
import { formatDuration } from '../engine/gcodeParser';

interface PrinterViewport3DProps {
  telemetry: PrinterTelemetry;
  settings: MachineSettings;
  gcode: ParsedGCode | null;
  activeLayerLimit: number;
  onActiveLayerLimitChange: (layer: number) => void;
  printJob: PrintJobState;
  onStartPrint: () => void;
  onPausePrint: () => void;
  onStopPrint: () => void;
  onUploadGCode: (file: File) => void;
  onSelectSample: (sampleId: string) => void;
  samples: Array<{ id: string; name: string }>;
  selectedSampleId: string;
}

type CameraPreset = 'iso' | 'top' | 'front' | 'nozzle';

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createBedPlateTexture(bedX: number, bedY: number, origin: 'corner' | 'center'): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Matte textured PEI dark graphite base
  ctx.fillStyle = '#171C24';
  ctx.fillRect(0, 0, size, size);

  // Subtle PEI speckle grain
  ctx.fillStyle = 'rgba(255,255,255,0.018)';
  for (let i = 0; i < 4200; i++) {
    const gx = Math.random() * size;
    const gy = Math.random() * size;
    ctx.fillRect(gx, gy, 1.5, 1.5);
  }

  const maxDim = Math.max(bedX, bedY);
  const pxPerMmX = size / bedX;
  const pxPerMmY = size / bedY;

  // Minor 10mm grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= bedX; x += 10) {
    const px = x * pxPerMmX;
    ctx.moveTo(px, 0);
    ctx.lineTo(px, size);
  }
  for (let y = 0; y <= bedY; y += 10) {
    const py = size - y * pxPerMmY;
    ctx.moveTo(0, py);
    ctx.lineTo(size, py);
  }
  ctx.stroke();

  // Major 50mm grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= bedX; x += 50) {
    const px = x * pxPerMmX;
    ctx.moveTo(px, 0);
    ctx.lineTo(px, size);
  }
  for (let y = 0; y <= bedY; y += 50) {
    const py = size - y * pxPerMmY;
    ctx.moveTo(0, py);
    ctx.lineTo(size, py);
  }
  ctx.stroke();

  // Center crosshair
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Outer perimeter bevel line
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, size - 6, size - 6);

  // Axis & numeric markings
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(203, 213, 225, 0.65)';
  const labelStep = maxDim > 260 ? 50 : 50;
  for (let x = labelStep; x < bedX; x += labelStep) {
    const val = origin === 'center' ? x - bedX / 2 : x;
    ctx.fillText(String(val), x * pxPerMmX + 6, size - 14);
  }
  for (let y = labelStep; y < bedY; y += labelStep) {
    const val = origin === 'center' ? y - bedY / 2 : y;
    ctx.fillText(String(val), 10, size - y * pxPerMmY - 8);
  }

  // Origin tag
  ctx.fillStyle = '#F59E0B';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText(origin === 'center' ? 'X0 Y0' : '0,0', 14, size - 16);

  // Bed title watermark (subtle physical silkscreen look)
  ctx.fillStyle = 'rgba(226, 232, 240, 0.25)';
  ctx.font = '600 20px "Outfit", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${bedX} × ${bedY} mm`, size - 20, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Coordinate conversion: Printer (X right, Y back, Z up) -> Three.js (X right, Y up, Z front)
function printerToWorld(
  px: number,
  py: number,
  pz: number,
  bedX: number,
  bedY: number,
  origin: 'corner' | 'center',
  out: THREE.Vector3
): THREE.Vector3 {
  const wx = origin === 'center' ? px : px - bedX / 2;
  const wz = origin === 'center' ? -py : bedY / 2 - py;
  return out.set(wx, pz, wz);
}

const _tmpVec = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();

export const PrinterViewport3D: React.FC<PrinterViewport3DProps> = ({
  telemetry,
  settings,
  gcode,
  activeLayerLimit,
  onActiveLayerLimitChange,
  printJob,
  onStartPrint,
  onPausePrint,
  onStopPrint,
  onUploadGCode,
  onSelectSample,
  samples,
  selectedSampleId,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [showTravels, setShowTravels] = useState(true);
  const [showFrame, setShowFrame] = useState(true);
  const [showGuides, setShowGuides] = useState(true);
  const [followNozzle, setFollowNozzle] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');

  // Keep latest props in refs so WebGL mount never resets
  const telemetryRef = useRef(telemetry);
  const settingsRef = useRef(settings);
  const gcodeRef = useRef(gcode);
  const layerLimitRef = useRef(activeLayerLimit);
  const showTravelsRef = useRef(showTravels);
  const showFrameRef = useRef(showFrame);
  const showGuidesRef = useRef(showGuides);
  const followNozzleRef = useRef(followNozzle);
  const printJobRef = useRef(printJob);

  telemetryRef.current = telemetry;
  settingsRef.current = settings;
  gcodeRef.current = gcode;
  layerLimitRef.current = activeLayerLimit;
  showTravelsRef.current = showTravels;
  showFrameRef.current = showFrame;
  showGuidesRef.current = showGuides;
  followNozzleRef.current = followNozzle;
  printJobRef.current = printJob;

  const sceneRefs = useRef<{
    rebuildMachine?: () => void;
    rebuildToolpath?: () => void;
    applyCameraPreset?: (preset: CameraPreset) => void;
    requestRender?: () => void;
  }>({});

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 480);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d1015);
    scene.fog = new THREE.FogExp2(0x0d1015, 0.00095);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      38,
      (container.clientWidth || 800) / Math.max(1, container.clientHeight || 480),
      1,
      4000
    );
    camera.position.set(270, 225, 310);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 45;
    controls.maxDistance = 1200;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.target.set(0, 48, 0);
    controls.update();

    // 3-point studio lighting
    const hemi = new THREE.HemisphereLight(0xb8d4f5, 0x1a1d24, 0.65);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.0);
    keyLight.position.set(240, 380, 220);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 50;
      keyLight.shadow.camera.far = 1100;
      const d = 240;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7cc4ff, 0.9);
    rimLight.position.set(-280, 220, -240);
    scene.add(rimLight);

    // Subtle workbench floor plane
    const floorGeo = new THREE.PlaneGeometry(1800, 1800);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b0e13,
      roughness: 0.92,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -18;
    floor.receiveShadow = true;
    scene.add(floor);

    // Groups
    const machineGroup = new THREE.Group();
    const frameGroup = new THREE.Group();
    const gantryBridgeGroup = new THREE.Group();
    const printHeadGroup = new THREE.Group();
    const toolpathGroup = new THREE.Group();
    const guideGroup = new THREE.Group();
    scene.add(machineGroup, frameGroup, gantryBridgeGroup, printHeadGroup, toolpathGroup, guideGroup);

    // Reusable materials
    const aluDarkMat = new THREE.MeshStandardMaterial({ color: 0x222832, metalness: 0.72, roughness: 0.34 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.18 });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      metalness: 0.88,
      roughness: 0.24,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    const shroudMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, metalness: 0.18, roughness: 0.56 });
    const heatsinkMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.86, roughness: 0.28 });
    const heaterMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, metalness: 0.6, roughness: 0.36 });
    const accentAmberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.3, roughness: 0.42 });

    // Composite Printhead / Extruder assembly (origin at nozzle tip = 0,0,0)
    const nozzleTip = new THREE.Mesh(new THREE.ConeGeometry(2.4, 6.2, 16), brassMat);
    nozzleTip.rotation.x = Math.PI;
    nozzleTip.position.y = 3.1;
    nozzleTip.castShadow = true;

    const nozzleHex = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 3, 6), brassMat);
    nozzleHex.position.y = 7.4;

    const heaterBlock = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 16), heaterMat);
    heaterBlock.position.y = 12.6;
    heaterBlock.castShadow = true;

    const throat = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 6, 12), steelMat);
    throat.position.y = 19;

    // Heatsink cooling fins
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 1.4, 20), heatsinkMat);
      fin.position.y = 22.5 + i * 3.4;
      printHeadGroup.add(fin);
    }

    const fanShroud = new THREE.Mesh(new THREE.BoxGeometry(28, 22, 26), shroudMat);
    fanShroud.position.set(0, 29, -4);
    fanShroud.castShadow = true;

    const fanRing = new THREE.Mesh(new THREE.TorusGeometry(8.2, 1.4, 10, 24), accentAmberMat);
    fanRing.position.set(0, 29, 9.2);

    const extruderTop = new THREE.Mesh(new THREE.BoxGeometry(22, 14, 20), aluDarkMat);
    extruderTop.position.set(0, 46, -4);

    // Subtle filament tube stub
    const ptfe = new THREE.Mesh(
      new THREE.CylinderGeometry(2, 2, 24, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4, metalness: 0.1 })
    );
    ptfe.position.set(0, 62, -2);

    // Active position LED beacon ring on toolhead
    const nozzleGlow = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 5.2, 24),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      })
    );
    nozzleGlow.rotation.x = -Math.PI / 2;
    nozzleGlow.position.y = 0.2;

    printHeadGroup.add(
      nozzleTip,
      nozzleHex,
      heaterBlock,
      throat,
      fanShroud,
      fanRing,
      extruderTop,
      ptfe,
      nozzleGlow
    );

    // Crosshair drop guides from nozzle tip to bed edges
    const guideLineMatX = new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.65 });
    const guideLineMatY = new THREE.LineBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.65 });
    const guideLineMatZ = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 });

    const xGuideGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const yGuideGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const zGuideGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);

    const xGuideLine = new THREE.Line(xGuideGeo, guideLineMatX);
    const yGuideLine = new THREE.Line(yGuideGeo, guideLineMatY);
    const zGuideLine = new THREE.Line(zGuideGeo, guideLineMatZ);
    guideGroup.add(xGuideLine, yGuideLine, zGuideLine);

    // Smoothly animated nozzle world position
    const currentPos = new THREE.Vector3();
    printerToWorld(
      telemetryRef.current.position.x,
      telemetryRef.current.position.y,
      telemetryRef.current.position.z,
      settingsRef.current.bedX,
      settingsRef.current.bedY,
      settingsRef.current.origin,
      currentPos
    );

    let bedTexture: THREE.CanvasTexture | null = null;
    let xRailMesh: THREE.Mesh | null = null;

    const clearGroup = (group: THREE.Group) => {
      while (group.children.length > 0) {
        const child = group.children.pop()!;
        if ((child as THREE.Mesh).geometry) (child as THREE.Mesh).geometry.dispose();
        if ((child as THREE.Mesh).material) {
          const m = (child as THREE.Mesh).material;
          if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
          else if (
            m !== aluDarkMat &&
            m !== steelMat &&
            m !== brassMat &&
            m !== shroudMat &&
            m !== heatsinkMat &&
            m !== heaterMat &&
            m !== accentAmberMat
          ) {
            m.dispose();
          }
        }
      }
    };

    const rebuildMachine = () => {
      clearGroup(machineGroup);
      clearGroup(frameGroup);
      clearGroup(gantryBridgeGroup);

      const { bedX, bedY, buildZ, origin } = settingsRef.current;
      const framePad = 30;
      const fw = bedX + framePad * 2;
      const fd = bedY + framePad * 2;
      const fh = buildZ + 46;

      // Build plate base aluminum slab
      const plateGeo = new THREE.BoxGeometry(bedX, 4, bedY);
      if (bedTexture) bedTexture.dispose();
      bedTexture = createBedPlateTexture(bedX, bedY, origin);
      bedTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

      const bedTopMat = new THREE.MeshStandardMaterial({
        map: bedTexture,
        roughness: 0.48,
        metalness: 0.32,
      });
      const bedSideMat = new THREE.MeshStandardMaterial({ color: 0x2a313d, metalness: 0.72, roughness: 0.35 });
      const plate = new THREE.Mesh(plateGeo, [
        bedSideMat,
        bedSideMat,
        bedTopMat,
        bedSideMat,
        bedSideMat,
        bedSideMat,
      ]);
      plate.position.y = -2;
      plate.receiveShadow = true;
      machineGroup.add(plate);

      // Heated bed carriage sub-frame
      const subPlate = new THREE.Mesh(new THREE.BoxGeometry(bedX - 18, 6, bedY - 18), aluDarkMat);
      subPlate.position.y = -8;
      machineGroup.add(subPlate);

      // Leveling corner springs/posts
      const cornerOffsets = [
        [-bedX / 2 + 22, -bedY / 2 + 22],
        [bedX / 2 - 22, -bedY / 2 + 22],
        [-bedX / 2 + 22, bedY / 2 - 22],
        [bedX / 2 - 22, bedY / 2 - 22],
      ];
      for (const [cx, cz] of cornerOffsets) {
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 10, 18), brassMat);
        knob.position.set(cx, -13, cz);
        machineGroup.add(knob);
      }

      // Origin axes indicator arrow cluster on bed corner
      const ox = origin === 'center' ? 0 : -bedX / 2;
      const oz = origin === 'center' ? 0 : bedY / 2;
      const axes = new THREE.AxesHelper(36);
      axes.position.set(ox, 0.35, oz);
      axes.rotation.x = -Math.PI / 2; // Y points toward back (-Z)
      machineGroup.add(axes);

      // Frame extrusions (CoreXY / Portal cube silhouette)
      const extSize = 14;
      const postGeo = new THREE.BoxGeometry(extSize, fh, extSize);
      const postCoords = [
        [-fw / 2, -fd / 2],
        [fw / 2, -fd / 2],
        [-fw / 2, fd / 2],
        [fw / 2, fd / 2],
      ];
      for (const [px, pz] of postCoords) {
        const post = new THREE.Mesh(postGeo, aluDarkMat);
        post.position.set(px, fh / 2 - 18, pz);
        post.castShadow = true;
        frameGroup.add(post);
      }

      // Base perimeter rails
      const railXGeo = new THREE.BoxGeometry(fw + extSize, extSize, extSize);
      const railZGeo = new THREE.BoxGeometry(extSize, extSize, fd);
      const baseFront = new THREE.Mesh(railXGeo, aluDarkMat);
      baseFront.position.set(0, -11, fd / 2);
      const baseBack = new THREE.Mesh(railXGeo, aluDarkMat);
      baseBack.position.set(0, -11, -fd / 2);
      const baseLeft = new THREE.Mesh(railZGeo, aluDarkMat);
      baseLeft.position.set(-fw / 2, -11, 0);
      const baseRight = new THREE.Mesh(railZGeo, aluDarkMat);
      baseRight.position.set(fw / 2, -11, 0);
      frameGroup.add(baseFront, baseBack, baseLeft, baseRight);

      // Top perimeter rails
      const topY = fh - 18;
      const topFront = new THREE.Mesh(railXGeo, aluDarkMat);
      topFront.position.set(0, topY, fd / 2);
      const topBack = new THREE.Mesh(railXGeo, aluDarkMat);
      topBack.position.set(0, topY, -fd / 2);
      const topLeft = new THREE.Mesh(railZGeo, aluDarkMat);
      topLeft.position.set(-fw / 2, topY, 0);
      const topRight = new THREE.Mesh(railZGeo, aluDarkMat);
      topRight.position.set(fw / 2, topY, 0);
      frameGroup.add(topFront, topBack, topLeft, topRight);

      // Subtle wireframe build-volume envelope box
      const volGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(bedX, buildZ, bedY));
      const volLine = new THREE.LineSegments(
        volGeo,
        new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.35 })
      );
      volLine.position.y = buildZ / 2;
      frameGroup.add(volLine);

      // Z linear guide rods (left & right back corners)
      const rodGeo = new THREE.CylinderGeometry(3.2, 3.2, fh - 12, 12);
      const rodLeft = new THREE.Mesh(rodGeo, steelMat);
      rodLeft.position.set(-fw / 2 + 12, fh / 2 - 18, -fd / 2 + 16);
      const rodRight = new THREE.Mesh(rodGeo, steelMat);
      rodRight.position.set(fw / 2 - 12, fh / 2 - 18, -fd / 2 + 16);
      frameGroup.add(rodLeft, rodRight);

      // Moving gantry X-bridge rail (tracks nozzle Z & Y)
      const railSpan = fw - 12;
      xRailMesh = new THREE.Mesh(new THREE.BoxGeometry(railSpan, 9, 11), steelMat);
      xRailMesh.position.set(0, 32, -8);
      gantryBridgeGroup.add(xRailMesh);

      const endCapL = new THREE.Mesh(new THREE.BoxGeometry(14, 16, 18), accentAmberMat);
      endCapL.position.set(-railSpan / 2 + 4, 32, -8);
      const endCapR = new THREE.Mesh(new THREE.BoxGeometry(14, 16, 18), accentAmberMat);
      endCapR.position.set(railSpan / 2 - 4, 32, -8);
      gantryBridgeGroup.add(endCapL, endCapR);
    };

    const rebuildToolpath = () => {
      clearGroup(toolpathGroup);
      const parsed = gcodeRef.current;
      if (!parsed || parsed.moves.length === 0) return;

      const { bedX, bedY, origin } = settingsRef.current;
      const limit = layerLimitRef.current;
      const activeLine = printJobRef.current.status === 'printing' || printJobRef.current.status === 'paused'
        ? printJobRef.current.currentLine
        : Infinity;

      const extPositions: number[] = [];
      const extColors: number[] = [];
      const travPositions: number[] = [];
      const travColors: number[] = [];

      const colDone = new THREE.Color(0xf59e0b);
      const colActiveLayer = new THREE.Color(0xfde68a);
      const colPending = new THREE.Color(0x475569);
      const colTravel = new THREE.Color(0x38bdf8);

      const p1 = new THREE.Vector3();
      const p2 = new THREE.Vector3();

      for (const m of parsed.moves) {
        if (m.layer > limit) continue;

        printerToWorld(m.x1, m.y1, m.z1, bedX, bedY, origin, p1);
        printerToWorld(m.x2, m.y2, m.z2, bedX, bedY, origin, p2);

        if (m.type === 'extrude') {
          extPositions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
          const col =
            m.lineIndex > activeLine
              ? colPending
              : m.layer === limit
              ? colActiveLayer
              : colDone;
          extColors.push(col.r, col.g, col.b, col.r, col.g, col.b);
        } else if (m.type === 'travel' && showTravelsRef.current) {
          travPositions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
          travColors.push(colTravel.r, colTravel.g, colTravel.b, colTravel.r, colTravel.g, colTravel.b);
        }
      }

      if (extPositions.length > 0) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(extPositions, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(extColors, 3));
        const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.94 });
        toolpathGroup.add(new THREE.LineSegments(geo, mat));
      }

      if (travPositions.length > 0) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(travPositions, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(travColors, 3));
        const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.28 });
        toolpathGroup.add(new THREE.LineSegments(geo, mat));
      }
    };

    let cameraTransitioning = false;
    const applyCameraPreset = (preset: CameraPreset) => {
      const { bedX, bedY, buildZ } = settingsRef.current;
      const span = Math.max(bedX, bedY, buildZ);
      if (preset === 'iso') {
        _camGoalPos.set(span * 1.15, span * 0.92, span * 1.25);
        _camGoalTarget.set(0, Math.min(48, buildZ * 0.2), 0);
      } else if (preset === 'top') {
        _camGoalPos.set(0, span * 1.75, 0.1);
        _camGoalTarget.set(0, 0, 0);
      } else if (preset === 'front') {
        _camGoalPos.set(0, buildZ * 0.38, span * 1.6);
        _camGoalTarget.set(0, buildZ * 0.2, 0);
      } else {
        _camGoalPos.set(currentPos.x + 70, currentPos.y + 42, currentPos.z + 82);
        _camGoalTarget.copy(currentPos);
      }
      cameraTransitioning = true;
      requestRender();
    };

    const onControlsStart = () => {
      cameraTransitioning = false;
    };
    controls.addEventListener('start', onControlsStart);

    rebuildMachine();
    rebuildToolpath();

    let frameId = 0;
    let lastTime = performance.now();
    let renderBusy = false;
    let renderDirty = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const stepAndRender = () => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const s = settingsRef.current;
      const tel = telemetryRef.current;

      printerToWorld(tel.position.x, tel.position.y, tel.position.z, s.bedX, s.bedY, s.origin, _tmpVec);
      const lambda = isSoftwareGl ? 60 : 12;
      currentPos.x = THREE.MathUtils.damp(currentPos.x, _tmpVec.x, lambda, dt);
      currentPos.y = THREE.MathUtils.damp(currentPos.y, _tmpVec.y, lambda, dt);
      currentPos.z = THREE.MathUtils.damp(currentPos.z, _tmpVec.z, lambda, dt);

      printHeadGroup.position.copy(currentPos);
      gantryBridgeGroup.position.set(0, currentPos.y, currentPos.z);

      // Update thermal emissive glow on brass nozzle
      const heatRatio = Math.max(0, Math.min(1, (tel.hotend.actual - 60) / 210));
      brassMat.emissive.setRGB(heatRatio * 0.95, heatRatio * 0.25, heatRatio * 0.02);
      brassMat.emissiveIntensity = heatRatio * 0.85;

      // Update visibility toggles
      frameGroup.visible = showFrameRef.current;
      guideGroup.visible = showGuidesRef.current;

      // Update axis guide lines
      const hx = s.bedX / 2;
      const hz = s.bedY / 2;
      xGuideGeo.setFromPoints([
        new THREE.Vector3(-hx, 0.4, currentPos.z),
        new THREE.Vector3(hx, 0.4, currentPos.z),
      ]);
      yGuideGeo.setFromPoints([
        new THREE.Vector3(currentPos.x, 0.4, -hz),
        new THREE.Vector3(currentPos.x, 0.4, hz),
      ]);
      zGuideGeo.setFromPoints([
        new THREE.Vector3(currentPos.x, 0.4, currentPos.z),
        new THREE.Vector3(currentPos.x, currentPos.y, currentPos.z),
      ]);

      // Follow nozzle mode
      if (followNozzleRef.current && !cameraTransitioning) {
        controls.target.lerp(currentPos, isSoftwareGl ? 1 : 0.14);
      }

      // Smooth camera preset transition
      if (cameraTransitioning) {
        const camLambda = isSoftwareGl ? 60 : 7;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, camLambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, camLambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, camLambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, camLambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, camLambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, camLambda, dt);

        if (
          camera.position.distanceTo(_camGoalPos) < 0.8 &&
          controls.target.distanceTo(_camGoalTarget) < 0.5
        ) {
          cameraTransitioning = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      const stillMoving =
        currentPos.distanceTo(_tmpVec) > 0.15 || cameraTransitioning;

      return stillMoving;
    };

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const keepGoing = stepAndRender();
        const done = () => {
          renderBusy = false;
          if (renderDirty || keepGoing) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    controls.addEventListener('change', requestRender);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 800;
      const h = Math.max(1, container.clientHeight || 480);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // ignore compile hint issues
      }
    }

    sceneRefs.current = {
      rebuildMachine: () => {
        rebuildMachine();
        requestRender();
      },
      rebuildToolpath: () => {
        rebuildToolpath();
        requestRender();
      },
      applyCameraPreset,
      requestRender,
    };

    requestRender();

    return () => {
      resizeObserver.disconnect();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.removeEventListener('change', requestRender);
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      clearGroup(machineGroup);
      clearGroup(frameGroup);
      clearGroup(gantryBridgeGroup);
      clearGroup(toolpathGroup);
      bedTexture?.dispose();
      envTex.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      xGuideGeo.dispose();
      yGuideGeo.dispose();
      zGuideGeo.dispose();
      guideLineMatX.dispose();
      guideLineMatY.dispose();
      guideLineMatZ.dispose();
      renderer.dispose();
    };
  }, []);

  // Reactive updates without rebuilding WebGL context
  useEffect(() => {
    sceneRefs.current.rebuildMachine?.();
    sceneRefs.current.rebuildToolpath?.();
  }, [settings.bedX, settings.bedY, settings.buildZ, settings.origin]);

  useEffect(() => {
    sceneRefs.current.rebuildToolpath?.();
  }, [gcode, activeLayerLimit, showTravels, printJob.currentLine, printJob.status]);

  useEffect(() => {
    sceneRefs.current.requestRender?.();
  }, [telemetry.position.x, telemetry.position.y, telemetry.position.z, telemetry.hotend.actual, showFrame, showGuides, followNozzle]);

  const handlePreset = (p: CameraPreset) => {
    setCameraPreset(p);
    sceneRefs.current.applyCameraPreset?.(p);
  };

  const totalLayers = gcode ? gcode.totalLayers : 1;
  const pct = printJob.totalLines > 0 ? Math.round((printJob.currentLine / printJob.totalLines) * 100) : 0;

  return (
    <div className="relative h-full min-h-[380px] w-full overflow-hidden rounded-xl border border-[#252C37] bg-[#0D1015]">
      {/* Dedicated WebGL Mount */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0B0D10]/90 p-6 text-center">
          <div>
            <p className="font-display text-base font-semibold text-white">3D Viewport Context Interrupted</p>
            <p className="mt-1 text-xs text-slate-400">Waiting for WebGL graphics context recovery.</p>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Coordinate & File Overlay (no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-col gap-1.5">
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-[#252C37] bg-[#0E1218]/92 px-3 py-1.5 text-xs">
          <span className="font-mono font-semibold text-rose-400 tabular-nums">
            X {telemetry.position.x.toFixed(2)}
          </span>
          <span className="text-slate-600">·</span>
          <span className="font-mono font-semibold text-emerald-400 tabular-nums">
            Y {telemetry.position.y.toFixed(2)}
          </span>
          <span className="text-slate-600">·</span>
          <span className="font-mono font-semibold text-sky-400 tabular-nums">
            Z {telemetry.position.z.toFixed(2)}
          </span>
          <span className="hidden text-slate-600 sm:inline">·</span>
          <span className="hidden font-mono text-amber-400 tabular-nums sm:inline">
            E {telemetry.position.e.toFixed(1)}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-[#252C37] bg-[#0E1218]/88 px-2.5 py-1 text-[11px] text-slate-300">
          <select
            value={selectedSampleId}
            onChange={(e) => onSelectSample(e.target.value)}
            className="bg-transparent text-[11px] font-medium text-slate-200 focus:outline-none"
            aria-label="Select sample G-code model"
          >
            {samples.map((s) => (
              <option key={s.id} value={s.id} className="bg-[#12161C] text-slate-200">
                {s.name}
              </option>
            ))}
            {selectedSampleId === 'custom' && gcode && (
              <option value="custom" className="bg-[#12161C] text-amber-300">
                {gcode.name}
              </option>
            )}
          </select>
          <span className="text-slate-600">|</span>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 whitespace-nowrap font-medium text-amber-400 hover:text-amber-300"
          >
            <Upload className="h-3 w-3" />
            Load G-code
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".gcode,.gco,.gc,.nc,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadGCode(file);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Collapsible Bottom Dock */}
      <div className="absolute bottom-3 left-1/2 z-10 flex w-[min(780px,96%)] -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1 flex items-center gap-1 rounded-t-md border border-b-0 border-[#252C37] bg-[#0E1218]/92 px-2.5 py-0.5 text-[11px] font-medium text-slate-400 transition-colors hover:text-slate-200"
        >
          {dockOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          {dockOpen ? 'Hide Controls' : 'Show Controls'}
        </button>

        {dockOpen && (
          <div className="flex w-full flex-col gap-2 rounded-xl border border-[#252C37] bg-[#0E1218]/94 px-3.5 py-2.5">
            {/* Row 1: Layer Scrubber + Print Transport */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                {printJob.status === 'printing' ? (
                  <button
                    type="button"
                    onClick={onPausePrint}
                    className="flex h-7 items-center gap-1 rounded-md bg-amber-500 px-2.5 text-xs font-semibold text-[#0B0D10] hover:bg-amber-400 whitespace-nowrap shrink-0"
                  >
                    <Pause className="h-3.5 w-3.5" />
                    Pause
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onStartPrint}
                    disabled={!gcode}
                    className="flex h-7 items-center gap-1 rounded-md bg-amber-500 px-2.5 text-xs font-semibold text-[#0B0D10] hover:bg-amber-400 disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {printJob.status === 'paused' ? 'Resume' : 'Stream Print'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onStopPrint}
                  disabled={printJob.status === 'idle'}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-[#323C4A] bg-[#171C24] text-slate-300 hover:bg-rose-500/20 hover:text-rose-300 disabled:opacity-35"
                  title="Stop Print Job"
                >
                  <Square className="h-3 w-3" />
                </button>
              </div>

              <div className="flex min-w-[160px] flex-1 items-center gap-2">
                <Layers className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, totalLayers - 1)}
                  value={Math.min(activeLayerLimit, Math.max(0, totalLayers - 1))}
                  onChange={(e) => onActiveLayerLimitChange(Number(e.target.value))}
                  className="precision-slider w-full"
                  aria-label="Inspect G-code layers"
                />
                <span className="shrink-0 font-mono text-[11px] text-slate-300 tabular-nums">
                  L{Math.min(activeLayerLimit + 1, totalLayers)}/{totalLayers}
                </span>
              </div>

              {printJob.status !== 'idle' && (
                <div className="font-mono text-[11px] text-amber-300 tabular-nums whitespace-nowrap shrink-0">
                  {pct}% · {formatDuration(printJob.elapsedSec)}
                </div>
              )}
            </div>

            {/* Row 2: Camera Presets + Display Toggles */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1E2430] pt-2">
              <div className="flex items-center gap-1">
                {(['iso', 'top', 'front', 'nozzle'] as CameraPreset[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handlePreset(p)}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                      cameraPreset === p
                        ? 'bg-[#252C37] text-white'
                        : 'text-slate-400 hover:bg-[#1A2029] hover:text-slate-200'
                    }`}
                  >
                    {p === 'iso' ? 'Iso' : p === 'nozzle' ? 'Nozzle' : p}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowTravels((v) => !v)}
                  className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                    showTravels ? 'bg-sky-500/15 text-sky-300' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <Eye className="h-3 w-3" />
                  Travels
                </button>
                <button
                  type="button"
                  onClick={() => setShowFrame((v) => !v)}
                  className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                    showFrame ? 'bg-[#252C37] text-slate-200' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <Box className="h-3 w-3" />
                  Frame
                </button>
                <button
                  type="button"
                  onClick={() => setShowGuides((v) => !v)}
                  className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                    showGuides ? 'bg-[#252C37] text-slate-200' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <Crosshair className="h-3 w-3" />
                  Axes
                </button>
                <button
                  type="button"
                  onClick={() => setFollowNozzle((v) => !v)}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                    followNozzle ? 'bg-amber-500/20 text-amber-300' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  Follow
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
