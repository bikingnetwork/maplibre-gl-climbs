import {Evented, Marker} from 'maplibre-gl';
import {Track} from './track.js';
import {COLORS, LABELS, Panel, colorOf, describe, paddingFor, withDefaults} from './panel.js';

export {findClimbs, parseTrack} from './find.js';

const POSITIONS = {topleft: 'top-left', topright: 'top-right', bottomleft: 'bottom-left', bottomright: 'bottom-right'};
const lngLats = points => points.map(p => [p.lon, p.lat]);
const feature = (points, properties = {}) => ({type: 'Feature', properties, geometry: {type: 'LineString', coordinates: lngLats(points)}});
let count = 0;

/** A control that finds the climbs of a track, colours them by gradient and shows their profiles in a panel. */
export class Climbs extends Evented {
	static COLORS = COLORS;
	static LABELS = LABELS;

	constructor(track, options) {
		super();
		this.options = withDefaults(options);
		this._id = `climbs-${++count}`;
		this._selected = null;
		this._badges = [];
		if (this.options.panel) {
			this._panel = new Panel(this.options, {onSelect: i => this.select(i), onMove: km => this._move(km, true)});
		}
		this._container = document.createElement('div');
		this._container.className = 'maplibregl-ctrl';
		if (this._panel) { this._container.append(this._panel.element); }
		this._draw = this._draw.bind(this);
		this._over = this._over.bind(this);
		this._out = this._out.bind(this);
		this._click = this._click.bind(this);
		this.setTrack(track);
	}

	getDefaultPosition() {
		return POSITIONS[this.options.position] ?? this.options.position;
	}

	onAdd(map) {
		this._map = map;
		// a new style drops all sources and layers, so they are put back after each one
		map.on('styledata', this._draw);
		map.on('mousemove', this._layer('hit'), this._over);
		map.on('mouseleave', this._layer('hit'), this._out);
		map.on('click', this._layer('hit'), this._click);
		this._draw();
		this._addBadges();
		return this._container;
	}

	onRemove() {
		const map = this._map;
		this._move(null);
		map.off('styledata', this._draw);
		map.off('mousemove', this._layer('hit'), this._over);
		map.off('mouseleave', this._layer('hit'), this._out);
		map.off('click', this._layer('hit'), this._click);
		for (const {id} of this._layers()) { if (map.getLayer(id)) { map.removeLayer(id); } }
		if (map.getSource(this._id)) { map.removeSource(this._id); }
		this._removeBadges();
		this._container.remove();
		this._map = undefined;
	}

	/** Replaces the track. */
	setTrack(track) {
		this._move(null);
		this._track = new Track(track, this.options, true);
		this._selected = null;
		this._data = this._features();
		this._panel?.setTrack(this._track);
		if (this._map) {
			this._map.getSource(this._id)?.setData(this._data);
			this._style();
			this._addBadges();
		}
		this.fire('climbsfound', {climbs: this.getClimbs()});
		return this;
	}

	getClimbs() {
		return this._track.climbs;
	}

	/** `[west, south, east, north]` of the whole route. */
	getBounds(points = this._track.points) {
		const box = [Infinity, Infinity, -Infinity, -Infinity];
		for (const {lat, lon} of points) {
			box[0] = Math.min(box[0], lon); box[1] = Math.min(box[1], lat);
			box[2] = Math.max(box[2], lon); box[3] = Math.max(box[3], lat);
		}
		return box;
	}

	/** Chooses a climb by its number from 0 and moves the map to it; `null` goes back to the whole route. */
	select(index) {
		const climb = index === null ? null : this._track.climbs[index];
		if (climb === undefined) { return this; }
		this._move(null);
		this._selected = index;
		this._style();
		this._panel?.show(index);
		if (this.options.fit) { this.fit(); }
		this.fire('climbselect', {climb});
		return this;
	}

	/** Moves the map to the chosen climb, or to the whole route, clear of the panel. */
	fit() {
		const map = this._map, climb = this._track.climbs[this._selected];
		if (!map || !this._track.points.length) { return this; }
		map.fitBounds(this.getBounds(climb ? this._track.slice(climb.startKm, climb.endKm) : undefined), {
			padding: paddingFor(map.getContainer(), this._panel?.element), pitch: map.getPitch(), bearing: map.getBearing(), duration: 900
		});
		return this;
	}

