# Vastu Home 3D

A Next.js + Three.js simulator for builders. You enter a plot size and facing, and it takes you from plot to Vastu layout, structure, MEP, BOQ and finally a quotation.

## Run

```powershell
cd D:\projects\vimal\Builders\vastu-home-3d
npm install
npm run dev
```

Open http://localhost:3000

## What it does

| Area | Details |
|---|---|
| Plot | Area in **cents** (1, 1.5, 1.75, 2 … 6) or **sq ft**. Frontage is automatic or set by you. Facing can be **East / North / West / South**. Floors can be G to G+3. Setbacks are set automatically by plot size, or you enter them. |
| Vastu layout | The footprint is split into a 3×3 Vastu grid by compass zone, with a separate plan for each facing: kitchen SE, master bedroom SW, pooja NE (carved out of the NE corner), toilets kept out of NE/SW/centre, staircase in S/W, and the Brahmasthan left open. The main door sits in the auspicious pada for that facing. A score panel lists every rule. |
| 3D | Walls with door and window openings, sunshades, a dog-leg staircase, slabs, roof, mumty and parapet. Also shown: the compound wall and gate, the road, the sump (NE), the septic tank (NW) and the overhead tank (SW). You can cut away floor by floor, and a sun-time slider moves the sun from east to west. |
| Interiors | Market options: vitrified, GVT, granite, Italian marble, laminate and Athangudi flooring; paint grade and colours; modular kitchen layout (straight / L / U / parallel), shutter finish and countertop; furniture style; false ceiling (including cove LED); main door; window type; lighting colour. Each change shows in 3D straight away and re-prices the BOQ. |
| Structure | RCC frame with columns on the grid lines and none in the Brahmasthan. Footings are sized from tributary load and soil SBC. Also: plinth and floor beams, slabs, concrete and steel quantities, and thumb-rule reinforcement. |
| MEP | **Electrical:** points per room, circuits, MCBs, wire length by gauge, conduit, connected and sanctioned load, and whether 1-phase or 3-phase is needed. **Plumbing:** OHT and sump sized at 135 L/person/day, CPVC/SWR runs, fixtures and chambers. Pipes and wiring are drawn in 3D. |
| Cost / BOQ | 12 work packages, each with qty × rate. All market rates can be edited. Also gives a material take-off (cement bags, steel tonnes, sand, aggregate, bricks, tiles, paint). |
| Business | Margin, contingency and GST; a profit simulation; a stage-wise payment schedule and timeline; a client EMI calculator; a comparison of 1 to 6 cent plots; and a printable quotation (Print → Save as PDF). |

## Code map

- `lib/layout.ts` – plot → footprint → Vastu tables → rooms → walls, doors and windows
- `lib/structure.ts` – columns, beams, footings, slabs and quantities
- `lib/mep.ts` – electrical and plumbing take-off
- `lib/cost.ts` – BOQ, business numbers, size comparison (`designFor(inputs)` runs the full pipeline)
- `lib/vastu.ts` – compliance checks
- `lib/catalog.ts` – interior options and default rates (2026 indicative, INR)
- `components/three/*` – the R3F scene: house, furniture, site, structure and MEP overlays
- `components/Panels.tsx` – sidebar panels

> The structural sizes, setbacks and rates are indicative, for estimating and client presentation only. Final drawings need a licensed engineer and approval under local bye-laws (KPBR/KMBR/municipal).

## Live demo & deployment

Live: https://vimalsnama5-byte.github.io/vastu-home-3d/

Every push to `main` builds a static export (`output: 'export'`) and deploys it to GitHub Pages via
`.github/workflows/deploy.yml`. The workflow sets `BASE_PATH=/<repo-name>`; locally it is empty, so `npm run dev` works as before.

## BHK modes

Plot & Vastu → **Bedrooms (BHK)**: `Auto` fits as many bedrooms as the plot allows (plan variants A/B/C apply).
`1 BHK` and `2 BHK` build compact Vastu plans where **every bedroom has its own attached bathroom**
(5'×8', 4.5'×7' or 4'×6', sized to the room). The grid bands are sized from what each room needs, so small plots still get usable bedrooms.
With G+1 or more, each floor becomes a separate rental unit with its own kitchen and a shared stair.
Comfortable from about 1.5 cent (1 BHK) and 2 cent (2 BHK); below that the app warns and turns undersized rooms into Study / Store.
