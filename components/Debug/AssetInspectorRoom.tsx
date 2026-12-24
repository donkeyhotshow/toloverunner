import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { ToonSperm } from '../player/ToonSperm';

type Category = 'hero' | 'enemy' | 'obstacle' | 'pickup';
type AssetId = 'hero' | 'virus' | 'phage' | 'worm' | 'spore' | 'side-barrier' | 'coin' | 'dna' | 'magnet' | 'nitro';
interface AssetDefinition {
  id: AssetId; category: Category; name: string; subtitle: string;
  dimensions: readonly [number, number, number]; pivotHeight: number; animation: string;
}

export const ASSET_CATALOG: readonly AssetDefinition[] = [
  { id: 'hero', category: 'hero', name: 'Герой', subtitle: 'ToonSperm · хвіст · nitro', dimensions: [2.8, 2.2, 1.4], pivotHeight: 1.1, animation: 'Хвиля хвоста та плавання' },
  { id: 'virus', category: 'enemy', name: 'Червоний вірус', subtitle: 'Стрибкова загроза', dimensions: [1.8, 1.8, 1.8], pivotHeight: 0.9, animation: 'Дихання та пульсація' },
  { id: 'phage', category: 'obstacle', name: 'Бактеріофаг-арка', subtitle: 'Дві опори · прохід', dimensions: [2.8, 2.7, 1.1], pivotHeight: 1.35, animation: 'Рух опор' },
  { id: 'worm', category: 'enemy', name: 'Черв’як', subtitle: 'Рухома біологічна перешкода', dimensions: [2.8, 1.2, 1.2], pivotHeight: 0.6, animation: 'Хвиля корпусу' },
  { id: 'spore', category: 'enemy', name: 'Спора', subtitle: 'Компактний патоген', dimensions: [1.6, 1.6, 1.6], pivotHeight: 0.8, animation: 'М’яка пульсація' },
  { id: 'side-barrier', category: 'obstacle', name: 'Боковий бар’єр', subtitle: 'Габаритна перешкода', dimensions: [3.2, 1.8, 0.6], pivotHeight: 0.9, animation: 'Статичний огляд' },
  { id: 'coin', category: 'pickup', name: 'Монета', subtitle: 'Збірний бонус', dimensions: [1.2, 1.2, 0.28], pivotHeight: 0.6, animation: 'Обертання' },
  { id: 'dna', category: 'pickup', name: 'DNA HELIX', subtitle: 'Генетичний бонус', dimensions: [1.5, 2.0, 0.5], pivotHeight: 1, animation: 'Подвійна спіраль' },
  { id: 'magnet', category: 'pickup', name: 'Магніт', subtitle: 'Бонус притягання', dimensions: [1.5, 1.7, 0.5], pivotHeight: 0.85, animation: 'Пульсація поля' },
  { id: 'nitro', category: 'pickup', name: 'Сфера нітро', subtitle: 'Прискорення', dimensions: [1.4, 1.4, 1.4], pivotHeight: 0.7, animation: 'Енергетичний пульс' },
] as const;

const CATEGORY_LABELS: Record<Category, string> = { hero: 'Герой', enemy: 'Вороги', obstacle: 'Перешкоди', pickup: 'Бонуси' };
const CATEGORIES: Category[] = ['hero', 'enemy', 'obstacle', 'pickup'];
export const clampInspectorPhase = (value: number): number => Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;

