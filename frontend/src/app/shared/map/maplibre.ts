import { setWorkerUrl } from 'maplibre-gl';

export { Map as MapLibreMap } from 'maplibre-gl';

// Angular bundles MapLibre separately from its worker. Use the asset copied by the build.
export function configureMapLibre(baseUrl: string): void {
  setWorkerUrl(new URL('assets/maplibre/maplibre-gl-worker.mjs', baseUrl).href);
}
