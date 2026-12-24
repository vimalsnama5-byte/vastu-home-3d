'use client';
import { useMemo } from 'react';
import { designFor } from './cost';
import { useStore } from './store';

export function useInputs() {
  const s = useStore();
  return {
    areaUnit: s.areaUnit, areaValue: s.areaValue, frontage: s.frontage, facing: s.facing, floors: s.floors, variant: s.variant, bhk: s.bhk, homeStyle: s.homeStyle,
    autoSetbacks: s.autoSetbacks, setbacks: s.setbacks, floorHeight: s.floorHeight, spec: s.spec, masonry: s.masonry,
    soil: s.soil, interior: s.interior, business: s.business, rates: s.rates,
  };
}

export function useDesign() {
  const i = useInputs();
  return useMemo(() => designFor(i), [
    i.areaUnit, i.areaValue, i.frontage, i.facing, i.floors, i.variant, i.bhk, i.homeStyle, i.autoSetbacks, i.setbacks, i.floorHeight,
    i.spec, i.masonry, i.soil, i.interior, i.business, i.rates,
  ]); // eslint-disable-line react-hooks/exhaustive-deps
}
