'use client';
import { useState } from 'react';
import { inr, lakh } from '@/lib/cost';
import { roomArea } from '@/lib/layout';
import { useStore, ViewMode } from '@/lib/store';
import { useDesign } from '@/lib/useDesign';
import { BusinessPanel, CostPanel, InteriorPanel, MEPPanel, PlotPanel, StructurePanel } from './Panels';
import Scene from './three/Scene';
import { fmt } from './ui';

const TABS = [
  { id: 'plot', l: 'Plot & Vastu' },
  { id: 'interior', l: 'Interiors' },
  { id: 'structure', l: 'Structure' },
  { id: 'mep', l: 'MEP' },
  { id: 'cost', l: 'Cost / BOQ' },
  { id: 'business', l: 'Business' },
] as const;

const ROOM_TIPS: Record<string, string> = {
  living: 'Keep NE light & clutter-free; seating on S/W walls so family faces N/E.',
  dining: 'Centre / West dining keeps Brahmasthan open; no beams over the table.',
  kitchen: 'Agni zone (SE). Hob on East wall – cook faces East. Sink away from hob.',
  master: 'Nairutya (SW) gives stability. Bed head towards South, wardrobe on S/W walls.',
  bedroom: 'Head towards South or East while sleeping. Avoid mirrors facing the bed.',
  toilet: 'NW / W preferred. Never NE, SW or centre. Exhaust on outer wall.',
  utility: 'NW / W preferred for wet areas and washing.',
  pooja: 'Ishanya (NE). Deity faces East / West, devotee faces East / North.',
  stair: 'Climb clockwise; S / W / SW location; avoid NE and centre.',
  lounge: 'Upper-floor family area – keep central zone open.',
  balcony: 'Open spaces in N / E bring light and positive energy.',
  study: 'Study in W / NE helps focus; face East or North while working.',
  courtyard: 'Nadumuttam keeps the Brahmasthan open to sky – light, ventilation and positive energy at the centre.',
};