	_layer(name) {
		return `${this._id}-${name}`;
	}

	_features() {
		const {points, climbs} = this._track;
		return {type: 'FeatureCollection', features: points.length < 2 ? [] : [
			feature(points, {kind: 'track'}),
			...climbs.flatMap(c => c.sections.map(s => feature(this._track.slice(s.startKm, s.endKm), {kind: 'climb', climb: c.index, color: colorOf(s.grade, this.options.colors)})))
		]};
	}

	_layers() {
		const {trackColor, weight} = this.options, round = {'line-join': 'round', 'line-cap': 'round'};
		const line = (name, kind, layout, paint) => ({id: this._layer(name), type: 'line', source: this._id, filter: ['==', ['get', 'kind'], kind], layout, paint});
		return [
			line('casing', 'track', round, {'line-color': '#fff', 'line-width': weight + 3, 'line-opacity': 0.9}),
			line('track', 'track', round, {'line-color': trackColor, 'line-width': weight}),
			line('climb', 'climb', {'line-join': 'round'}, {'line-color': ['get', 'color'], 'line-width': this._width()}),
			line('hit', 'climb', round, {'line-color': '#000', 'line-opacity': 0, 'line-width': weight + 14})
		];
	}

	_width() {
		return ['case', ['==', ['get', 'climb'], this._selected ?? -1], this.options.weight + 3, this.options.weight + 1];
	}

	_draw() {
		const map = this._map;
		if (map.getSource(this._id) || !map.style?._loaded) { return; }
		map.addSource(this._id, {type: 'geojson', data: this._data});
		for (const layer of this._layers()) { map.addLayer(layer, map.getLayer(this.options.beforeId) ? this.options.beforeId : undefined); }
	}

	_style() {
		if (this._map?.getLayer(this._layer('climb'))) { this._map.setPaintProperty(this._layer('climb'), 'line-width', this._width()); }
		this._badges.forEach((badge, i) => {
			badge.getElement().classList.toggle('climbs-chosen', i === this._selected);
			badge.getElement().style.zIndex = i === this._selected ? 2 : 1;
		});
	}

	_addBadges() {
		this._removeBadges();
		this._badges = this._track.climbs.map(climb => {
			const element = document.createElement('button'), {lat, lon} = this._track.pointAt(climb.endKm);
			element.type = 'button';
			element.className = 'climbs-badge';
			element.textContent = climb.index + 1;
			element.title = describe(climb, this.options);
			element.addEventListener('click', e => { e.stopPropagation(); this.select(climb.index); });
			const badge = new Marker({element}).setLngLat([lon, lat]).addTo(this._map);
			element.setAttribute('aria-label', element.title);
			return badge;
		});
	}

	_removeBadges() {
		for (const badge of this._badges) { badge.remove(); }
		this._badges = [];
	}

	_climbAt(e) {
		const found = e.features?.map(f => f.properties.climb) ?? [];
		return found.includes(this._selected) ? this._selected : found[0];
	}

	_over(e) {
		this._map.getCanvas().style.cursor = 'pointer';
		if (this._climbAt(e) === this._selected) { this._move(this._track.nearestKm(this._track.climbs[this._selected], e.lngLat), true); }
	}

	_out() {
		this._map.getCanvas().style.cursor = '';
		this._move(null, true);
	}

	_click(e) {
		const climb = this._climbAt(e);
		if (climb !== undefined && climb !== this._selected) { this.select(climb); }
	}

	/** Shows the same place on the map and on the profile. */
	_move(km, tell) {
		if (km === null) {
			this._here?.remove();
			this._here = null;
		} else if (this._map) {
			const {lat, lon} = this._track.pointAt(km);
			if (!this._here) {
				const element = document.createElement('div');
				element.className = 'climbs-here';
				this._here = new Marker({element}).setLngLat([lon, lat]).addTo(this._map);
				element.style.zIndex = 3;
				element.removeAttribute('role');
				element.removeAttribute('aria-label');
				element.removeAttribute('tabindex');
			}
			this._here.setLngLat([lon, lat]);
		}
		if (!tell) { return; }
		this._panel?.move(km);
		this.fire('climbmove', {km, climb: this._track.climbs[this._selected] ?? null});
	}
}
