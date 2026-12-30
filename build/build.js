import {build} from 'esbuild';
import {copyFile} from 'node:fs/promises';

// a module for bundlers and import maps, and a script that adds the class to the global maplibregl
await build({entryPoints: ['src/maplibre-gl-climbs.js'], bundle: true, format: 'esm', external: ['maplibre-gl'], outfile: 'dist/maplibre-gl-climbs.js'});
await build({
	entryPoints: ['build/global.js'], bundle: true, format: 'iife', minify: true, target: 'es2022', outfile: 'dist/maplibre-gl-climbs-global.js',
	plugins: [{name: 'global', setup(b) {
		b.onResolve({filter: /^maplibre-gl$/}, () => ({path: 'maplibregl', namespace: 'global'}));
		b.onLoad({filter: /.*/, namespace: 'global'}, () => ({contents: 'module.exports = window.maplibregl', loader: 'js'}));
	}}]
});
await copyFile('src/maplibre-gl-climbs.css', 'dist/maplibre-gl-climbs.css');