interface ModelProps {
  asset: AssetDefinition; paused: boolean; speed: number; phase: number;
  pivot: 'center' | 'floor'; wireframe: boolean; bounds: boolean;
}
const AssetModel: React.FC<ModelProps> = ({ asset, paused, speed, phase, pivot, wireframe, bounds }) => {
  const root = useRef<THREE.Group>(null);
  const pulse = useRef<THREE.Group>(null);
  const moving = useRef<THREE.Group>(null);
  const coin = useRef<THREE.Group>(null);
  const dna = useRef<THREE.Group>(null);
  const time = useRef((phase / 100) * Math.PI * 2);
  const reducedMotion = useRef(false);

  useEffect(() => { time.current = (clampInspectorPhase(phase) / 100) * Math.PI * 2; }, [phase]);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion.current = query.matches;
    const update = (event: MediaQueryListEvent) => { reducedMotion.current = event.matches; };
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  const helixCurves = useMemo(() => {
    const make = (offset: number) => {
      const points: THREE.Vector3[] = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 40, angle = t * Math.PI * 4 + offset;
        points.push(new THREE.Vector3(Math.cos(angle) * 0.34, (t - 0.5) * 1.65, Math.sin(angle) * 0.22));
      }
      return new THREE.CatmullRomCurve3(points);
    };
    return [make(0), make(Math.PI)] as const;
  }, []);

  useFrame((_, delta) => {
    if (!paused && !reducedMotion.current) time.current += Math.min(delta, 0.05) * speed;
    const t = time.current;
    if (root.current) root.current.rotation.y = asset.id === 'coin' ? 0 : Math.sin(t * 0.32) * 0.08;
    if (pulse.current) {
      const amount = asset.id === 'virus' ? 0.055 : asset.id === 'spore' || asset.id === 'nitro' || asset.id === 'magnet' ? 0.035 : 0;
      pulse.current.scale.setScalar(1 + Math.sin(t * 2.2) * amount);
    }
    if (moving.current) moving.current.rotation.z = asset.id === 'phage' ? Math.sin(t * 2.4) * 0.12 : asset.id === 'worm' ? Math.sin(t * 1.8) * 0.16 : 0;
    if (coin.current) coin.current.rotation.y = t * 1.5;
    if (dna.current) dna.current.rotation.y = t * 0.7;
  });

  const pivotOffset = asset.id === 'hero' ? (pivot === 'floor' ? 0 : -0.55) : (pivot === 'floor' ? asset.pivotHeight : 0);

  return (
    <group ref={root} position={[0, pivotOffset, 0]}>
      <group ref={pulse}>
        {asset.id === 'hero' && <group rotation={[0, Math.PI * 0.72, 0]}>
          <ToonSperm scale={1.18} speed={1} />
          <mesh castShadow rotation={[Math.PI / 2, 0, 0]} position={[0, 0.55, -0.04]}>
            <torusGeometry args={[0.88, 0.025, 8, 48]} /><meshBasicMaterial color="#ffb52e" transparent opacity={0.56} depthWrite={false} />
          </mesh>
          <mesh castShadow rotation={[Math.PI / 2, 0, 0]} position={[0, 0.55, -0.04]} scale={1.13}>
            <torusGeometry args={[0.88, 0.014, 6, 48]} /><meshBasicMaterial color="#75dfff" transparent opacity={0.38} depthWrite={false} />
          </mesh>
        </group>}

        {asset.id === 'virus' && <group>
          <mesh castShadow><icosahedronGeometry args={[0.62, 2]} /><meshStandardMaterial color="#e83e50" roughness={0.38} emissive="#5c101d" emissiveIntensity={0.12} wireframe={wireframe} /></mesh>
          {Array.from({ length: 12 }, (_, i) => {
            const y = 1 - (2 * (i + 0.5)) / 12, radius = Math.sqrt(1 - y * y), angle = i * 2.399963;
            const direction = new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
            const orientation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
            return <mesh castShadow key={i} position={direction.clone().multiplyScalar(0.61)} quaternion={orientation}>
              <coneGeometry args={[0.12, 0.38, 7]} /><meshStandardMaterial color="#ff6670" roughness={0.46} wireframe={wireframe} />
            </mesh>;
          })}
        </group>}

        {asset.id === 'phage' && <group ref={moving}>
          <mesh castShadow position={[0, 0.88, 0]}><dodecahedronGeometry args={[0.46, 1]} /><meshStandardMaterial color="#52a9e8" roughness={0.34} metalness={0.14} emissive="#10395c" emissiveIntensity={0.12} wireframe={wireframe} /></mesh>
          <mesh castShadow position={[0, 1.02, 0]}><boxGeometry args={[1.65, 0.18, 0.3]} /><meshStandardMaterial color="#64b6e9" roughness={0.38} wireframe={wireframe} /></mesh>
          <mesh castShadow position={[0, 0.35, 0]}><cylinderGeometry args={[0.075, 0.075, 0.72, 12]} /><meshStandardMaterial color="#8bd4ed" wireframe={wireframe} /></mesh>
          {[-0.72, 0.72].map(x => <group key={x} position={[x, -0.32, 0]}>
            <mesh castShadow><cylinderGeometry args={[0.11, 0.15, 1.3, 12]} /><meshStandardMaterial color="#4d91c8" wireframe={wireframe} /></mesh>
            <mesh castShadow position={[x < 0 ? -0.18 : 0.18, -0.62, 0]} rotation={[0, 0, x < 0 ? 0.28 : -0.28]}>
              <cylinderGeometry args={[0.035, 0.045, 0.48, 8]} /><meshStandardMaterial color="#8bd4ed" wireframe={wireframe} />
            </mesh>
          </group>)}
        </group>}

        {asset.id === 'worm' && <group ref={moving}>
          {Array.from({ length: 7 }, (_, i) => <mesh castShadow key={i} position={[(i - 3) * 0.32, Math.sin(i * 0.62) * 0.08, 0]} scale={[0.28, 0.35 - i * 0.018, 0.32]}>
            <sphereGeometry args={[1, 18, 14]} /><meshStandardMaterial color={i < 3 ? '#ed6b57' : '#c94b55'} roughness={0.48} wireframe={wireframe} />
          </mesh>)}
          <mesh castShadow position={[-0.9, 0.08, 0.25]}><sphereGeometry args={[0.065, 12, 10]} /><meshBasicMaterial color="#fff3df" /></mesh>
          <mesh castShadow position={[-0.9, 0.08, 0.31]}><sphereGeometry args={[0.028, 8, 8]} /><meshBasicMaterial color="#25172a" /></mesh>
        </group>}

        {asset.id === 'spore' && <group>
          <mesh castShadow><icosahedronGeometry args={[0.58, 1]} /><meshStandardMaterial color="#b77bda" roughness={0.4} emissive="#4b1d6d" emissiveIntensity={0.14} wireframe={wireframe} /></mesh>
          {Array.from({ length: 8 }, (_, i) => {
            const angle = i * Math.PI / 4;
            return <mesh castShadow key={i} position={[Math.cos(angle) * 0.62, Math.sin(angle) * 0.62, 0]}>
              <sphereGeometry args={[0.13, 12, 10]} /><meshStandardMaterial color="#e4a5ef" wireframe={wireframe} />
            </mesh>;
          })}
        </group>}

        {asset.id === 'side-barrier' && <group>
          <mesh castShadow><boxGeometry args={[2.65, 1.1, 0.34]} /><meshStandardMaterial color="#c75c6c" roughness={0.55} wireframe={wireframe} /></mesh>
          <mesh castShadow position={[0, 0.68, 0]}><boxGeometry args={[3.05, 0.16, 0.5]} /><meshStandardMaterial color="#f08a83" wireframe={wireframe} /></mesh>
          {[-1.25, 1.25].map(x => <mesh castShadow key={x} position={[x, -0.65, 0]}><boxGeometry args={[0.16, 0.35, 0.48]} /><meshStandardMaterial color="#8e354d" wireframe={wireframe} /></mesh>)}
        </group>}

        {asset.id === 'coin' && <group ref={coin} rotation={[Math.PI / 2, 0, 0]}>
          <mesh castShadow><cylinderGeometry args={[0.48, 0.48, 0.14, 48]} /><meshStandardMaterial color="#f5bd45" metalness={0.72} roughness={0.24} emissive="#69420c" emissiveIntensity={0.12} wireframe={wireframe} /></mesh>
          <mesh castShadow position={[0, 0.076, 0]}><torusGeometry args={[0.34, 0.035, 8, 40]} /><meshStandardMaterial color="#ffe7a0" metalness={0.58} roughness={0.28} wireframe={wireframe} /></mesh>
        </group>}

        {asset.id === 'dna' && <group ref={dna}>
          <mesh castShadow><tubeGeometry args={[helixCurves[0], 80, 0.045, 8, false]} /><meshStandardMaterial color="#64d8c7" roughness={0.3} emissive="#15584f" emissiveIntensity={0.12} wireframe={wireframe} /></mesh>
          <mesh castShadow><tubeGeometry args={[helixCurves[1], 80, 0.045, 8, false]} /><meshStandardMaterial color="#d17ae8" roughness={0.3} emissive="#55215f" emissiveIntensity={0.12} wireframe={wireframe} /></mesh>
        </group>}

        {asset.id === 'magnet' && <group rotation={[0, 0, Math.PI / 2]}>
          <mesh castShadow><torusGeometry args={[0.48, 0.17, 16, 48, Math.PI]} /><meshStandardMaterial color="#b65cdd" metalness={0.36} roughness={0.32} wireframe={wireframe} /></mesh>
          {[-0.48, 0.48].map((x, i) => <mesh castShadow key={i} position={[x, 0, 0]}><boxGeometry args={[0.34, 0.24, 0.38]} /><meshStandardMaterial color="#e7e7f0" metalness={0.28} roughness={0.36} wireframe={wireframe} /></mesh>)}
        </group>}

        {asset.id === 'nitro' && <group>
          <mesh castShadow><sphereGeometry args={[0.56, 32, 24]} /><meshStandardMaterial color="#f5a832" roughness={0.22} metalness={0.22} emissive="#a34b0b" emissiveIntensity={0.34} wireframe={wireframe} /></mesh>
          <mesh castShadow rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.78, 0.035, 8, 48]} /><meshBasicMaterial color="#ffcf67" transparent opacity={0.8} depthWrite={false} /></mesh>
          <mesh castShadow rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.72, 0.022, 8, 48]} /><meshBasicMaterial color="#ff8a3d" transparent opacity={0.62} depthWrite={false} /></mesh>
        </group>}
      </group>
      {bounds && <mesh castShadow><boxGeometry args={[asset.dimensions[0], asset.dimensions[1], asset.dimensions[2]]} /><meshBasicMaterial color="#9ddcff" wireframe transparent opacity={0.72} depthWrite={false} /></mesh>}
    </group>
  );
};

