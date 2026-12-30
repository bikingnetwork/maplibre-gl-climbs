# maplibre-gl-climbs

Finds the climbs in a track, colours them by gradient on a MapLibre map and shows the profile of each one.

![Four climbs of the Sella Ronda on a MapLibre map, with the list of climbs in a card](demo/preview.png)

**[Open the demo](https://bikingnetwork.github.io/maplibre-gl-climbs/)**, also with a GPX file of your own.

- Give it a whole ride. It finds where each climb begins and ends, how long and how steep it is.
- The climb is coloured in even sections, and the card shows the same sections with the same numbers.
- Move along the profile, or along the climb on the map: a mark moves on both and says how far the top is and how many metres are left.
- Works without a server, a key or an account. No dependencies besides MapLibre.
- Works with a keyboard, a screen reader and touch. Metric or imperial, and every text can be translated.

The line lies on 3D terrain and stays when the style of the map changes.

## Requirements

MapLibre GL JS 5 or 6, any current browser, desktop or phone.

## Install

```
npm install maplibre-gl github:bikingnetwork/maplibre-gl-climbs
```

## Use

```js
import {Map} from 'maplibre-gl';
import {Climbs} from 'maplibre-gl-climbs';
import 'maplibre-gl/dist/maplibre-gl.css';
import 'maplibre-gl-climbs/style.css';

const climbs = new Climbs(await (await fetch('ride.gpx')).text());
const map = new Map({container: 'map', style, bounds: climbs.getBounds()});
map.addControl(climbs);
```

With plain scripts and MapLibre 5, load [`dist/maplibre-gl-climbs-global.js`](https://cdn.jsdelivr.net/gh/bikingnetwork/maplibre-gl-climbs@main/dist/maplibre-gl-climbs-global.js) and [`dist/maplibre-gl-climbs.css`](https://cdn.jsdelivr.net/gh/bikingnetwork/maplibre-gl-climbs@main/dist/maplibre-gl-climbs.css) after MapLibre and use `new maplibregl.Climbs(track)`.

The track can be the text of a GPX or TCX file, GeoJSON with heights, or an array of points: `[lng, lat, height]` or `{lng, lat, ele}`. Heights are needed: a track without them is drawn, but it has no climbs.

## Options

`new Climbs(track, options)`

| Option | Default | What it does |
|---|---|---|
| `name` | | `climb => string`, the name of a climb. Without it climbs are "Climb 1", "Climb 2" |
| `panel` | `true` | The card with the list and the profiles. `false` leaves only the map layer |
| `position` | `'bottomleft'` | Corner of the map: `topleft`, `topright`, `bottomleft`, `bottomright` |
| `collapsed` | `false` | Start with the card folded |
| `fit` | `true` | Move the map to the climb that is chosen |
| `units` | `'metric'` | or `'imperial'` |
| `locale` | browser | How numbers are written, for example `'de'` |
| `labels` | English | Texts of the card, see `Climbs.LABELS`. Give only those you change |
| `colors` | `Climbs.COLORS` | `[[-Infinity, '#f2c230'], [4, '#f28c1e'], …]`: from this gradient on, this colour (`#rrggbb`) |
| `trackColor` | `'#3b6fd8'` | Colour of the rest of the track |
| `weight` | `5` | Width of the track, px |
| `beforeId` | | Put the lines under this layer of the style, for example under its labels |
| `minGainM` | `50` | Smallest climb, metres of height |
| `minLengthKm` | `0.5` | Shortest climb |
| `minGrade` | `3` | Lowest average gradient, percent |
| `baseGrade` | `2` | Road flatter than this is trimmed from the ends of a climb |
| `toleranceM` | `30` | How deep a dip may be before it splits a climb in two |

## Methods

| Method | What it does |
|---|---|
| `getClimbs()` | The climbs: `startKm`, `endKm`, `lengthKm`, `gainM`, `startEleM`, `topEleM`, `avgGrade`, `maxGrade` (steepest 500 m), `category`, `sections` |
| `select(index)` | Chooses a climb, from 0. `null` goes back to the whole route |
| `setTrack(track)` | Shows another track |
| `fit()` | Moves the map to the chosen climb or the whole route, clear of the card |
| `getBounds()` | Bounds of the whole route |

## Events

| Event | Data |
|---|---|
| `climbselect` | `climb`, or `null` when the list is shown |
| `climbmove` | `km` from the start of the track and `climb`, while the mark moves; `km` is `null` when it leaves |
| `climbsfound` | `climbs`, after `setTrack()` |

```js
climbs.on('climbselect', ({climb}) => console.log(climb?.lengthKm));
```

## Only the numbers

`findClimbs(points)` and `parseTrack(text)` are exported too, for a list or a table without a map.

## How climbs are found

Heights are put on an even 50 m grid and averaged over 300 m, which takes out the noise of a recorder. A climb is a rise that stays steeper than `baseGrade`; its foot and top are the lowest and the highest point against that slope, so a flat run-in is not counted. The category (HC, 1 to 4) comes from length in metres times average gradient, a common convention and not an official one: races set their own.

Bridges and tunnels are a known weak spot. When the heights of a file come from a terrain model, the road seems to climb over the hill above a tunnel.

## Develop

`npm install`, `npm test`, `npm run build`. There is a twin for Leaflet with the same options: [leaflet-climbs](https://github.com/bikingnetwork/leaflet-climbs).

## Licence

MIT. Made by [Biking Network](https://biking.network). The demo tracks: roads © OpenStreetMap contributors (ODbL), heights Mapterhorn.
