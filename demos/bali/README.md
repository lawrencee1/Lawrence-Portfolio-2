# Keliling: ride a bike around Ubud

*Keliling* is Indonesian for "going around". A browser ride through the real centre of Ubud, Bali: real streets, building footprints,
ground heights, rivers and place names from open map data, with Balinese buildings, temples, trees, traffic and sound made in code.
Plain ES modules and vendored three.js 0.188. **No build step, no downloads of models, pictures or sounds**: everything is drawn or synthesised by the code.

## Files

| Path | What |
|---|---|
| `src/world.js` | the map: ground height, land class, roads, rivers, buildings, sites. Read its comments first. |
| `src/mesh.js` | `Out` and `Mesh`: what tile layers write into (boxes, roofs, lathes, strips, props, colliders, lamps) |
| `src/tiles.js`, `src/tile.worker.js` | streams tiles around the camera; layers run in a worker |
| `src/registry.js` | looks up materials (`mats/*.js`) and props (`props/*.js`) by name |
| `src/uniforms.js` | shared shader values (`U`) and `patch()` to extend standard materials |
| `src/lib/kit.js` | Balinese building kit; `src/lib/tex.js` draws textures in code |
| `src/layers/*.js` | what goes on a tile: ground, water, fields, buildings, street, temples, landmarks, flora |
| `src/main.js` | start-up, frame loop, `ctx` (shared state), address options |
| `tools/` | data pipeline (`pull_*.py`, `build_data.py`), `map.py` overhead maps, `shot.mjs` pictures; `dev.html` contact sheet |

## Conventions

- Metres. `x` east, `y` up, `z` south, so north is `-z`. Origin: the Ubud Palace crossroads. World: x -2048..1536, z -2048..2560.
- Headings and `rot`: the front faces `(sin rot, cos rot)`. 0 = south, π/2 = east, π = north, -π/2 = west.
- `W.heightAt` is exactly the ground you see up close. `W.surfaceAt` also knows bridge decks. Indonesia **drives on the left**.
- Colours are sRGB hex as in CSS. Mesh UVs are in metres.
- Everything is repeatable: use `rng(seed)`, `hash2(x,z)`, `noise2(x,z)`, never `Math.random()` in layers.

### Tile layers (run in a worker: no three.js, no DOM)

`export function build(tile, W, out, opts)`; `tile = {x0,z0,x1,z1,size,lod}`, `opts.q` = quality.
lod 0 = 128 m tiles close to the rider (full detail). lod 1 = 256 m tiles to about 500 m (simple shapes). lod 2 = 512 m tiles, everything else (silhouettes only, must be very light: 63 of them cover the map).
Each thing belongs to exactly one tile: decide by its centre (`x>=x0 && x<x1 && z>=z0 && z<z1`). It may stick out over the edge.
Sites (`W.sites`, `W.siteAt`) are cleared of ordinary buildings and flattened; temples and landmarks are built there.

### Budgets at quality "medium" (the whole view: under 2 million triangles, under 600 draw calls)

| Layer | lod 0, per dense tile | lod 1, per tile | lod 2, per tile |
|---|---|---|---|
| buildings | 60k tris, 6 materials | 20k, 2 materials | 6k, 1 or 2 materials |
| street | 25k + props | 1k | nothing |
| flora | 700 props (60 to 600 tris each) | 500 props under 40 tris | 250 props under 12 tris |
| ground, water, fields | 15k | 4k | 2.5k |
| a hero landmark | 60k total | 5k | 300 |

Building a dense lod 0 tile should take under 150 ms for all layers together.

## Address options

`?at=x,z,heading` start there, `?cam=x,y,z,tx,ty,tz`, `?hour=17.5`, `?rain=0.7`, `?q=low|medium|high`, `?only=ground,flora` (layers), `?mods=sky,rider` (modules).

## Data and credits

Map data © OpenStreetMap contributors (ODbL) and Overture Maps Foundation, with Google Open Buildings and Microsoft building footprints. Heights: AWS Terrain Tiles (NASA SRTM and others).
Rebuild: `python tools/pull_overture.py raw buildings building` (and the other layers named in that file), `python tools/pull_dem.py raw`, `python tools/build_data.py raw data`.
three.js: MIT, licence in `vendor/`.
