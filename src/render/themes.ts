import { GEN } from '../config';

export type Decor = 'snow' | 'stars' | 'aurora' | 'crystals' | 'embers' | 'bubbles';

export interface Theme {
  name: string;
  skyTop: string;
  skyBottom: string;
  /** Inner tower wall (parallax brickwork). */
  brick: string;
  brickLine: string;
  /** Outer side pillars. */
  pillar: string;
  pillarShade: string;
  pillarLight: string;
  /** Platform colours. */
  platTop: string;
  platBody: string;
  platShade: string;
  /** HUD / sign accent. */
  accent: string;
  particle: string;
  decor: Decor;
}

export const THEMES: readonly Theme[] = [
  {
    name: 'Snowdrift',
    skyTop: '#1d3557', skyBottom: '#457b9d',
    brick: '#2c4a6b', brickLine: '#22405f',
    pillar: '#5d7fa3', pillarShade: '#3e5f84', pillarLight: '#8fb0d1',
    platTop: '#f4fbff', platBody: '#b9d6ea', platShade: '#7fa5c4',
    accent: '#ffd166', particle: '#ffffff', decor: 'snow',
  },
  {
    name: 'Glacier',
    skyTop: '#03396c', skyBottom: '#0e7ea8',
    brick: '#0f4f7a', brickLine: '#0b4168',
    pillar: '#3fa7c9', pillarShade: '#1f7ea3', pillarLight: '#8de0f5',
    platTop: '#d4f7ff', platBody: '#7fd8f0', platShade: '#3aa6cc',
    accent: '#a8ffef', particle: '#c9f6ff', decor: 'crystals',
  },
  {
    name: 'Aurora',
    skyTop: '#0b0f2b', skyBottom: '#1d3b4f',
    brick: '#1c2848', brickLine: '#151f3b',
    pillar: '#3c4f7a', pillarShade: '#283a5f', pillarLight: '#6a85b8',
    platTop: '#bdffd9', platBody: '#5fd6a0', platShade: '#2f9e76',
    accent: '#7dffb2', particle: '#b5ffd8', decor: 'aurora',
  },
  {
    name: 'Crystal',
    skyTop: '#2b0d4f', skyBottom: '#6a3fa0',
    brick: '#40206b', brickLine: '#351a5b',
    pillar: '#8a5cc7', pillarShade: '#653ea0', pillarLight: '#c7a3f5',
    platTop: '#f6e6ff', platBody: '#d2a8ff', platShade: '#9b6ad6',
    accent: '#ffb3f0', particle: '#f0d0ff', decor: 'crystals',
  },
  {
    name: 'Frostfire',
    skyTop: '#3d0c11', skyBottom: '#a8431c',
    brick: '#5a1a16', brickLine: '#4a1411',
    pillar: '#a05030', pillarShade: '#7a3420', pillarLight: '#e08a52',
    platTop: '#fff1d6', platBody: '#ffc078', platShade: '#d9823d',
    accent: '#ffe066', particle: '#ffb366', decor: 'embers',
  },
  {
    name: 'Midnight',
    skyTop: '#05070f', skyBottom: '#131a33',
    brick: '#141b30', brickLine: '#0e1426',
    pillar: '#2b3557', pillarShade: '#1c2440', pillarLight: '#4d5d8f',
    platTop: '#e8ecff', platBody: '#9aa8db', platShade: '#6676b0',
    accent: '#ffe599', particle: '#ffffff', decor: 'stars',
  },
  {
    name: 'Sorbet',
    skyTop: '#ff9a8b', skyBottom: '#ffd3a5',
    brick: '#f2a7a0', brickLine: '#e6958e',
    pillar: '#ff7eb3', pillarShade: '#e0568f', pillarLight: '#ffb3d1',
    platTop: '#ffffff', platBody: '#a0e7e5', platShade: '#6cc4c1',
    accent: '#5b2a86', particle: '#ffffff', decor: 'bubbles',
  },
  {
    name: 'Neon Frost',
    skyTop: '#090018', skyBottom: '#1a0638',
    brick: '#160a2e', brickLine: '#2a0f5c',
    pillar: '#18e0ff', pillarShade: '#0a8fb0', pillarLight: '#a6f6ff',
    platTop: '#ffffff', platBody: '#ff2fd0', platShade: '#a3108a',
    accent: '#39ff14', particle: '#18e0ff', decor: 'stars',
  },
  {
    name: 'Starlight',
    skyTop: '#000428', skyBottom: '#004e92',
    brick: '#0a2350', brickLine: '#081c42',
    pillar: '#c9a227', pillarShade: '#8f7118', pillarLight: '#f5dc7a',
    platTop: '#fffbe6', platBody: '#f5d76e', platShade: '#c4a032',
    accent: '#fff3b0', particle: '#fff6c2', decor: 'stars',
  },
  {
    name: 'Void',
    skyTop: '#000000', skyBottom: '#0d0d0d',
    brick: '#0a0a0a', brickLine: '#161616',
    pillar: '#e6e6e6', pillarShade: '#9a9a9a', pillarLight: '#ffffff',
    platTop: '#ffffff', platBody: '#bdbdbd', platShade: '#7a7a7a',
    accent: '#ff3b3b', particle: '#ffffff', decor: 'snow',
  },
];

export function themeIndexForFloor(floor: number): number {
  return Math.floor(Math.max(0, floor) / GEN.themeEvery) % THEMES.length;
}

export function themeForFloor(floor: number): Theme {
  return THEMES[themeIndexForFloor(floor)]!;
}

// --- colour blending for smooth backdrop transitions -------------------------

const rgbCache = new Map<string, [number, number, number]>();

function rgb(hex: string): [number, number, number] {
  let c = rgbCache.get(hex);
  if (!c) {
    const n = parseInt(hex.slice(1), 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, c);
  }
  return c;
}

export function mixColor(a: string, b: string, t: number): string {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r},${g},${bl})`;
}

export function withAlpha(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