interface CanvasProps extends ModelProps { cameraKey: number; reducedMotion: boolean; view: 'front' | 'side' | 'top'; }
const InspectorCanvas: React.FC<CanvasProps> = (props) => {
  const controls = useRef<OrbitControlsImpl>(null);
  const cameraPosition: [number, number, number] = props.view === 'side' ? [7, 2.6, 0] : props.view === 'top' ? [0, 8, 0.001] : [0, 2.6, 7];
  return <Canvas shadows dpr={[1, 2]}
    gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
    onDoubleClick={() => controls.current?.reset()}
    onCreated={({ scene, gl }) => { scene.background = new THREE.Color('#29182c'); gl.outputColorSpace = THREE.SRGBColorSpace; }}>
    <PerspectiveCamera key={props.cameraKey} makeDefault position={cameraPosition} up={props.view === 'top' ? [0, 0, -1] : [0, 1, 0]} fov={42} />
    <ambientLight intensity={0.58} />
    <hemisphereLight args={['#f6e9ff', '#130d1a', 0.72]} />
    <directionalLight position={[-4, 8, 5]} intensity={2.15} color="#fff1dd" castShadow />
    <directionalLight position={[5, 3, -4]} intensity={0.58} color="#8d8bff" />
    <pointLight position={[0, 2.5, 2]} intensity={0.34} color="#ffcf9e" />
    <mesh castShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} receiveShadow>
      <circleGeometry args={[5, 64]} /><meshStandardMaterial color="#211727" roughness={0.86} />
    </mesh>
    <mesh castShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.13, 0]}>
      <ringGeometry args={[1.72, 1.78, 64]} /><meshBasicMaterial color="#684b70" transparent opacity={0.48} side={THREE.DoubleSide} />
    </mesh>
    <mesh castShadow position={[0, -0.23, 0]}><cylinderGeometry args={[1.78, 1.9, 0.22, 64]} /><meshStandardMaterial color="#39253e" roughness={0.56} metalness={0.2} /></mesh>
    <Suspense fallback={null}><AssetModel {...props} /></Suspense>
    <OrbitControls key={props.cameraKey} ref={controls} makeDefault enableDamping dampingFactor={0.08}
      enablePan={false} minDistance={2.2} maxDistance={11} minPolarAngle={0.001} maxPolarAngle={Math.PI * 0.88}
      rotateSpeed={0.72} zoomSpeed={0.82} target={[0, props.pivot === 'floor' ? props.asset.pivotHeight : 0, 0]}
      autoRotate={false} />
  </Canvas>;
};

