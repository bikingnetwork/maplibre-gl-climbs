import {AttributionControl, Map, NavigationControl} from 'maplibre-gl';
import {Climbs, parseTrack} from 'maplibre-gl-climbs';

const map = new Map({container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty', center: [11.82, 46.52], zoom: 11, maxPitch: 75, attributionControl: false});
const phone = matchMedia('(max-width:600px)').matches;
map.addControl(new NavigationControl({visualizePitch: true}), 'top-right');
map.addControl(new AttributionControl({compact: phone}), phone ? 'top-left' : 'bottom-right');
let climbs;

function show(text, name) {
	if (climbs) { map.removeControl(climbs); }
	climbs = new Climbs(text, {name});
	map.addControl(climbs);
	climbs.fit();
}

const relief = document.getElementById('relief');
relief.addEventListener('click', () => {
	const on = relief.getAttribute('aria-pressed') !== 'true';
	relief.setAttribute('aria-pressed', on);
	const relief3d = {type: 'raster-dem', tiles: ['https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'], encoding: 'terrarium', tileSize: 512, maxzoom: 12, attribution: '<a href="https://mapterhorn.com/attribution">Mapterhorn</a>'};
	// the hills are drawn and shaded from two copies of one source, as MapLibre advises
	for (const id of ['relief', 'shade']) { if (!map.getSource(id)) { map.addSource(id, relief3d); } }
	if (!map.getLayer('shade')) { map.addLayer({id: 'shade', type: 'hillshade', source: 'shade', paint: {'hillshade-exaggeration': 0.3, 'hillshade-shadow-color': '#3d4a3f'}}, map.getStyle().layers.find(l => l.type === 'symbol' || l.id.startsWith('climbs-')).id); }
	map.setLayoutProperty('shade', 'visibility', on ? 'visible' : 'none');
	map.setTerrain(on ? {source: 'relief', exaggeration: 1.2} : null);
	map.easeTo({pitch: on ? 52 : 0, duration: 900});
});

const passes = {'sella-ronda': ['Passo Gardena', 'Passo Sella', 'Passo Pordoi', 'Passo Campolongo'], 'mont-ventoux': ['Mont Ventoux from Bédoin'], 'alpe-dhuez': ["Alpe d'Huez"]};
const note = document.getElementById('note'), routes = [...document.querySelectorAll('[data-route]')];

async function open(route) {
	const text = await (await fetch(`demo/tracks/${route}.gpx`)).text();
	routes.forEach(b => b.setAttribute('aria-pressed', b.dataset.route === route));
	note.textContent = '';
	show(text, climb => passes[route][climb.index]);
}

async function openFile(file) {
	if (!file) { return; }
	const text = await file.text(), points = parseTrack(text);
	if (points.length < 2) { note.textContent = `There is no track in ${file.name}. Choose a GPX or TCX file.`; return; }
	routes.forEach(b => b.setAttribute('aria-pressed', false));
	note.textContent = '';
	show(text);
}

routes.forEach(b => b.addEventListener('click', () => open(b.dataset.route)));
document.getElementById('file').addEventListener('change', e => { openFile(e.target.files[0]); e.target.value = ''; });
const box = document.getElementById('map');
for (const type of ['dragover', 'dragleave', 'drop']) {
	addEventListener(type, e => {
		e.preventDefault();
		box.classList.toggle('drop', type === 'dragover');
		if (type === 'drop') { openFile(e.dataTransfer.files[0]); }
	});
}

map.once('load', () => { relief.disabled = false; open('sella-ronda'); });
