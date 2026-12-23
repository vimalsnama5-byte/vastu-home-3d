// Core domain types. World units are FEET. Axes: +x = East, +z = South, +y = Up (so -z = North).

export type Facing = 'East' | 'West' | 'North' | 'South';

export type RoomType =
  | 'living'
  | 'dining'
  | 'kitchen'
  | 'master'
  | 'bedroom'
  | 'pooja'
  | 'utility'
  | 'stair'
  | 'toilet'
  | 'lounge'
  | 'balcony'
  | 'study'
  | 'courtyard'
  | 'void';

export interface Rect {
  x0: number; // west edge
  z0: number; // north edge
  x1: number; // east edge
  z1: number; // south edge
}

export interface Room {
  id: string;
  type: RoomType;
  name: string;
  floor: number;
  rects: Rect[];
  parent?: string; // e.g. attached toilet -> its bedroom, pooja -> living
  zone: string; // compass zone of room centre (NE, E, SE, ...)
}

export type OpeningKind = 'door' | 'main' | 'window' | 'vent' | 'wide';

export interface Opening {
  kind: OpeningKind;
  center: number; // position along wall axis
  width: number;
  sill: number; // height above floor level
  height: number;
}

export interface Wall {
  floor: number;
  axis: 'x' | 'z'; // 'x' => runs along x at z = line ; 'z' => runs along z at x = line
  line: number;
  a: number;
  b: number;
  thickness: number;
  exterior: boolean;
  kind: 'full' | 'parapet' | 'open';
  sides: [string | null, string | null]; // room ids on (north|west) side and (south|east) side
  openings: Opening[];
}

export interface FloorPlan {
  index: number;
  baseY: number; // finished floor level
  rooms: Room[];
  walls: Wall[];
}

export interface Plot {
  areaSqft: number;
  cents: number;
  frontage: number; // along the road
  depth: number; // perpendicular to road
  sizeX: number; // E-W extent
  sizeZ: number; // N-S extent
  rect: Rect; // plot boundary (centred at origin)
  footprint: Rect; // building footprint after setbacks
  setbacks: Setbacks;
  facing: Facing;
}

export interface Setbacks {
  front: number;
  rear: number;
  side: number;
}

export interface Grid {
  xs: number[]; // 4 lines W->E for the 3x3 Vastu grid
  zs: number[]; // 4 lines N->S
}

export interface HouseModel {
  plot: Plot;
  grid: Grid;
  floors: FloorPlan[];
  floorHeight: number;
  plinth: number;
  slab: number;
  roofY: number;
  stairRect: Rect | null;
  bedrooms: number;
  builtUpSqft: number;
  carpetSqft: number;
  warnings: string[];
  sitout: Rect | null;
  frontBalcony: Rect | null;
  variant: 'A' | 'B' | 'C';
}
