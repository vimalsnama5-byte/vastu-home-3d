'use client';
import { useState } from 'react';
import {
  CEILING, COUNTERTOP, DEFAULT_RATES, EXTERIOR_COLORS, FLOORING, FURNITURE, KITCHEN_FINISH, KITCHEN_LAYOUTS, LIGHTING,
  MAIN_DOOR, MASONRY, PAINT, SOIL, SPEC_LEVELS, WALL_COLORS, WINDOWS, Rates,
} from '@/lib/catalog';
import { compareSizes, Design, inr, kitchenRun, lakh } from '@/lib/cost';
import { autoSetbacks, BHK_MODES, mainRect, PLAN_VARIANTS, roomArea } from '@/lib/layout';
import { CENT_PRESETS, CENT_SQFT, useStore } from '@/lib/store';
import { useInputs } from '@/lib/useDesign';
import type { Facing } from '@/lib/types';
import { Choice, Field, fmt, Num, Section, Seg, Stat } from './ui';
import { WIRE_COL } from './three/Overlays';

// ------------------------------------------------------------------ PLOT
export function PlotPanel({ d }: { d: Design }) {
  const s = useStore();
  const m = d.model;
  const sqft = s.areaUnit === 'cent' ? s.areaValue * CENT_SQFT : s.areaValue;
  const sb = s.autoSetbacks ? autoSetbacks(sqft) : s.setbacks;
  const fp = m.plot.footprint;
  return (
    <>
      <Section title="Land area">
        <Seg value={s.areaUnit} options={[{ v: 'cent', l: 'Cents' }, { v: 'sqft', l: 'Sq. feet' }]} onChange={(v) => s.set({ areaUnit: v, areaValue: v === 'cent' ? +(sqft / CENT_SQFT).toFixed(2) : Math.round(sqft) })} />
        <div className="chips">
          {CENT_PRESETS.map((c) => (
            <button key={c} type="button" className={Math.abs(sqft - c * CENT_SQFT) < 1 ? 'on' : ''} onClick={() => s.set(s.areaUnit === 'cent' ? { areaValue: c, frontage: 0 } : { areaValue: Math.round(c * CENT_SQFT), frontage: 0 })}>
              {c} cent
            </button>
          ))}
        </div>
        <div className="row2">
          <Field label={s.areaUnit === 'cent' ? 'Area (cents)' : 'Area (sqft)'}>
            <Num value={s.areaValue} step={s.areaUnit === 'cent' ? 0.25 : 50} min={0.5} onChange={(v) => s.set({ areaValue: v })} />
          </Field>
          <Field label="Road frontage" hint="0 = auto">
            <Num value={s.frontage} step={1} min={0} suffix="ft" onChange={(v) => s.set({ frontage: v })} />
          </Field>
        </div>
        <p className="muted">
          {fmt(sqft)} sqft ({(sqft / CENT_SQFT).toFixed(2)} cent · {(sqft * 0.092903).toFixed(1)} m²) · plot {m.plot.frontage.toFixed(1)}′ frontage × {m.plot.depth.toFixed(1)}′ depth
        </p>
      </Section>

      <Section title="Home type (elevation style)">
        <div className="cards">
          {([
            ['modern', 'Modern box', 'Flat roof, parapet, mumty, square pillars'],
            ['kerala', 'Kerala traditional', 'Sloped clay-tile hip roof, wooden pillars, charupady sit-out'],
            ['contemporary', 'Contemporary', 'Black fins, glass railings, pergola terrace'],
          ] as const).map(([id, name, desc]) => (
            <button key={id} type="button" className={s.homeStyle === id ? 'on' : ''} onClick={() => s.set({ homeStyle: id, visibleFloors: 9, showRoof: true, focus: { room: null, view: 'overview', nonce: s.focus.nonce + 1 } })}>
              <i className={`style-ic ${id}`} />
              <b>{name}</b>
              <small>{desc}</small>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Bedrooms (BHK)">
        <div className="bhk-pick">
          {BHK_MODES.map((b) => (
            <button key={b.id} type="button" className={s.bhk === b.id ? 'on' : ''} onClick={() => s.set({ bhk: b.id, focus: { room: null, view: 'overview', nonce: s.focus.nonce + 1 } })}>
              <b>{b.name}</b>
              <small>{b.desc}</small>
            </button>
          ))}
        </div>
        <p className="muted">
          {s.bhk === 'auto'
            ? 'Auto fits as many bedrooms as the plot allows; larger bedrooms get attached toilets.'
            : `Compact ${s.bhk} BHK: living, dining, kitchen (SE) and ${s.bhk === '1' ? 'a master bedroom' : 'two bedrooms'} – every bedroom with its own attached bathroom.${s.floors > 1 ? ' With more floors, each floor becomes a separate rental unit.' : ''}`}
        </p>
      </Section>

      <Section title="Floor plan variant">
        <div className="cards">
          {PLAN_VARIANTS.map((v) => (
            <button key={v.id} type="button" disabled={s.bhk !== 'auto'} className={s.variant === v.id && s.bhk === 'auto' ? 'on' : ''} onClick={() => s.set({ variant: v.id })}>
              <b>{v.name}</b>
              <small>{v.desc}</small>
            </button>
          ))}
        </div>
        <p className="muted">{s.bhk !== 'auto' ? 'Plan variants apply in Auto BHK mode. ' : ''}Every variant also gets a front sit-out (porch) and, on G+1 and above, a projected front balcony plus the inner balcony upstairs.</p>
      </Section>

      <Section title="Home facing (road side)">
        <Seg<Facing> value={s.facing} options={(['East', 'North', 'West', 'South'] as Facing[]).map((f) => ({ v: f, l: f }))} onChange={(v) => s.set({ facing: v })} />
        <p className="muted">
          {s.facing === 'East' && 'Most auspicious per Vastu – entrance in NE-E pada, morning sun into living.'}
          {s.facing === 'North' && 'Highly auspicious (Kubera) – entrance in N-NE pada.'}
          {s.facing === 'West' && 'Good for business owners – entrance in NW-W pada, master stays SW.'}
          {s.facing === 'South' && 'Fine with correct planning – entrance in S-SE pada, heavy SW kept.'}
        </p>
      </Section>

      <Section title="Floors & build">
        <Seg value={s.floors} options={[1, 2, 3, 4].map((n) => ({ v: n, l: n === 1 ? 'G' : `G+${n - 1}` }))} onChange={(v) => s.set({ floors: v, visibleFloors: 9 })} />
        <div className="row2">
          <Field label="Floor-to-floor height">
            <Num value={s.floorHeight} step={0.5} min={9} max={12} suffix="ft" onChange={(v) => s.set({ floorHeight: v })} />
          </Field>
          <Field label="Specification">
            <select value={s.spec} onChange={(e) => s.set({ spec: e.target.value as typeof s.spec })}>
              {SPEC_LEVELS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
        </div>
        <div className="row2">
          <Field label="Masonry">
            <select value={s.masonry} onChange={(e) => s.set({ masonry: e.target.value as typeof s.masonry })}>
              {MASONRY.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
          <Field label="Soil type">
            <select value={s.soil} onChange={(e) => s.set({ soil: e.target.value as typeof s.soil })}>
              {SOIL.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.sbc} kN/m²)</option>)}
            </select>
          </Field>
        </div>
      </Section>

      <Section title="Setbacks" right={<label className="tog"><input type="checkbox" checked={s.autoSetbacks} onChange={(e) => s.set({ autoSetbacks: e.target.checked, setbacks: sb })} /> auto</label>}>
        <div className="row3">
          {(['front', 'rear', 'side'] as const).map((k) => (
            <Field key={k} label={k}>
              <Num value={sb[k]} step={0.5} min={0} suffix="ft" onChange={(v) => s.set({ autoSetbacks: false, setbacks: { ...sb, [k]: v } })} />
            </Field>
          ))}
        </div>
        <p className="muted">Footprint {(fp.x1 - fp.x0).toFixed(1)}′ (E-W) × {(fp.z1 - fp.z0).toFixed(1)}′ (N-S) = {fmt((fp.x1 - fp.x0) * (fp.z1 - fp.z0))} sqft/floor. Verify with local KMBR/KPBR or municipal bye-laws.</p>
      </Section>

      <Section title={`Vastu compliance · ${d.vastu.score}%`}>
        <div className="meter"><div style={{ width: `${d.vastu.score}%` }} /></div>
        <ul className="checks">
          {d.vastu.checks.map((c) => (
            <li key={c.rule} className={c.status}>
              <b>{c.status === 'pass' ? '✓' : c.status === 'warn' ? '!' : '✗'}</b>
              <div><span>{c.rule}</span><small>{c.detail}</small></div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Room schedule">
        <table className="tbl">
          <thead><tr><th>Floor</th><th>Room</th><th>Zone</th><th>Size</th><th>sqft</th></tr></thead>
          <tbody>
            {m.floors.flatMap((f) => f.rooms.map((r) => {
              const R = mainRect(r);
              return (
                <tr key={r.id} className={`click ${s.selectedRoom === r.id ? 'sel' : ''}`} onClick={() => s.set({ selectedRoom: r.id, focus: { room: r.id, view: 'top', nonce: s.focus.nonce + 1 }, visibleFloors: r.floor + 1, showRoof: false, cutWalls: true })}>
                  <td>{f.index === 0 ? 'G' : `F${f.index}`}</td><td>{r.name}</td><td>{r.zone}</td>
                  <td>{(R.x1 - R.x0).toFixed(1)}×{(R.z1 - R.z0).toFixed(1)}</td><td>{roomArea(r).toFixed(0)}</td>
                </tr>
              );
            }))}
          </tbody>
        </table>
      </Section>
    </>
  );
}

// ------------------------------------------------------------------ INTERIOR
export function InteriorPanel({ d }: { d: Design }) {
  const it = useStore((s) => s.interior);
  const set = useStore((s) => s.setInterior);
  const k = d.model.floors[0].rooms.find((r) => r.type === 'kitchen');
  const rft = kitchenRun(k ? mainRect(k) : null, it.kitchenLayout);
  return (
    <>
      <p className="muted pad">Every switch updates the 3D view instantly and re-prices the BOQ.</p>
      <Section title="Flooring">
        <Choice items={FLOORING} value={it.flooring} onChange={(id) => set({ flooring: id })} render={(f) => `₹${f.rate}/sqft`} />
      </Section>
      <Section title="Wall paint">
        <Choice items={PAINT} value={it.paint} onChange={(id) => set({ paint: id })} render={(f) => `₹${f.rate}/sqft`} />
        <div className="swatches">
          {WALL_COLORS.map((c) => (
            <button key={c.id} type="button" title={c.name} className={c.id === it.wallColor ? 'on' : ''} style={{ background: c.hex }} onClick={() => set({ wallColor: c.id })} />
          ))}
        </div>
        <Field label="Exterior scheme">
          <div className="swatches">
            {EXTERIOR_COLORS.map((c) => (
              <button key={c.id} type="button" title={c.name} className={c.id === it.exterior ? 'on' : ''} style={{ background: `linear-gradient(135deg, ${c.hex} 60%, ${c.trim} 60%)` }} onClick={() => set({ exterior: c.id })} />
            ))}
          </div>
        </Field>
      </Section>
      <Section title={`Modular kitchen · ${rft.toFixed(1)} rft`}>
        <Seg value={it.kitchenLayout} options={KITCHEN_LAYOUTS.map((x) => ({ v: x.id, l: x.name.split(' ')[0] }))} onChange={(v) => set({ kitchenLayout: v })} />
        <Choice items={KITCHEN_FINISH} value={it.kitchenFinish} onChange={(id) => set({ kitchenFinish: id })} render={(f) => `₹${fmt(f.rate)}/rft`} />
        <Choice items={COUNTERTOP} value={it.countertop} onChange={(id) => set({ countertop: id })} render={(f) => `₹${f.rate}/sqft`} />
      </Section>
      <Section title="Furniture style">
        <Choice items={FURNITURE} value={it.furniture} onChange={(id) => set({ furniture: id })} render={(f) => `₹${f.rate}/sqft package`} />
        <label className="tog"><input type="checkbox" checked={it.wardrobes} onChange={(e) => set({ wardrobes: e.target.checked })} /> Wardrobes in all bedrooms</label>
      </Section>
      <Section title="False ceiling">
        <Choice items={CEILING} value={it.ceiling} onChange={(id) => set({ ceiling: id })} render={(f) => (f.rate ? `₹${f.rate}/sqft` : 'included')} />
      </Section>
      <Section title="Doors, windows & lighting">
        <Choice items={MAIN_DOOR} value={it.mainDoor} onChange={(id) => set({ mainDoor: id })} render={(f) => inr(f.cost)} />
        <Choice items={WINDOWS} value={it.windows} onChange={(id) => set({ windows: id })} render={(f) => `₹${f.rate}/sqft`} />
        <Seg value={it.lighting} options={LIGHTING.map((l) => ({ v: l.id, l: l.name.split(' ')[0] }))} onChange={(v) => set({ lighting: v })} />
      </Section>
    </>
  );
}

// ------------------------------------------------------------------ STRUCTURE
export function StructurePanel({ d }: { d: Design }) {
  const s = d.structure;
  const q = s.qty;
  const maxF = s.footings.reduce((a, f) => Math.max(a, f.size), 0);
  const minF = s.footings.reduce((a, f) => Math.min(a, f.size), 99);
  return (
    <>
      <Section title="RCC frame summary">
        <div className="stats">
          <Stat label="Columns" value={s.columns.length} sub={`${(s.columns[0]?.w * 12).toFixed(0)}″×${(s.columns[0]?.d * 12).toFixed(0)}″`} />
          <Stat label="Footings" value={s.footings.length} sub={`${minF.toFixed(2)}′–${maxF.toFixed(2)}′ sq · 5′ deep`} />
          <Stat label="Beams" value={s.beams.length} sub={`max span ${s.maxSpan.toFixed(1)}′`} />
          <Stat label="Concrete" value={`${q.concrete.toFixed(1)} m³`} sub="M20" />
          <Stat label="Steel" value={`${(q.steelKg / 1000).toFixed(2)} t`} sub="Fe500D" />
          <Stat label="Cement" value={`${fmt(q.cementBags)} bags`} sub="RCC + PCC" />
        </div>
        <p className="muted">Columns sit on the 3×3 Vastu grid lines; the Brahmasthan (centre) is kept pillar-free. Switch the 3D view to <b>Structure</b> to see footings, plinth beams (teal) and floor beams (orange).</p>
      </Section>
      <Section title="Concrete quantities (m³)">
        <table className="tbl">
          <tbody>
            {([
              ['Excavation', q.excavation], ['PCC 1:4:8', q.pcc], ['Footings', q.footing], ['Columns', q.column],
              ['Plinth beams', q.plinthBeam], ['Floor / roof beams', q.beam], ['Slabs (5″)', q.slab], ['Staircase', q.stair],
              ['Sand', q.sand], ['Aggregate', q.aggregate], ['Shuttering (m²)', q.shutteringSqm],
            ] as [string, number][]).map(([k, v]) => <tr key={k}><td>{k}</td><td className="r">{v.toFixed(2)}</td></tr>)}
          </tbody>
        </table>
      </Section>
      <Section title="Reinforcement (thumb-rule)">
        <table className="tbl">
          <thead><tr><th>Member</th><th>Size</th><th>Main bars</th><th>Ties</th></tr></thead>
          <tbody>{s.rebar.map((r) => <tr key={r.member}><td>{r.member}</td><td>{r.size}</td><td>{r.main}</td><td>{r.ties}</td></tr>)}</tbody>
        </table>
        <p className="warn-box">Preliminary sizing for estimation and client presentation only. Final structural design must be done and signed by a licensed structural engineer (IS 456, IS 1893, IS 13920).</p>
      </Section>
      <Section title="Footing schedule">
        <table className="tbl">
          <thead><tr><th>#</th><th>x,z (ft)</th><th>Trib. sqft</th><th>Load kN</th><th>Size</th></tr></thead>
          <tbody>
            {s.columns.map((c, i) => (
              <tr key={i}><td>C{i + 1}</td><td>{c.x.toFixed(1)}, {c.z.toFixed(1)}</td><td>{c.trib.toFixed(0)}</td><td>{c.loadKN.toFixed(0)}</td><td>{s.footings[i].size.toFixed(2)}′</td></tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  );
}

// ------------------------------------------------------------------ MEP
export function MEPPanel({ d }: { d: Design }) {
  const e = d.elec, p = d.plumb;
  const sel = useStore((st) => st.selectedRoom);
  return (
    <>
      <Section title="Electrical">
        <div className="stats">
          <Stat label="Points" value={e.totalPoints} />
          <Stat label="Connected" value={`${e.connectedKW.toFixed(1)} kW`} />
          <Stat label="Sanction" value={`${e.demandKW} kW`} sub={e.phase} />
          <Stat label="Circuits" value={e.circuits.length} sub={`${e.dbCount} DB`} />
        </div>
        <table className="tbl">
          <tbody>
            {([['Light', 'light'], ['Fan', 'fan'], ['6A socket', 's5'], ['16A power', 's15'], ['AC', 'ac'], ['Geyser', 'geyser'], ['Exhaust', 'exhaust'], ['TV', 'tv'], ['Pump', 'pump']] as const).map(([l, k]) => (
              <tr key={k}><td><i className={`dot ${k}`} />{l}</td><td className="r">{e.counts[k]}</td></tr>
            ))}
          </tbody>
        </table>
        <table className="tbl">
          <thead><tr><th>Wire</th><th>Length</th><th>Coils (90 m)</th></tr></thead>
          <tbody>
            {(['1.5', '2.5', '4', '6'] as const).map((g) => <tr key={g}><td>{g} sqmm FRLS</td><td>{e.wireM[g].toFixed(0)} m</td><td>{e.coils[g]}</td></tr>)}
            <tr><td>PVC conduit</td><td>{e.conduitM.toFixed(0)} m</td><td>—</td></tr>
          </tbody>
        </table>
        <h4 className="sub">Room-wise wiring (click a room to see its runs)</h4>
        <table className="tbl">
          <thead><tr><th>Room</th><th>Lt</th><th>Fan</th><th>Skt</th><th>Pwr</th><th>AC</th><th className="r">kW</th></tr></thead>
          <tbody>
            {e.rooms.map((r) => (
              <tr key={r.id} className={`click ${sel === r.id ? 'sel' : ''}`} onClick={() => useStore.getState().set({ selectedRoom: r.id, mode: 'mep', mepLayer: 'electrical', visibleFloors: r.floor + 1, showRoof: false, focus: { room: r.id, view: 'top', nonce: useStore.getState().focus.nonce + 1 } })}>
                <td>{r.floor === 0 ? 'G' : `F${r.floor}`} · {r.name}</td><td>{r.lights}</td><td>{r.fans}</td><td>{r.sockets}</td><td>{r.power}</td><td>{r.ac}</td><td className="r">{(r.watt / 1000).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h4 className="sub">Distribution boards (single-line)</h4>
        <div className="sld">
          {e.dbs.map((db) => (
            <div key={db.label} className="sld-db">
              <div className="sld-h">{db.label} <small>{db.ways}-way · RCCB 30 mA{db.floor === 0 ? ' · 63A DP isolator' : ' · fed by 6 sqmm riser'}</small></div>
              <div className="sld-rows">
                {e.circuits.filter((c) => c.floor === db.floor).map((c) => (
                  <div key={c.name} className="sld-row"><i style={{ background: WIRE_COL[c.cls] }} /><span>{c.mcb}</span><span>{c.name.replace(/^F\d+ /, '')}</span><span>{c.gauge} sqmm · {c.points} pt</span></div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <details>
          <summary>Circuit schedule ({e.circuits.length})</summary>
          <table className="tbl">
            <thead><tr><th>Circuit</th><th>Wire</th><th>MCB</th><th>Pts</th></tr></thead>
            <tbody>{e.circuits.map((c) => <tr key={c.name}><td>{c.name}</td><td>{c.gauge}</td><td>{c.mcb}</td><td>{c.points}</td></tr>)}</tbody>
          </table>
        </details>
      </Section>
      <Section title="Plumbing & water">
        <div className="stats">
          <Stat label="Users" value={p.users} sub={`${p.dailyDemand} L/day @135`} />
          <Stat label="OHT (SW)" value={`${p.oht.litres} L`} />
          <Stat label="Sump (NE)" value={`${p.sump.litres} L`} />
          <Stat label="Wet areas" value={p.wetAreas} sub={`${p.chambers} chambers`} />
        </div>
        <table className="tbl">
          <thead><tr><th>Pipe</th><th className="r">Length</th></tr></thead>
          <tbody>
            <tr><td><i className="dot supply" />CPVC 1″ riser + pump</td><td className="r">{p.lengthsM.cpvc1.toFixed(1)} m</td></tr>
            <tr><td><i className="dot supply" />CPVC ¾″ branches</td><td className="r">{p.lengthsM.cpvc34.toFixed(1)} m</td></tr>
            <tr><td><i className="dot hot" />CPVC ½″ fixtures / hot</td><td className="r">{p.lengthsM.cpvc12.toFixed(1)} m</td></tr>
            <tr><td><i className="dot drain" />PVC SWR 110 mm soil</td><td className="r">{p.lengthsM.pvc110.toFixed(1)} m</td></tr>
            <tr><td><i className="dot drain" />PVC SWR 75 mm waste</td><td className="r">{p.lengthsM.pvc75.toFixed(1)} m</td></tr>
          </tbody>
        </table>
        <table className="tbl">
          <tbody>
            {Object.entries(p.fixtures).map(([k, v]) => <tr key={k}><td>{({ ewc: 'EWC', basin: 'Wash basin', shower: 'Shower set', sink: 'Kitchen sink', tap: 'Taps / faucets', floorTrap: 'Floor traps' } as Record<string, string>)[k]}</td><td className="r">{v}</td></tr>)}
          </tbody>
        </table>
        <p className="muted">Switch the 3D view to <b>MEP</b>: blue = cold supply, red = hot, brown = drainage to NW septic, cyan = sump→OHT pump line, orange = wiring to DB.</p>
      </Section>
    </>
  );
}

// ------------------------------------------------------------------ COST
const RATE_KEYS: [keyof Rates, string, string][] = [
  ['cement', 'Cement', '/bag'], ['steel', 'Steel TMT', '/kg'], ['sand', 'M-sand', '/m³'], ['aggregate', 'Aggregate', '/m³'],
  ['brick', 'Brick', '/no'], ['aac', 'AAC block', '/m³'], ['rccLabour', 'RCC labour', '/m³'], ['masonryLabour', 'Masonry labour', '/m³'],
  ['plasterLabour', 'Plaster labour', '/sqft'], ['doorFlush', 'Flush door', '/no'], ['ewc', 'EWC', '/no'], ['electricalLabour', 'Elec. labour', '/pt'],
  ['compoundWall', 'Compound wall', '/rft'], ['septic', 'Septic tank', '/ls'],
];

export function CostPanel({ d }: { d: Design }) {
  const c = d.cost;
  const rates = useStore((s) => s.rates);
  const setRate = useStore((s) => s.setRate);
  const set = useStore((s) => s.set);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <Section title="Estimate">
        <div className="stats">
          <Stat label="Grand total" value={lakh(c.grand)} sub="incl. GST" />
          <Stat label="Per sqft" value={inr(c.perSqft)} sub={`${fmt(d.model.builtUpSqft)} sqft BUA`} />
          <Stat label="Labour share" value={`${((c.labour / c.subtotal) * 100).toFixed(0)}%`} />
          <Stat label="Timeline" value={`${c.timelineMonths} mo`} />
        </div>
        <table className="tbl">
          <tbody>
            {c.groups.map((g) => (
              <tr key={g.name} className="click" onClick={() => setOpen(open === g.name ? null : g.name)}>
                <td>{open === g.name ? '▾' : '▸'} {g.name}</td>
                <td className="r">{inr(g.total)}</td>
                <td className="r muted">{((g.total / c.subtotal) * 100).toFixed(1)}%</td>
              </tr>
            ))}
            <tr className="tot"><td>Sub-total</td><td className="r">{inr(c.subtotal)}</td><td /></tr>
          </tbody>
        </table>
        {open && (
          <table className="tbl small">
            <thead><tr><th>{open}</th><th className="r">Qty</th><th className="r">Rate</th><th className="r">Amount</th></tr></thead>
            <tbody>
              {c.groups.find((g) => g.name === open)!.lines.filter((l) => l.amount > 0).map((l) => (
                <tr key={l.item}><td>{l.item}</td><td className="r">{fmt(l.qty, l.qty < 20 ? 1 : 0)} {l.unit}</td><td className="r">{fmt(l.rate)}</td><td className="r">{inr(l.amount)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
      <Section title="Material take-off">
        <table className="tbl">
          <tbody>{c.materials.map((m) => <tr key={m.name}><td>{m.name}</td><td className="r">{fmt(m.qty, m.qty < 50 ? 1 : 0)} {m.unit}</td></tr>)}</tbody>
        </table>
      </Section>
      <Section title="Market rates (editable)" right={<button className="link" type="button" onClick={() => set({ rates: { ...DEFAULT_RATES } })}>reset</button>}>
        <div className="rates">
          {RATE_KEYS.map(([k, l, u]) => (
            <Field key={k} label={`${l} ${u}`}>
              <Num value={rates[k]} onChange={(v) => setRate(k, v)} />
            </Field>
          ))}
        </div>
      </Section>
    </>
  );
}

// ------------------------------------------------------------------ BUSINESS
export function BusinessPanel({ d }: { d: Design }) {
  const b = useStore((s) => s.business);
  const setB = useStore((s) => s.setBusiness);
  const inputs = useInputs();
  const [cmp, setCmp] = useState<ReturnType<typeof compareSizes> | null>(null);
  const c = d.cost;
  return (
    <>
      <Section title="Quote settings">
        <div className="row2">
          <Field label="Client"><input value={b.clientName} onChange={(e) => setB({ clientName: e.target.value })} /></Field>
          <Field label="Quote no."><input value={b.quoteNo} onChange={(e) => setB({ quoteNo: e.target.value })} /></Field>
        </div>
        <div className="row3">
          <Field label="Margin"><Num value={b.margin} suffix="%" step={0.5} onChange={(v) => setB({ margin: v })} /></Field>
          <Field label="Contingency"><Num value={b.contingency} suffix="%" step={0.5} onChange={(v) => setB({ contingency: v })} /></Field>
          <Field label="GST"><Num value={b.gst} suffix="%" step={1} onChange={(v) => setB({ gst: v })} /></Field>
        </div>
        <label className="tog"><input type="checkbox" checked={b.includeInteriors} onChange={(e) => setB({ includeInteriors: e.target.checked })} /> Include interiors package</label>
        <label className="tog"><input type="checkbox" checked={b.includeCompound} onChange={(e) => setB({ includeCompound: e.target.checked })} /> Include compound wall & gate</label>
      </Section>
      <Section title="Profit simulation">
        <table className="tbl">
          <tbody>
            <tr><td>Direct cost (materials + labour)</td><td className="r">{inr(c.subtotal)}</td></tr>
            <tr><td>Contingency ({b.contingency}%)</td><td className="r">{inr(c.contingency)}</td></tr>
            <tr className="good"><td>Builder margin ({b.margin}%)</td><td className="r">{inr(c.margin)}</td></tr>
            <tr><td>GST ({b.gst}%)</td><td className="r">{inr(c.gst)}</td></tr>
            <tr className="tot"><td>Client price</td><td className="r">{inr(c.grand)}</td></tr>
            <tr><td>Package rate quoted</td><td className="r">{inr(c.perSqft)}/sqft</td></tr>
            <tr><td>Profit per month of work</td><td className="r">{inr(c.margin / c.timelineMonths)}</td></tr>
          </tbody>
        </table>
      </Section>
      <Section title={`Payment schedule · ${c.timelineMonths} months`}>
        <table className="tbl">
          <thead><tr><th>Stage</th><th>Month</th><th className="r">%</th><th className="r">Amount</th></tr></thead>
          <tbody>{c.schedule.map((s) => <tr key={s.stage}><td>{s.stage}</td><td>{s.month}</td><td className="r">{s.pct.toFixed(1)}</td><td className="r">{inr(s.amount)}</td></tr>)}</tbody>
        </table>
      </Section>
      <Section title="Client EMI (home loan)">
        <div className="row3">
          <Field label="Loan"><Num value={b.loanPct} suffix="%" onChange={(v) => setB({ loanPct: v })} /></Field>
          <Field label="Interest"><Num value={b.interest} step={0.05} suffix="%" onChange={(v) => setB({ interest: v })} /></Field>
          <Field label="Tenure"><Num value={b.years} suffix="yr" onChange={(v) => setB({ years: v })} /></Field>
        </div>
        <div className="stats">
          <Stat label="Loan amount" value={lakh(c.loan)} />
          <Stat label="EMI" value={inr(c.emi)} sub="per month" />
          <Stat label="Down payment" value={lakh(c.grand - c.loan)} />
        </div>
      </Section>
      <Section title="Compare plot sizes" right={<button type="button" className="link" onClick={() => setCmp(compareSizes(inputs, CENT_PRESETS))}>{cmp ? 'refresh' : 'run'}</button>}>
        {!cmp && <p className="muted">Runs the full pipeline (layout → structure → MEP → BOQ) for 1 to 6 cents with your current facing, floors and interiors.</p>}
        {cmp && (
          <table className="tbl">
            <thead><tr><th>Cent</th><th>Plot</th><th>BUA</th><th>BHK</th><th>Vastu</th><th className="r">Total</th><th className="r">/sqft</th></tr></thead>
            <tbody>
              {cmp.map((r) => (
                <tr key={r.cents} className="click" onClick={() => useStore.getState().set({ areaUnit: 'cent', areaValue: r.cents, frontage: 0 })}>
                  <td>{r.cents}</td><td>{fmt(r.sqft)}</td><td>{fmt(r.builtUp)}</td><td>{r.beds}</td><td>{r.vastu}%</td><td className="r">{lakh(r.total)}</td><td className="r">{fmt(r.perSqft)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
      <Section title="Quotation">
        <button type="button" className="primary" onClick={() => window.print()}>Print / Save quotation PDF</button>
      </Section>
    </>
  );
}