export default function App() {
  const d = useDesign();
  const [big, setBig] = useState(false);
  const [more, setMore] = useState(false);
  const s = useStore();
  const m = d.model;
  const sel = s.selectedRoom ? m.floors.flatMap((f) => f.rooms).find((r) => r.id === s.selectedRoom) : null;
  const allRooms = m.floors.flatMap((f) => f.rooms).filter((r) => r.type !== 'void');
  const goRoom = (id: string | null, view: 'top' | 'inside' | 'overview' = 'top', extra: Partial<Parameters<typeof s.set>[0]> = {}) => {
    const r = id ? allRooms.find((x) => x.id === id) : null;
    s.set({
      selectedRoom: id,
      focus: { room: id, view: r ? view : 'overview', nonce: s.focus.nonce + 1 },
      ...(r ? { visibleFloors: r.floor + 1, showRoof: false, cutWalls: view !== 'inside' } : {}),
      ...extra,
    });
  };
  const modes: { v: ViewMode; l: string }[] = [{ v: 'design', l: 'Design' }, { v: 'structure', l: 'Structure' }, { v: 'mep', l: 'MEP' }];

  return (
    <div className={`app${big ? ' view-big' : ''}${more ? ' tools-open' : ''}`}>
      <header className="top">
        <div className="brand">
          <span className="logo">▲</span>
          <div>
            <b>Vastu Home 3D</b>
            <small>Plot → Vastu plan → Structure → MEP → BOQ → Quote</small>
          </div>
        </div>
        <div className="kpis">
          <div><span>Plot</span><b>{m.plot.cents.toFixed(2)} cent</b><small>{fmt(m.plot.areaSqft)} sqft</small></div>
          <div><span>Facing</span><b>{m.plot.facing}</b><small>{m.floors.length === 1 ? 'G' : `G+${m.floors.length - 1}`}</small></div>
          <div><span>Built-up</span><b>{fmt(m.builtUpSqft)} sqft</b><small>{m.bedrooms} BHK</small></div>
          <div><span>Vastu</span><b className={d.vastu.score >= 85 ? 'good' : 'mid'}>{d.vastu.score}%</b><small>compliance</small></div>
          <div><span>Cost</span><b>{lakh(d.cost.grand)}</b><small>{inr(d.cost.perSqft)}/sqft</small></div>
        </div>
      </header>

      <aside className="side">
        <nav className="tabs">
          {TABS.map((t) => (
            <button key={t.id} type="button" className={s.tab === t.id ? 'on' : ''} onClick={() => s.set({ tab: t.id, mode: t.id === 'structure' ? 'structure' : t.id === 'mep' ? 'mep' : t.id === 'interior' || t.id === 'plot' ? 'design' : s.mode })}>
              {t.l}
            </button>
          ))}
        </nav>
        <div className="side-body">
          {s.tab === 'plot' && <PlotPanel d={d} />}
          {s.tab === 'interior' && <InteriorPanel d={d} />}
          {s.tab === 'structure' && <StructurePanel d={d} />}
          {s.tab === 'mep' && <MEPPanel d={d} />}
          {s.tab === 'cost' && <CostPanel d={d} />}
          {s.tab === 'business' && <BusinessPanel d={d} />}
        </div>
      </aside>

      <main className="view">
        <Scene d={d} />
        <button type="button" className="fab expand" onClick={() => setBig(!big)} aria-label={big ? 'Show panel' : 'Enlarge 3D view'}>{big ? '⌄ Panel' : '⤢ 3D'}</button>
        <div className="toolbar">
          <button type="button" className="more-btn" onClick={() => setMore(!more)} aria-label="More view options">{more ? '✕' : '⋯'}</button>
          <div className="seg">
            {modes.map((o) => <button key={o.v} type="button" className={s.mode === o.v ? 'on' : ''} onClick={() => s.set({ mode: o.v })}>{o.l}</button>)}
          </div>
          <div className="seg">
            {m.floors.map((f) => (
              <button key={f.index} type="button" className={s.visibleFloors === f.index + 1 ? 'on' : ''} onClick={() => s.set({ visibleFloors: f.index + 1, showRoof: false })}>
                {f.index === 0 ? 'Ground' : `Floor ${f.index}`}
              </button>
            ))}
            <button type="button" className={s.visibleFloors > m.floors.length ? 'on' : ''} onClick={() => s.set({ visibleFloors: 9, showRoof: true })}>Full house</button>
          </div>
          <select className="room-pick" value={s.focus.room ?? ''} onChange={(e) => goRoom(e.target.value || null, s.focus.view === 'inside' ? 'inside' : 'top')}>
            <option value="">🏠 Whole house</option>
            {m.floors.map((f) => (
              <optgroup key={f.index} label={f.index === 0 ? 'Ground floor' : `Floor ${f.index}`}>
                {f.rooms.filter((r) => r.type !== 'void').map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </optgroup>
            ))}
          </select>
          {s.focus.room && (
            <div className="seg">
              <button type="button" className={s.focus.view === 'top' ? 'on' : ''} onClick={() => goRoom(s.focus.room, 'top')}>Top</button>
              <button type="button" className={s.focus.view === 'inside' ? 'on' : ''} onClick={() => goRoom(s.focus.room, 'inside')}>Inside</button>
              <button type="button" onClick={() => goRoom(null, 'overview')}>Exit</button>
            </div>
          )}
          {s.mode === 'mep' && (
            <div className="seg">
              {([['electrical', 'Electrical'], ['plumbing', 'Plumbing'], ['all', 'Both']] as const).map(([v, l]) => (
                <button key={v} type="button" className={s.mepLayer === v ? 'on' : ''} onClick={() => s.set({ mepLayer: v })}>{l}</button>
              ))}
            </div>
          )}
          <label className="tog opt"><input type="checkbox" checked={s.cutWalls} onChange={(e) => s.set({ cutWalls: e.target.checked })} /> Cut walls</label>
          <label className="tog opt"><input type="checkbox" checked={s.showLabels} onChange={(e) => s.set({ showLabels: e.target.checked })} /> Labels</label>
          <label className="tog opt"><input type="checkbox" checked={s.showFurniture} onChange={(e) => s.set({ showFurniture: e.target.checked })} /> Furniture</label>
          <label className="tog sun opt">☀ {String(Math.floor(s.sunHour)).padStart(2, '0')}:{s.sunHour % 1 ? '30' : '00'}
            <input type="range" min={6} max={18} step={0.5} value={s.sunHour} onChange={(e) => s.set({ sunHour: +e.target.value })} />
          </label>
        </div>

        {sel && (
          <div className="card room-card">
            <button type="button" className="x" onClick={() => s.set({ selectedRoom: null })}>×</button>
            <b>{sel.name}</b>
            <small>{sel.floor === 0 ? 'Ground floor' : `Floor ${sel.floor}`} · {sel.zone} zone · {roomArea(sel).toFixed(0)} sqft</small>
            <p>{ROOM_TIPS[sel.type]}</p>
            {(() => {
              const re = d.elec.rooms.find((r) => r.id === sel.id);
              return re ? <small className="elec-line">⚡ {re.lights} lights · {re.fans} fans · {re.sockets} sockets · {re.power} power · {re.ac} AC · {(re.watt / 1000).toFixed(2)} kW · feeder {re.feederM.toFixed(1)} m</small> : null;
            })()}
            <div className="card-actions">
              <button type="button" onClick={() => goRoom(sel.id, 'top', { mode: 'design' })}>Top view</button>
              <button type="button" onClick={() => goRoom(sel.id, 'inside', { mode: 'design' })}>Walk inside</button>
              <button type="button" onClick={() => goRoom(sel.id, 'top', { mode: 'mep', mepLayer: 'electrical' })}>Wiring</button>
            </div>
          </div>
        )}

        {m.warnings.length > 0 && (
          <details className="card warnings">
            <summary>⚠ {m.warnings.length} design note{m.warnings.length > 1 ? 's' : ''}</summary>
            <ul>{m.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          </details>
        )}

        {s.mode === 'mep' && (
          <div className="card legend">
            {s.mepLayer !== 'plumbing' && (
              <>
                <span><i className="dot wl" />Light / fan circuit</span><span><i className="dot ws" />6A socket</span><span><i className="dot wp" />16A power</span>
                <span><i className="dot wa" />AC (4 sqmm)</span><span><i className="dot wf" />Room feeder → DB</span><span><i className="dot wr" />Sub-main riser</span>
                <span><i className="dot sb" />Switchboard</span>
              </>
            )}
            {s.mepLayer !== 'electrical' && (
              <>
                <span><i className="dot supply" />Cold water</span><span><i className="dot hot" />Hot water</span><span><i className="dot drain" />Drainage</span><span><i className="dot pumpline" />Pump line</span>
              </>
            )}
          </div>
        )}
        {s.mode === 'structure' && (
          <div className="card legend">
            <span><i className="dot col" />Columns</span><span><i className="dot pb" />Plinth beam</span><span><i className="dot fb" />Floor beam</span><span><i className="dot ft" />Footing + PCC</span>
          </div>
        )}
      </main>

      <PrintQuote />
    </div>
  );

  function PrintQuote() {
    const b = s.business;
    return (
      <div className="print-only">
        <h1>Quotation — {b.quoteNo}</h1>
        <p>Client: {b.clientName} · Date: {new Date().toLocaleDateString('en-IN')}</p>
        <p>
          {m.plot.cents.toFixed(2)} cent ({fmt(m.plot.areaSqft)} sqft) · {m.plot.facing} facing · {m.floors.length === 1 ? 'G' : `G+${m.floors.length - 1}`} ·
          {' '}{m.bedrooms} BHK · Built-up {fmt(m.builtUpSqft)} sqft · Vastu score {d.vastu.score}%
        </p>
        <table>
          <thead><tr><th>Work package</th><th>Amount (₹)</th></tr></thead>
          <tbody>
            {d.cost.groups.map((g) => <tr key={g.name}><td>{g.name}</td><td>{inr(g.total)}</td></tr>)}
            <tr><td>Contingency</td><td>{inr(d.cost.contingency)}</td></tr>
            <tr><td>Overheads & profit</td><td>{inr(d.cost.margin)}</td></tr>
            <tr><td>GST @ {b.gst}%</td><td>{inr(d.cost.gst)}</td></tr>
            <tr><th>Total</th><th>{inr(d.cost.grand)}</th></tr>
          </tbody>
        </table>
        <h3>Payment schedule</h3>
        <table>
          <tbody>{d.cost.schedule.map((x) => <tr key={x.stage}><td>{x.stage}</td><td>{x.pct.toFixed(1)}%</td><td>{inr(x.amount)}</td></tr>)}</tbody>
        </table>
        <p className="fine">Indicative estimate based on prevailing market rates. Structural design subject to engineer approval. Rates valid 30 days.</p>
      </div>
    );
  }
}