export const AssetInspectorRoom: React.FC = () => {
  const [category, setCategory] = useState<Category>('hero');
  const [selectedId, setSelectedId] = useState<AssetId>('hero');
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<0.5 | 1>(1);
  const [phase, setPhase] = useState(0);
  const [pivot, setPivot] = useState<'center' | 'floor'>('floor');
  const [wireframe, setWireframe] = useState(false);
  const [showBounds, setShowBounds] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [cameraKey, setCameraKey] = useState(0);
  const [viewPreset, setViewPreset] = useState<'front' | 'side' | 'top'>('front');
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(query.matches);
    const update = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  const selected = ASSET_CATALOG.find(item => item.id === selectedId) ?? ASSET_CATALOG[0]!;
  const visibleAssets = ASSET_CATALOG.filter(item => item.category === category);
  const selectCategory = (next: Category) => {
    setCategory(next);
    const first = ASSET_CATALOG.find(item => item.category === next);
    if (first) setSelectedId(first.id);
    setPhase(0);
  };

  return <main className="fixed inset-0 z-[100] overflow-hidden bg-[#29182c] text-[#f5edf6] select-none">
    <div className="absolute inset-0">
      <InspectorCanvas asset={selected} paused={paused || reducedMotion} speed={speed} phase={phase} pivot={pivot}
        wireframe={wireframe} bounds={showBounds} cameraKey={cameraKey} reducedMotion={reducedMotion} view={viewPreset} />
    </div>
    <header className="absolute left-0 right-0 top-0 z-20 flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
      <div className="rounded-2xl border border-white/10 bg-[#1c1421]/75 px-4 py-2.5 shadow-xl backdrop-blur-xl">
        <div className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#c89fd0]">ToLOVERunner · Lab</div>
        <h1 className="text-sm font-semibold tracking-wide sm:text-base">3D Asset Inspector</h1>
      </div>
      <div className="flex items-center gap-2">
        <span className="hidden rounded-full border border-white/10 bg-[#1c1421]/70 px-3 py-2 text-[10px] uppercase tracking-widest text-[#c9b7ce] sm:inline-flex">{reducedMotion ? 'Reduced motion' : 'Live preview'}</span>
        <button type="button" onClick={() => window.location.assign('/')} className="rounded-xl border border-white/10 bg-[#1c1421]/80 px-3 py-2.5 text-xs font-semibold text-white backdrop-blur-xl hover:bg-white/10">Вийти</button>
      </div>
    </header>

    <aside className={'absolute bottom-[14rem] left-3 top-[76px] z-20 flex w-[min(21rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1c1421]/88 shadow-2xl backdrop-blur-2xl transition-transform duration-200 sm:bottom-5 sm:left-5 sm:top-[88px] ' + (panelOpen ? 'translate-x-0' : '-translate-x-[calc(100%+2rem)]')}>
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div><div className="text-[10px] uppercase tracking-[0.2em] text-[#b69bbd]">Каталог</div><div className="mt-0.5 text-sm font-semibold">Об’єкти сцени</div></div>
        <button type="button" aria-label="Згорнути каталог" onClick={() => setPanelOpen(false)} className="rounded-lg px-2 py-1 text-lg text-[#c8b5cd] hover:bg-white/10">‹</button>
      </div>
      <div className="grid grid-cols-4 gap-1.5 border-b border-white/10 p-3">
        {CATEGORIES.map(item => <button key={item} type="button" onClick={() => selectCategory(item)} aria-pressed={category === item}
          className={'rounded-lg px-1 py-2 text-[10px] font-semibold transition-colors ' + (category === item ? 'bg-[#9b6fa4] text-white' : 'bg-white/[0.045] text-[#c6b8ca] hover:bg-white/10')}>
          {CATEGORY_LABELS[item]}
        </button>)}
      </div>
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
        {visibleAssets.map(item => <button key={item.id} type="button" onClick={() => { setSelectedId(item.id); setPhase(0); }} aria-pressed={selectedId === item.id}
          className={'flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-3 text-left transition-colors ' + (selectedId === item.id ? 'border-[#bb8cc5]/50 bg-[#8b5d96]/25' : 'border-transparent hover:bg-white/[0.06]')}>
          <span className="min-w-0"><span className="block truncate text-xs font-semibold text-[#f5edf6]">{item.name}</span><span className="mt-1 block truncate text-[10px] text-[#b6a7bb]">{item.subtitle}</span></span>
          <span className={'h-2 w-2 shrink-0 rounded-full ' + (selectedId === item.id ? 'bg-[#e1b3eb] shadow-[0_0_10px_#e1b3eb]' : 'bg-[#68586c]')} />
        </button>)}
      </div>
      <div className="border-t border-white/10 p-3">
        <div className="text-[10px] uppercase tracking-[0.18em] text-[#b69bbd]">Габарити · умовні одиниці</div>
        <div className="mt-1 font-mono text-xs text-[#eee2f0]">{selected.dimensions.join(' × ')}</div>
        <div className="mt-2 text-[10px] leading-relaxed text-[#b6a7bb]">Анімація: {selected.animation}</div>
      </div>
    </aside>

    {!panelOpen && <button type="button" onClick={() => setPanelOpen(true)} className="absolute left-3 top-24 z-20 rounded-xl border border-white/10 bg-[#1c1421]/85 px-3 py-3 text-xs shadow-xl backdrop-blur-xl sm:left-5">Каталог ›</button>}

    <section className="absolute bottom-4 right-3 z-20 flex w-[min(20rem,calc(100vw-1.5rem))] flex-col gap-3 rounded-2xl border border-white/10 bg-[#1c1421]/85 p-3 shadow-2xl backdrop-blur-2xl sm:bottom-5 sm:right-5 sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0"><div className="truncate text-xs font-semibold">{selected.name}</div><div className="mt-0.5 text-[10px] text-[#b6a7bb]">Drag · wheel · pinch · double-click reset</div></div>
        <button type="button" onClick={() => { setViewPreset('front'); setCameraKey(value => value + 1); }} className="shrink-0 rounded-lg border border-white/10 px-3 py-2 text-[10px] font-semibold hover:bg-white/10">Reset</button>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-widest text-[#b69bbd]">Анімація</span>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setPaused(value => !value)} aria-pressed={paused} className="rounded-lg bg-[#8b5d96]/40 px-3 py-2 text-[10px] font-semibold hover:bg-[#8b5d96]/65">{paused ? '▶ Продовжити' : 'Ⅱ Пауза'}</button>
          <button type="button" onClick={() => setSpeed(value => value === 1 ? 0.5 : 1)} className="rounded-lg border border-white/10 px-3 py-2 text-[10px] font-semibold">{speed.toFixed(1)}×</button>
        </div>
      </div>
      <label className="flex items-center gap-3 text-[10px] text-[#c6b8ca]">
        <span className="w-12 shrink-0">Scrub</span>
        <input aria-label="Позиція анімації" className="min-w-0 flex-1 accent-[#c28acb]" type="range" min="0" max="100" value={phase} onChange={event => setPhase(clampInspectorPhase(Number(event.target.value)))} />
        <span className="w-8 text-right font-mono">{phase}%</span>
      </label>
      <div>
        <div className="mb-1.5 text-[9px] uppercase tracking-widest text-[#b69bbd]">Ракурс камери</div>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-black/20 p-1">
          <button type="button" onClick={() => { setViewPreset('front'); setCameraKey(value => value + 1); }} aria-pressed={viewPreset === 'front'} className={'rounded-md py-1.5 text-[10px] ' + (viewPreset === 'front' ? 'bg-[#8b5d96] text-white' : 'bg-white/5 text-[#c6b8ca]')}>0° Front</button>
          <button type="button" onClick={() => { setViewPreset('side'); setCameraKey(value => value + 1); }} aria-pressed={viewPreset === 'side'} className={'rounded-md py-1.5 text-[10px] ' + (viewPreset === 'side' ? 'bg-[#8b5d96] text-white' : 'bg-white/5 text-[#c6b8ca]')}>90° Side</button>
          <button type="button" onClick={() => { setViewPreset('top'); setCameraKey(value => value + 1); }} aria-pressed={viewPreset === 'top'} className={'rounded-md py-1.5 text-[10px] ' + (viewPreset === 'top' ? 'bg-[#8b5d96] text-white' : 'bg-white/5 text-[#c6b8ca]')}>Top-down</button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div><div className="mb-1.5 text-[9px] uppercase tracking-widest text-[#b69bbd]">Pivot</div><div className="flex rounded-lg bg-black/20 p-1">
          <button type="button" onClick={() => setPivot('center')} aria-pressed={pivot === 'center'} className={'flex-1 rounded-md py-1.5 text-[10px] ' + (pivot === 'center' ? 'bg-[#8b5d96] text-white' : 'text-[#c6b8ca]')}>Центр</button>
          <button type="button" onClick={() => setPivot('floor')} aria-pressed={pivot === 'floor'} className={'flex-1 rounded-md py-1.5 text-[10px] ' + (pivot === 'floor' ? 'bg-[#8b5d96] text-white' : 'text-[#c6b8ca]')}>Підлога</button>
        </div></div>
        <div><div className="mb-1.5 text-[9px] uppercase tracking-widest text-[#b69bbd]">Геометрія</div><div className="flex rounded-lg bg-black/20 p-1">
          <button type="button" onClick={() => setWireframe(value => !value)} aria-pressed={wireframe} className={'flex-1 rounded-md py-1.5 text-[10px] ' + (wireframe ? 'bg-[#8b5d96] text-white' : 'text-[#c6b8ca]')}>Wireframe</button>
          <button type="button" onClick={() => setShowBounds(value => !value)} aria-pressed={showBounds} className={'flex-1 rounded-md py-1.5 text-[10px] ' + (showBounds ? 'bg-[#8b5d96] text-white' : 'text-[#c6b8ca]')}>Bounds</button>
        </div></div>
      </div>
      {reducedMotion && <p className="text-[10px] leading-relaxed text-[#d8c0df]">Увімкнено prefers-reduced-motion: автоматичні рухи зупинено. Ручний огляд доступний.</p>}
    </section>
  </main>;
};

export default AssetInspectorRoom;
