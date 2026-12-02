import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import {
  Camera,
  CameraOff,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Grid,
  Hand,
  Mic,
  MicOff,
  RotateCcw,
  RotateCw,
  Save,
} from 'lucide-react';
import { parseHolographicVoiceCommand } from '../../sok/index';
import type { SokLabHoloPart, SokLabProject } from '../../sok/types';

const MEDIAPIPE_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const COLOR_SWATCHES = [
  { label: 'Rubi KORVIL', hex: '#dc2626' },
  { label: 'Ouro Titânio', hex: '#eab308' },
  { label: 'Azul Ciano', hex: '#0ea5e9' },
  { label: 'Titânio Prata', hex: '#e2e8f0' },
  { label: 'Grafite', hex: '#1e293b' },
  { label: 'Esmeralda', hex: '#10b981' },
];

interface HolographicLabWorkbenchProps {
  project: SokLabProject;
  onUpdateProject: (updated: SokLabProject) => void;
  onSpeak: (text: string) => void;
  onSyncOrchestrator: (proj: SokLabProject) => void;
}

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();

function dist2d(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function buildCompositeGroupForProject(
  archetype: SokLabProject['presetArchetype'] = 'armor',
  parts: SokLabHoloPart[],
  wireframe: boolean
): {
  root: THREE.Group;
  partGroups: Map<string, { group: THREE.Group; basePos: THREE.Vector3; explodeVec: THREE.Vector3; materials: THREE.MeshPhysicalMaterial[] }>;
} {
  const root = new THREE.Group();
  const partGroups = new Map<
    string,
    {
      group: THREE.Group;
      basePos: THREE.Vector3;
      explodeVec: THREE.Vector3;
      materials: THREE.MeshPhysicalMaterial[];
    }
  >();

  const makeMat = (p: SokLabHoloPart, emissiveHex?: string, emissiveIntensity = 0) =>
    new THREE.MeshPhysicalMaterial({
      color: p.color,
      metalness: p.metalness,
      roughness: p.roughness,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18,
      wireframe,
      emissive: emissiveHex ? new THREE.Color(emissiveHex) : new THREE.Color('#000000'),
      emissiveIntensity,
    });

  const registerPart = (
    part: SokLabHoloPart,
    group: THREE.Group,
    basePos: THREE.Vector3,
    materials: THREE.MeshPhysicalMaterial[]
  ) => {
    group.position.copy(basePos);
    group.visible = part.visible;
    group.userData.labPartId = part.id;
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.labPartId = part.id;
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    root.add(group);
    partGroups.set(part.id, {
      group,
      basePos,
      explodeVec: new THREE.Vector3(part.offset[0], part.offset[1], part.offset[2]),
      materials,
    });
  };

  if (archetype === 'drone') {
    for (const part of parts) {
      const grp = new THREE.Group();
      const mats: THREE.MeshPhysicalMaterial[] = [];
      if (part.id.includes('chassis')) {
        const mat = makeMat(part);
        const trim = makeMat({ ...part, color: '#94a3b8', metalness: 0.92, roughness: 0.18 });
        mats.push(mat, trim);
        const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 0.24, 8), mat);
        const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), trim);
        canopy.position.y = 0.08;
        grp.add(hull, canopy);
        registerPart(part, grp, new THREE.Vector3(0, 1.35, 0), mats);
      } else if (part.id.includes('core')) {
        const mat = makeMat(part, part.color, 0.95);
        mats.push(mat);
        const gimbal = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 24), mat);
        const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 12, 32), mat);
        lensRing.position.z = 0.19;
        grp.add(gimbal, lensRing);
        registerPart(part, grp, new THREE.Vector3(0, 1.15, 0.34), mats);
      } else if (part.id.includes('arms')) {
        const mat = makeMat(part);
        mats.push(mat);
        const angles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
        for (const a of angles) {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.12), mat);
          arm.position.set(Math.cos(a) * 0.65, 0, Math.sin(a) * 0.65);
          arm.rotation.y = -a;
          grp.add(arm);
        }
        registerPart(part, grp, new THREE.Vector3(0, 1.38, 0), mats);
      } else if (part.id.includes('rotors')) {
        const mat = makeMat(part, part.color, 0.35);
        mats.push(mat);
        const angles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
        for (const a of angles) {
          const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 12, 36), mat);
          shroud.rotation.x = Math.PI / 2;
          shroud.position.set(Math.cos(a) * 1.18, 0, Math.sin(a) * 1.18);
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 16), mat);
          hub.position.set(Math.cos(a) * 1.18, 0, Math.sin(a) * 1.18);
          grp.add(shroud, hub);
        }
        registerPart(part, grp, new THREE.Vector3(0, 1.48, 0), mats);
      } else {
        const mat = makeMat(part);
        mats.push(mat);
        const bat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.62), mat);
        grp.add(bat);
        registerPart(part, grp, new THREE.Vector3(0, 1.58, -0.14), mats);
      }
    }
    return { root, partGroups };
  }

  if (archetype === 'turbine' || archetype === 'custom_3d') {
    for (const part of parts) {
      const grp = new THREE.Group();
      const mats: THREE.MeshPhysicalMaterial[] = [];
      if (part.id.includes('housing')) {
        const mat = makeMat(part);
        mats.push(mat);
        const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.92, 1.35, 32, 1, true), mat);
        outerRing.rotation.x = Math.PI / 2;
        outerRing.material.side = THREE.DoubleSide;
        const flange = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.07, 14, 48), mat);
        flange.position.z = 0.66;
        grp.add(outerRing, flange);
        registerPart(part, grp, new THREE.Vector3(0, 1.45, 0), mats);
      } else if (part.id.includes('shaft')) {
        const mat = makeMat(part);
        mats.push(mat);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.75, 24), mat);
        shaft.rotation.x = Math.PI / 2;
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.45, 24), mat);
        nose.rotation.x = Math.PI / 2;
        nose.position.z = 1.05;
        grp.add(shaft, nose);
        registerPart(part, grp, new THREE.Vector3(0, 1.45, 0), mats);
      } else if (part.id.includes('blades')) {
        const mat = makeMat(part, part.color, 0.25);
        mats.push(mat);
        for (let i = 0; i < 12; i++) {
          const angle = (i / 12) * Math.PI * 2;
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.22), mat);
          blade.position.set(Math.cos(angle) * 0.48, Math.sin(angle) * 0.48, 0);
          blade.rotation.z = angle;
          blade.rotation.y = 0.38;
          grp.add(blade);
        }
        registerPart(part, grp, new THREE.Vector3(0, 1.45, 0.2), mats);
      } else {
        const mat = makeMat(part, part.color, 0.55);
        mats.push(mat);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.08, 16, 48), mat);
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.52, 0.48, 28, 1, true), mat);
        nozzle.rotation.x = Math.PI / 2;
        nozzle.position.z = -0.3;
        nozzle.material.side = THREE.DoubleSide;
        grp.add(ring, nozzle);
        registerPart(part, grp, new THREE.Vector3(0, 1.45, -0.58), mats);
      }
    }
    return { root, partGroups };
  }

  // Armor Mark K-1 Composite Multi-Part Assembly (6 distinct articulated subsystems)
  for (const part of parts) {
    const grp = new THREE.Group();
    const mats: THREE.MeshPhysicalMaterial[] = [];

    if (part.id.includes('helmet')) {
      const armorMat = makeMat(part);
      const visorMat = makeMat({ ...part, color: '#38bdf8', metalness: 0.45, roughness: 0.1 }, '#38bdf8', 0.85);
      const jawMat = makeMat({ ...part, color: '#eab308', metalness: 0.94, roughness: 0.16 });
      mats.push(armorMat, visorMat, jawMat);

      const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 20), armorMat);
      cranium.scale.set(0.92, 1.12, 1.05);
      const faceplate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.18), jawMat);
      faceplate.position.set(0, -0.05, 0.16);
      const visorLeft = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.06), visorMat);
      visorLeft.position.set(-0.075, 0.04, 0.25);
      const visorRight = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.06), visorMat);
      visorRight.position.set(0.075, 0.04, 0.25);
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.34), armorMat);
      crest.position.set(0, 0.24, -0.02);
      grp.add(cranium, faceplate, visorLeft, visorRight, crest);
      registerPart(part, grp, new THREE.Vector3(0, 2.38, 0.02), mats);
    } else if (part.id.includes('chest')) {
      const chestMat = makeMat(part);
      const absMat = makeMat({ ...part, color: '#334155', metalness: 0.82, roughness: 0.32 });
      mats.push(chestMat, absMat);

      const upperTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.36, 0.56, 10), chestMat);
      upperTorso.scale.set(1.18, 1, 0.72);
      const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.24), chestMat);
      sternum.position.set(0, 0.1, 0.16);
      const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.31, 0.38, 12), absMat);
      abdomen.scale.set(1.06, 1, 0.7);
      abdomen.position.set(0, -0.34, 0);
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.12), absMat);
      spine.position.set(0, -0.05, -0.22);
      grp.add(upperTorso, sternum, abdomen, spine);
      registerPart(part, grp, new THREE.Vector3(0, 1.62, 0), mats);
    } else if (part.id.includes('reactor')) {
      const coreMat = makeMat(part, part.color, 1.4);
      const housingMat = makeMat({ ...part, color: '#e2e8f0', metalness: 0.95, roughness: 0.15 });
      mats.push(coreMat, housingMat);

      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 16, 36), housingMat);
      const innerGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.04, 24), coreMat);
      innerGlow.rotation.x = Math.PI / 2;
      const triNode = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.055, 3), housingMat);
      triNode.rotation.x = Math.PI / 2;
      grp.add(bezel, innerGlow, triNode);
      registerPart(part, grp, new THREE.Vector3(0, 1.72, 0.31), mats);
    } else if (part.id.includes('shoulders')) {
      const shMat = makeMat(part);
      const jointMat = makeMat({ ...part, color: '#1e293b', metalness: 0.8, roughness: 0.35 });
      mats.push(shMat, jointMat);

      for (const side of [-1, 1]) {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.65), shMat);
        pauldron.position.set(side * 0.56, 0.06, 0);
        pauldron.rotation.z = -side * 0.45;
        const joint = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 14), jointMat);
        joint.position.set(side * 0.48, -0.03, 0);
        grp.add(pauldron, joint);
      }
      registerPart(part, grp, new THREE.Vector3(0, 1.88, 0), mats);
    } else if (part.id.includes('arms')) {
      const armMat = makeMat(part);
      const repulsorMat = makeMat({ ...part, color: '#38bdf8', metalness: 0.5, roughness: 0.15 }, '#38bdf8', 0.9);
      mats.push(armMat, repulsorMat);

      for (const side of [-1, 1]) {
        const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.38, 14), armMat);
        bicep.position.set(side * 0.6, 0.2, 0);
        bicep.rotation.z = side * 0.12;
        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.085, 0.42, 14), armMat);
        forearm.position.set(side * 0.66, -0.18, 0.08);
        forearm.rotation.x = -0.25;
        const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.16), armMat);
        gauntlet.position.set(side * 0.67, -0.42, 0.16);
        const repulsor = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16), repulsorMat);
        repulsor.position.set(side * 0.67, -0.5, 0.18);
        grp.add(bicep, forearm, gauntlet, repulsor);
      }
      registerPart(part, grp, new THREE.Vector3(0, 1.48, 0), mats);
    } else {
      const legMat = makeMat(part);
      const bootMat = makeMat({ ...part, color: '#eab308', metalness: 0.92, roughness: 0.2 });
      mats.push(legMat, bootMat);

      const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.22, 12), bootMat);
      pelvis.position.set(0, 0.5, 0);
      grp.add(pelvis);
      for (const side of [-1, 1]) {
        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.48, 14), legMat);
        thigh.position.set(side * 0.22, 0.2, 0);
        const knee = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.18), bootMat);
        knee.position.set(side * 0.22, -0.05, 0.04);
        const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.1, 0.5, 14), legMat);
        greave.position.set(side * 0.22, -0.34, 0);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.34), bootMat);
        boot.position.set(side * 0.22, -0.62, 0.07);
        grp.add(thigh, knee, greave, boot);
      }
      registerPart(part, grp, new THREE.Vector3(0, 0.68, 0), mats);
    }
  }

  return { root, partGroups };
}

