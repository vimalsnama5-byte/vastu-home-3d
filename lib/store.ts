'use client';
import { create } from 'zustand';
import { DEFAULT_RATES, MasonryId, Rates, SoilId, SpecId } from './catalog';
import { Facing } from './types';

export type ViewMode = 'design' | 'structure' | 'mep';
export type HomeStyle = 'modern' | 'kerala' | 'contemporary';
export type PlanVariant = 'A' | 'B' | 'C';
export type BhkMode = 'auto' | '1' | '2';
export type MepLayer = 'all' | 'electrical' | 'plumbing';
export interface Focus { room: string | null; view: 'overview' | 'top' | 'inside'; nonce: number }

export interface Interior {
  flooring: string;
  paint: string;
  wallColor: string;
  exterior: string;
  kitchenLayout: 'straight' | 'L' | 'U' | 'parallel';
  kitchenFinish: string;
  countertop: string;
  furniture: string;
  ceiling: string;
  mainDoor: string;
  windows: string;
  lighting: string;
  wardrobes: boolean;
}

export interface Business {
  clientName: string;
  quoteNo: string;
  margin: number; // %
  contingency: number; // %
  gst: number; // %
  includeInteriors: boolean;
  includeCompound: boolean;
  loanPct: number;
  interest: number;
  years: number;
}

export interface Inputs {
  areaUnit: 'cent' | 'sqft';
  areaValue: number;
  frontage: number; // 0 = auto
  facing: Facing;
  floors: number;
  variant: PlanVariant;
  bhk: BhkMode;
  homeStyle: HomeStyle;
  autoSetbacks: boolean;
  setbacks: { front: number; rear: number; side: number };
  floorHeight: number;
  spec: SpecId;
  masonry: MasonryId;
  soil: SoilId;
  interior: Interior;
  business: Business;
  rates: Rates;
}

export interface ViewState {
  mode: ViewMode;
  showRoof: boolean;
  showLabels: boolean;
  showFurniture: boolean;
  visibleFloors: number; // how many floors to show from ground (cut-away)
  sunHour: number; // 6..18
  selectedRoom: string | null;
  cutWalls: boolean;
  mepLayer: MepLayer;
  focus: Focus;
  tab: 'plot' | 'interior' | 'structure' | 'mep' | 'cost' | 'business';
}

interface Store extends Inputs, ViewState {
  set: (p: Partial<Inputs & ViewState>) => void;
  setInterior: (p: Partial<Interior>) => void;
  setBusiness: (p: Partial<Business>) => void;
  setRate: (k: keyof Rates, v: number) => void;
}

export const useStore = create<Store>((set) => ({
  areaUnit: 'cent',
  areaValue: 3,
  frontage: 0,
  facing: 'East',
  floors: 2,
  variant: 'A',
  bhk: 'auto',
  homeStyle: 'modern',
  autoSetbacks: true,
  setbacks: { front: 6, rear: 3, side: 2.5 },
  floorHeight: 10,
  spec: 'standard',
  masonry: 'brick',
  soil: 'medium',
  interior: {
    flooring: 'vit2x2',
    paint: 'premium',
    wallColor: 'ivory',
    exterior: 'cream',
    kitchenLayout: 'L',
    kitchenFinish: 'acrylic',
    countertop: 'granite',
    furniture: 'modern',
    ceiling: 'gypsum',
    mainDoor: 'teak',
    windows: 'upvc',
    lighting: 'warm',
    wardrobes: true,
  },
  business: {
    clientName: 'Client',
    quoteNo: 'Q-2026-001',
    margin: 12,
    contingency: 5,
    gst: 18,
    includeInteriors: true,
    includeCompound: true,
    loanPct: 75,
    interest: 8.6,
    years: 20,
  },
  rates: { ...DEFAULT_RATES },

  mode: 'design',
  showRoof: false,
  showLabels: typeof window === 'undefined' || window.innerWidth > 760, // cleaner 3D view on phones
  showFurniture: true,
  visibleFloors: 9,
  sunHour: 9,
  selectedRoom: null,
  cutWalls: true,
  mepLayer: 'electrical',
  focus: { room: null, view: 'overview', nonce: 0 },
  tab: 'plot',

  set: (p) => set(p as Partial<Store>),
  setInterior: (p) => set((s) => ({ interior: { ...s.interior, ...p } })),
  setBusiness: (p) => set((s) => ({ business: { ...s.business, ...p } })),
  setRate: (k, v) => set((s) => ({ rates: { ...s.rates, [k]: v } })),
}));

export const CENT_SQFT = 435.6;
export const CENT_PRESETS = [1, 1.5, 1.75, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6];