export const HolographicLabWorkbench: React.FC<HolographicLabWorkbenchProps> = ({
  project,
  onUpdateProject,
  onSpeak,
  onSyncOrchestrator,
}) => {
  const holo = project.holoConfig || {
    explodeFactor: 0,
    scaleFactor: 1,
    rotationX: 0.08,
    rotationY: 0.35,
    wireframeOverlay: false,
    autoSpin: true,
    selectedPartId: '',
    parts: [],
  };

  const [dockOpen, setDockOpen] = useState(true);
  const [gestureCamActive, setGestureCamActive] = useState(false);
  const [gestureStatus, setGestureStatus] = useState('Câmera de gestos 3D desligada');
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState('');
  const [webglFallback, setWebglFallback] = useState(false);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const camVideoRef = useRef<HTMLVideoElement | null>(null);
  const camOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const gestureRafRef = useRef<number | null>(null);
  const voiceRecRef = useRef<{ stop: () => void } | null>(null);

  const projectRef = useRef(project);
  projectRef.current = project;
  const onUpdateRef = useRef(onUpdateProject);
  onUpdateRef.current = onUpdateProject;

  // Live animation refs read inside Three.js tick without rebuilding WebGL
  const animTargetsRef = useRef({
    explode: holo.explodeFactor,
    scale: holo.scaleFactor,
    rotY: holo.rotationY,
    rotX: holo.rotationX,
    autoSpin: holo.autoSpin,
    selectedPartId: holo.selectedPartId,
  });
  animTargetsRef.current.explode = holo.explodeFactor;
  animTargetsRef.current.scale = holo.scaleFactor;
  animTargetsRef.current.autoSpin = holo.autoSpin;
  animTargetsRef.current.selectedPartId = holo.selectedPartId;

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    assemblyContainer: THREE.Group;
    partGroups: Map<
      string,
      {
        group: THREE.Group;
        basePos: THREE.Vector3;
        explodeVec: THREE.Vector3;
        materials: THREE.MeshPhysicalMaterial[];
      }
    >;
    holoRing1: THREE.Mesh;
    holoRing2: THREE.Mesh;
  } | null>(null);

  const updateHoloConfig = useCallback(
    (patch: Partial<NonNullable<SokLabProject['holoConfig']>>) => {
      const cur = projectRef.current;
      const curHolo = cur.holoConfig || {
        explodeFactor: 0,
        scaleFactor: 1,
        rotationX: 0.08,
        rotationY: 0.35,
        wireframeOverlay: false,
        autoSpin: true,
        selectedPartId: '',
        parts: [],
      };
      onUpdateRef.current({
        ...cur,
        holoConfig: {
          ...curHolo,
          ...patch,
        },
        updatedAt: Date.now(),
      });
    },
    []
  );

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(mount.clientWidth || 640, mount.clientHeight || 420);
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    const onContextRestored = () => {
      setWebglFallback(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070b14');
    scene.fog = new THREE.FogExp2('#070b14', 0.055);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      45,
      (mount.clientWidth || 640) / (mount.clientHeight || 420),
      0.1,
      80
    );
    camera.position.set(2.4, 2.25, 3.85);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 1.38, 0);
    controls.minDistance = 1.8;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI * 0.54;
    controls.addEventListener('start', () => {
      animTargetsRef.current.autoSpin = false;
    });

    // 3-Point Studio Lighting + Holographic Rim
    const keyLight = new THREE.DirectionalLight('#fff5e4', 2.4);
    keyLight.position.set(4.5, 6.5, 4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -3;
    keyLight.shadow.camera.right = 3;
    keyLight.shadow.camera.top = 3.5;
    keyLight.shadow.camera.bottom = -1.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    scene.add(new THREE.HemisphereLight('#7dd3fc', '#0f172a', 1.15));

    const rimLight = new THREE.DirectionalLight('#38bdf8', 1.85);
    rimLight.position.set(-4, 3.2, -3.5);
    scene.add(rimLight);

    // Holographic Table & Contact Floor
    const tableBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.65, 0.14, 48),
      new THREE.MeshStandardMaterial({
        color: '#0f172a',
        metalness: 0.85,
        roughness: 0.28,
      })
    );
    tableBase.position.y = -0.07;
    tableBase.receiveShadow = true;
    scene.add(tableBase);

    const ringMat1 = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const holoRing1 = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.24, 64), ringMat1);
    holoRing1.rotation.x = -Math.PI / 2;
    holoRing1.position.y = 0.012;
    scene.add(holoRing1);

    const ringMat2 = new THREE.MeshBasicMaterial({
      color: '#0ea5e9',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    const holoRing2 = new THREE.Mesh(new THREE.RingGeometry(1.58, 1.62, 64), ringMat2);
    holoRing2.rotation.x = -Math.PI / 2;
    holoRing2.position.y = 0.008;
    scene.add(holoRing2);

    const grid = new THREE.GridHelper(10, 24, '#1d4ed8', '#111827');
    grid.position.y = -0.145;
    scene.add(grid);

    const assemblyContainer = new THREE.Group();
    scene.add(assemblyContainer);

    sceneRefs.current = {
      scene,
      camera,
      renderer,
      controls,
      assemblyContainer,
      partGroups: new Map(),
      holoRing1,
      holoRing2,
    };

    // Raycast click to select individual 3D parts
    const handlePointerDown = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      const intersects = _raycaster.intersectObjects(assemblyContainer.children, true);
      if (intersects.length > 0) {
        const hitPartId = intersects[0].object.userData?.labPartId as string | undefined;
        if (hitPartId) {
          updateHoloConfig({ selectedPartId: hitPartId });
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);

    const handleResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || 640;
      const h = mount.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(mount);

    // Smooth animation loop with software WebGL pacing
    let disposed = false;
    let frameId = 0;
    const clock = new THREE.Clock();
    let currentExplode = animTargetsRef.current.explode;
    let currentScale = animTargetsRef.current.scale;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const targets = animTargetsRef.current;

      currentExplode = THREE.MathUtils.damp(currentExplode, targets.explode, 6.5, dt);
      currentScale = THREE.MathUtils.damp(currentScale, targets.scale, 6.5, dt);

      assemblyContainer.scale.setScalar(currentScale);
      if (targets.autoSpin) {
        targets.rotY += dt * 0.42;
      }
      assemblyContainer.rotation.y = THREE.MathUtils.damp(
        assemblyContainer.rotation.y,
        targets.rotY,
        7,
        dt
      );
      assemblyContainer.rotation.x = THREE.MathUtils.damp(
        assemblyContainer.rotation.x,
        targets.rotX,
        7,
        dt
      );

      holoRing1.rotation.z += dt * 0.3;
      holoRing2.rotation.z -= dt * 0.18;

      const refs = sceneRefs.current;
      if (refs) {
        refs.partGroups.forEach((entry, partId) => {
          const targetX = entry.basePos.x + entry.explodeVec.x * currentExplode;
          const targetY = entry.basePos.y + entry.explodeVec.y * currentExplode;
          const targetZ = entry.basePos.z + entry.explodeVec.z * currentExplode;
          entry.group.position.set(targetX, targetY, targetZ);

          const isSel = partId === targets.selectedPartId;
          entry.materials.forEach((m) => {
            if (!m.userData.baseEmissive) {
              m.userData.baseEmissive = m.emissiveIntensity;
            }
            m.emissiveIntensity = isSel
              ? Math.max(0.45, Number(m.userData.baseEmissive) + 0.35)
              : Number(m.userData.baseEmissive);
          });
        });
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      assemblyContainer.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
      renderer.dispose();
      sceneRefs.current = null;
    };
  }, [updateHoloConfig]);

  // Rebuild 3D composite group when project archetype, part list, or wireframe changes
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    while (refs.assemblyContainer.children.length > 0) {
      const child = refs.assemblyContainer.children[0];
      refs.assemblyContainer.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
    }

    const built = buildCompositeGroupForProject(
      project.presetArchetype || 'armor',
      holo.parts,
      holo.wireframeOverlay
    );
    refs.assemblyContainer.add(built.root);
    refs.partGroups = built.partGroups;
  }, [project.id, project.presetArchetype, holo.parts, holo.wireframeOverlay]);

  const stopGestureCamera = useCallback(() => {
    if (gestureRafRef.current) {
      cancelAnimationFrame(gestureRafRef.current);
      gestureRafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (camVideoRef.current) camVideoRef.current.srcObject = null;
    setGestureCamActive(false);
    setGestureStatus('Câmera de gestos 3D desligada');
  }, []);

  const startGestureCamera = useCallback(async () => {
    if (gestureCamActive) {
      stopGestureCamera();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setGestureStatus('Câmera indisponível neste dispositivo — use toque, mouse ou voz.');
      return;
    }
    setGestureStatus('Iniciando câmera + reconhecimento de mãos 3D...');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } },
        audio: false,
      });
      streamRef.current = stream;
      setGestureCamActive(true);

      await new Promise<void>((resolve) => window.setTimeout(resolve, 60));
      const videoEl = camVideoRef.current;
      if (!videoEl) {
        stopGestureCamera();
        return;
      }
      videoEl.srcObject = stream;
      await videoEl.play();

      if (!landmarkerRef.current) {
        const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
        landmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
        });
      }

      setGestureStatus('Mão ativa: mova p/ girar · pinça p/ escala · abrir/fechar p/ explodir peças');

      let lastT = -1;
      let prevPalm: { x: number; y: number } | null = null;

      const loop = () => {
        if (!streamRef.current || !videoEl || !landmarkerRef.current) return;
        const now = performance.now();
        if (videoEl.readyState >= 2 && videoEl.currentTime !== lastT) {
          lastT = videoEl.currentTime;
          const res = landmarkerRef.current.detectForVideo(videoEl, now);
          const lm = res.landmarks?.[0];

          const overlay = camOverlayCanvasRef.current;
          const ctx = overlay?.getContext('2d');
          if (ctx && overlay) {
            ctx.clearRect(0, 0, overlay.width, overlay.height);
            if (lm && lm.length >= 21) {
              ctx.fillStyle = '#38bdf8';
              for (const pt of lm) {
                const mx = (1 - pt.x) * overlay.width;
                const my = pt.y * overlay.height;
                ctx.beginPath();
                ctx.arc(mx, my, 2.5, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }

          if (lm && lm.length >= 21) {
            const wrist = lm[0];
            const indexOpen = dist2d(lm[8], wrist) > dist2d(lm[6], wrist) * 1.12;
            const middleOpen = dist2d(lm[12], wrist) > dist2d(lm[10], wrist) * 1.12;
            const ringOpen = dist2d(lm[16], wrist) > dist2d(lm[14], wrist) * 1.12;
            const pinkyOpen = dist2d(lm[20], wrist) > dist2d(lm[18], wrist) * 1.12;
            const openCount = [indexOpen, middleOpen, ringOpen, pinkyOpen].filter(Boolean).length;
            const palmWidth = Math.max(0.03, dist2d(lm[5], lm[17]));
            const pinchDist = dist2d(lm[4], lm[8]);

            const palmX = 1 - lm[9].x;
            const palmY = lm[9].y;

            // Open palm movement rotates the 3D hologram
            if (openCount >= 2 && prevPalm) {
              const dx = palmX - prevPalm.x;
              const dy = palmY - prevPalm.y;
              if (Math.abs(dx) > 0.004 || Math.abs(dy) > 0.004) {
                animTargetsRef.current.autoSpin = false;
                animTargetsRef.current.rotY += dx * 4.5;
                animTargetsRef.current.rotX = THREE.MathUtils.clamp(
                  animTargetsRef.current.rotX + dy * 2.2,
                  -0.45,
                  0.65
                );
              }
            }
            prevPalm = { x: palmX, y: palmY };

            // 4 fingers wide open -> Explode pieces; Closed fist -> Assemble pieces
            if (openCount === 4 && pinchDist > palmWidth * 0.65) {
              animTargetsRef.current.explode = Math.min(0.9, animTargetsRef.current.explode + 0.025);
              setGestureStatus('Mão aberta: separando módulos do holograma');
            } else if (openCount === 0) {
              animTargetsRef.current.explode = Math.max(0, animTargetsRef.current.explode - 0.03);
              setGestureStatus('Punho fechado: montando módulos no núcleo');
            } else if (pinchDist < palmWidth * 0.42) {
              const nextScale = THREE.MathUtils.clamp(
                0.75 + (1 - palmY) * 0.9,
                0.6,
                1.75
              );
              animTargetsRef.current.scale = nextScale;
              setGestureStatus(`Pinça ativa: escala ${(nextScale * 100).toFixed(0)}%`);
            } else if (indexOpen && !middleOpen && !ringOpen && sceneRefs.current) {
              // Index finger pointing picks a 3D subsystem on screen
              _ndc.x = palmX * 2 - 1;
              _ndc.y = -(palmY * 2 - 1);
              _raycaster.setFromCamera(_ndc, sceneRefs.current.camera);
              const hits = _raycaster.intersectObjects(
                sceneRefs.current.assemblyContainer.children,
                true
              );
              const hitId = hits[0]?.object?.userData?.labPartId as string | undefined;
              if (hitId && hitId !== animTargetsRef.current.selectedPartId) {
                updateHoloConfig({ selectedPartId: hitId });
                setGestureStatus('Indicador: módulo selecionado no holograma');
              }
            }
          } else {
            prevPalm = null;
          }
        }
        gestureRafRef.current = requestAnimationFrame(loop);
      };
      gestureRafRef.current = requestAnimationFrame(loop);
    } catch {
      stopGestureCamera();
      setGestureStatus('Permissão de câmera negada — controle disponível por mouse/toque e voz.');
    }
  }, [gestureCamActive, stopGestureCamera, updateHoloConfig]);

  useEffect(() => {
    return () => {
      stopGestureCamera();
      voiceRecRef.current?.stop();
    };
  }, [stopGestureCamera]);

  const applyVoiceInstruction = useCallback(
    (spoken: string) => {
      const cur = projectRef.current;
      const curHolo = cur.holoConfig;
      if (!curHolo) return;
      const parsed = parseHolographicVoiceCommand(spoken, curHolo.parts, {
        explodeFactor: curHolo.explodeFactor,
        scaleFactor: curHolo.scaleFactor,
        autoSpin: curHolo.autoSpin,
        wireframeOverlay: curHolo.wireframeOverlay,
        selectedPartId: curHolo.selectedPartId,
      });
      if (!parsed.handled) {
        setVoiceFeedback(`Ouvi "${spoken}" — tente "explodir", "montar", "peitoral dourado" ou "wireframe".`);
        return;
      }

      const targetPartId = parsed.selectPartId || curHolo.selectedPartId || curHolo.parts[0]?.id;
      const nextParts = curHolo.parts.map((p) => {
        if (p.id !== targetPartId) return p;
        return {
          ...p,
          color: parsed.partColor ?? p.color,
          visible: parsed.partVisible ?? p.visible,
        };
      });

      if (typeof parsed.nextRotYDelta === 'number') {
        animTargetsRef.current.rotY += parsed.nextRotYDelta;
        animTargetsRef.current.autoSpin = false;
      }

      updateHoloConfig({
        explodeFactor: parsed.nextExplode ?? curHolo.explodeFactor,
        scaleFactor: parsed.nextScale ?? curHolo.scaleFactor,
        autoSpin: parsed.nextAutoSpin ?? curHolo.autoSpin,
        wireframeOverlay: parsed.nextWireframe ?? curHolo.wireframeOverlay,
        selectedPartId: targetPartId,
        parts: nextParts,
      });

      setVoiceFeedback(parsed.feedbackText);
      onSpeak(parsed.feedbackText);
    },
    [onSpeak, updateHoloConfig]
  );

  const toggleHoloVoiceControl = useCallback(() => {
    if (voiceActive) {
      voiceRecRef.current?.stop();
      voiceRecRef.current = null;
      setVoiceActive(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        start: () => void;
        stop: () => void;
        onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
        onend: (() => void) | null;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        start: () => void;
        stop: () => void;
        onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
        onend: (() => void) | null;
      };
    };
    const SpeechCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setVoiceFeedback('Microfone contínuo requer navegador compatível com SpeechRecognition.');
      return;
    }
    const rec = new SpeechCtor();
    rec.lang = 'pt-BR';
    rec.interimResults = false;
    rec.continuous = true;
    rec.onresult = (ev) => {
      const idx = ev.results.length - 1;
      if (idx < 0) return;
      const text = ev.results[idx][0].transcript.trim();
      if (text) applyVoiceInstruction(text);
    };
    rec.onend = () => {
      setVoiceActive(false);
    };
    voiceRecRef.current = rec;
    setVoiceActive(true);
    setVoiceFeedback('Voz 3D ativa: diga "explodir armadura", "peitoral dourado", "girar" ou "montar".');
    rec.start();
  }, [applyVoiceInstruction, voiceActive]);

  const selectedPart = useMemo(
    () => holo.parts.find((p) => p.id === holo.selectedPartId) || holo.parts[0],
    [holo.parts, holo.selectedPartId]
  );

  return (
    <div className="relative rounded-2xl border border-cyan-500/30 bg-[#070b14] text-slate-100 overflow-hidden">
      {/* Unobstructed 3D Holographic Viewport */}
      <div className="relative w-full h-[460px] sm:h-[520px]">
        {webglFallback ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#0a1224] to-[#070b14]">
            <p className="text-sm font-semibold text-cyan-300">{project.title}</p>
            <p className="text-xs text-slate-400 mt-1 max-w-md">
              Renderização WebGL indisponível neste ambiente. Os módulos e configurações permanecem ativos e sincronizados no Orquestrador.
            </p>
          </div>
        ) : (
          <div ref={canvasMountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
        )}

        {/* Top-Left Compact Spec Title */}
        <div className="absolute top-3 left-3 z-10 pointer-events-none max-w-[65%]">
          <div className="px-3 py-2 rounded-xl bg-slate-950/80 border border-cyan-500/30">
            <div className="text-[11px] font-medium text-cyan-300">
              Mesa Holográfica 3D · {project.holoConfig?.parts.length || 0} módulos
            </div>
            <h4 className="text-xs sm:text-sm font-bold text-white truncate">
              {project.title}
            </h4>
          </div>
        </div>

        {/* Top-Right Camera Hand-Gesture Feed (only visible when camera is active) */}
        <div className="absolute top-3 right-3 z-10 flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void startGestureCamera()}
              className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                gestureCamActive
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-950/85 border border-cyan-500/40 text-cyan-200 hover:bg-slate-900'
              }`}
            >
              {gestureCamActive ? <Camera className="w-3.5 h-3.5" /> : <CameraOff className="w-3.5 h-3.5" />}
              <span>{gestureCamActive ? 'Gestos 3D Ativos' : 'Gestos por Câmera'}</span>
            </button>
            <button
              type="button"
              onClick={toggleHoloVoiceControl}
              className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                voiceActive
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-950/85 border border-emerald-500/40 text-emerald-200 hover:bg-slate-900'
              }`}
            >
              {voiceActive ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              <span>{voiceActive ? 'Voz 3D Ouvindo' : 'Manipular por Voz'}</span>
            </button>
          </div>

          {gestureCamActive && (
            <div className="relative w-36 h-24 rounded-xl overflow-hidden border border-cyan-400/50 bg-black">
              <video
                ref={camVideoRef}
                playsInline
                muted
                className="w-full h-full object-cover -scale-x-100 opacity-80"
              />
              <canvas
                ref={camOverlayCanvasRef}
                width={144}
                height={96}
                className="absolute inset-0 w-full h-full pointer-events-none"
              />
              <div className="absolute bottom-1 left-1.5 right-1.5 text-[10px] text-cyan-200 truncate flex items-center gap-1">
                <Hand className="w-3 h-3 shrink-0" />
                <span className="truncate">{gestureStatus}</span>
              </div>
            </div>
          )}

          {(voiceFeedback || (!gestureCamActive && gestureStatus !== 'Câmera de gestos 3D desligada')) && (
            <div className="max-w-xs px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-slate-700 text-[11px] text-slate-200">
              {voiceFeedback || gestureStatus}
            </div>
          )}
        </div>

        {/* Collapsible Bottom Control Dock (Zero Center Occlusion) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(94%,880px)] flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="mb-1.5 px-3 py-1 rounded-lg bg-slate-950/90 border border-cyan-500/35 text-[11px] font-semibold text-cyan-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{dockOpen ? 'Recolher Controles 3D' : 'Mostrar Controles 3D'}</span>
          </button>

          {dockOpen && (
            <div className="w-full p-3 rounded-2xl bg-[#0B1120]/95 border border-cyan-500/30 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center text-xs">
                <label className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-300 whitespace-nowrap">Explodir:</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={holo.explodeFactor}
                    onChange={(e) => updateHoloConfig({ explodeFactor: Number(e.target.value) })}
                    className="flex-1 accent-cyan-500 cursor-pointer"
                  />
                  <span className="font-mono tabular-nums text-[11px] w-9 text-right">
                    {Math.round(holo.explodeFactor * 100)}%
                  </span>
                </label>

                <label className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-300 whitespace-nowrap">Escala:</span>
                  <input
                    type="range"
                    min={0.55}
                    max={1.75}
                    step={0.05}
                    value={holo.scaleFactor}
                    onChange={(e) => updateHoloConfig({ scaleFactor: Number(e.target.value) })}
                    className="flex-1 accent-cyan-500 cursor-pointer"
                  />
                  <span className="font-mono tabular-nums text-[11px] w-9 text-right">
                    {Math.round(holo.scaleFactor * 100)}%
                  </span>
                </label>

                <div className="flex items-center justify-end gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => updateHoloConfig({ autoSpin: !holo.autoSpin })}
                    className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                      holo.autoSpin
                        ? 'bg-cyan-600 text-white'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    <RotateCw className="w-3 h-3" />
                    <span>Girar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateHoloConfig({ wireframeOverlay: !holo.wireframeOverlay })}
                    className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                      holo.wireframeOverlay
                        ? 'bg-cyan-600 text-white'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    <Grid className="w-3 h-3" />
                    <span>Malha</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      animTargetsRef.current.rotX = 0.08;
                      animTargetsRef.current.rotY = 0.35;
                      updateHoloConfig({ explodeFactor: 0, scaleFactor: 1, wireframeOverlay: false });
                    }}
                    className="min-h-[30px] px-2.5 rounded-lg bg-slate-800 text-slate-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    title="Resetar vista holográfica"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSyncOrchestrator(project)}
                    className="min-h-[30px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Save className="w-3 h-3" />
                    <span>Orquestrar</span>
                  </button>
                </div>
              </div>

              {/* Part Selector + Color Finish Swatches */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                <div className="flex flex-wrap items-center gap-1">
                  {holo.parts.map((part) => {
                    const active = part.id === selectedPart?.id;
                    return (
                      <button
                        key={part.id}
                        type="button"
                        onClick={() => updateHoloConfig({ selectedPartId: part.id })}
                        className={`min-h-[28px] px-2 rounded-md text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-cyan-600 text-white'
                            : 'bg-slate-900 border border-slate-700 text-slate-300 hover:border-cyan-500/50'
                        }`}
                      >
                        {part.label}
                      </button>
                    );
                  })}
                </div>

                {selectedPart && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {COLOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        title={sw.label}
                        onClick={() => {
                          const nextParts = holo.parts.map((p) =>
                            p.id === selectedPart.id ? { ...p, color: sw.hex } : p
                          );
                          updateHoloConfig({ parts: nextParts });
                        }}
                        className={`w-5 h-5 rounded-full border cursor-pointer ${
                          selectedPart.color.toLowerCase() === sw.hex
                            ? 'border-white ring-2 ring-cyan-400'
                            : 'border-slate-600'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                        aria-label={`Cor ${sw.label}`}
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        const nextParts = holo.parts.map((p) =>
                          p.id === selectedPart.id ? { ...p, visible: !p.visible } : p
                        );
                        updateHoloConfig({ parts: nextParts });
                      }}
                      className="min-h-[28px] px-2 rounded-md bg-slate-800 text-slate-200 text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {selectedPart.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      <span>{selectedPart.visible ? 'Visível' : 'Oculto'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
