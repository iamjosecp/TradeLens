import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import { ThemeService } from '../../../../core/services/theme.service';
import type { TradeAggregate } from '../../../trade/models/trade-aggregate';
import { TradeFlowMap, buildRelationshipFeatures } from './trade-flow-map';

const mapMocks = vi.hoisted(() => {
  const source = { setData: vi.fn((_data: unknown) => undefined) };
  const map = {
    easeTo: vi.fn(), getSource: vi.fn(() => source), getStyle: vi.fn(() => ({ layers: [{ id: 'country-fill' }] })),
    on: vi.fn((_event: string, _layerOrHandler: unknown, _handler?: unknown) => undefined),
    remove: vi.fn(), resize: vi.fn(), setPaintProperty: vi.fn(), zoomIn: vi.fn(), zoomOut: vi.fn(),
  };
  const Map = vi.fn(class MockMap { constructor(_options: unknown) { Object.assign(this, map); } });
  return { map, source, Map, setWorkerUrl: vi.fn() };
});

vi.mock('maplibre-gl', () => ({ Map: mapMocks.Map, setWorkerUrl: mapMocks.setWorkerUrl }));

const row = (reporterId: string, partnerId: string): TradeAggregate => ({
  groupBy: 'RELATIONSHIP', datasetCode: 'DS-045409', frequency: 'A', flow: 'EXPORT', indicator: 'TRADE_VALUE',
  reporterId, partnerId, productId: null, period: null, value: 250, observationCount: 1,
});

describe('TradeFlowMap', () => {
  let originalTheme: string | null;
  beforeEach(async () => {
    originalTheme = document.documentElement.getAttribute('data-theme');
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      getExtension: vi.fn(() => ({ loseContext: vi.fn() })),
    } as unknown as WebGL2RenderingContext);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({
      type: 'FeatureCollection', features: [
        { type: 'Feature', properties: { isoA2: 'FR', name: 'France', labelX: 2.5, labelY: 46.5 }, geometry: { type: 'Polygon', coordinates: [] } },
        { type: 'Feature', properties: { isoA2: 'DE', name: 'Germany', labelX: 10.4, labelY: 51.1 }, geometry: { type: 'Polygon', coordinates: [] } },
      ],
    }) }));
    mapMocks.Map.mockClear();
    mapMocks.map.on.mockReset();
    mapMocks.map.getSource.mockReturnValue(mapMocks.source);
    mapMocks.source.setData.mockReset();
    mapMocks.map.remove.mockReset();
    mapMocks.map.setPaintProperty.mockReset();
    await TestBed.configureTestingModule({
      imports: [TradeFlowMap, TranslocoTestingModule.forRoot({
        langs: { en: english, es: spanish }, preloadLangs: true,
        translocoConfig: { availableLangs: ['en', 'es'], defaultLang: 'en', fallbackLang: 'en', reRenderOnLangChange: true },
      })],
    }).compileComponents();
  });
  afterEach(() => {
    if (originalTheme === null) document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', originalTheme);
    vi.restoreAllMocks(); vi.unstubAllGlobals();
  });

  it('creates a mercator map from local geography and shows a graceful WebGL fallback', () => {
    const fixture = TestBed.createComponent(TradeFlowMap);
    fixture.detectChanges();
    expect(mapMocks.Map).toHaveBeenCalledOnce();
    expect(mapMocks.setWorkerUrl).toHaveBeenCalledWith(
      new URL('assets/maplibre/maplibre-gl-worker.mjs', document.baseURI).href,
    );
    const options = mapMocks.Map.mock.calls[0]?.[0] as { style: { sources: Record<string, { data: unknown }>; layers: readonly { id: string }[] } };
    expect(options.style.sources['countries']?.data).toBe('/geodata/world-countries.geojson');
    expect(options.style.layers.map((layer) => layer.id)).toContain('trade-relationships');
    expect(options.style.layers.map((layer) => layer.id)).not.toContain('globe');
    expect(fixture.nativeElement.textContent).toContain('Natural Earth');
    fixture.destroy();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const fallback = TestBed.createComponent(TradeFlowMap);
    fallback.detectChanges();
    expect(fallback.nativeElement.querySelector('[role="status"]')?.textContent).toContain('cannot display');
    fallback.destroy();
  });

  it('draws known country relationships, excludes aggregates without map codes, and reports limits', async () => {
    const fixture = TestBed.createComponent(TradeFlowMap);
    fixture.componentRef.setInput('response', { content: [row('FR', 'DE'), row('FR', 'WORLD')], truncated: true, limit: 500 });
    fixture.detectChanges();
    const onStyleLoad = mapMocks.map.on.mock.calls.find(([event]) => event === 'style.load')?.[1] as () => void;
    onStyleLoad();
    expect(mapMocks.map.setPaintProperty).toHaveBeenCalledWith(
      'country-fill', 'fill-color', '#263d64',
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    const data = mapMocks.source.setData.mock.calls.at(-1)?.[0] as { features: readonly { properties: { reporterId: string; partnerId: string } }[] };
    expect(data.features).toHaveLength(1);
    expect(data.features[0]?.properties).toEqual({ reporterId: 'FR', partnerId: 'DE' });
    expect(mapMocks.map.setPaintProperty).toHaveBeenCalledWith('country-fill', 'fill-color', [
      'match', ['upcase', ['to-string', ['get', 'isoA2']]], ['FR', 'DE'], '#183441', '#263d64',
    ]);
    expect(fixture.nativeElement.textContent).toContain('first 500 relationships');
    expect(fixture.nativeElement.textContent).toContain('1 relationship(s) use geographic codes');
    fixture.destroy();
  });

  it('applies the selected theme and disposes MapLibre on destroy', () => {
    const fixture = TestBed.createComponent(TradeFlowMap);
    fixture.detectChanges();
    const onStyleLoad = mapMocks.map.on.mock.calls.find(([event]) => event === 'style.load')?.[1] as () => void;
    onStyleLoad();
    TestBed.inject(ThemeService).setTheme('dark');
    fixture.detectChanges();
    expect(mapMocks.map.setPaintProperty).toHaveBeenLastCalledWith('trade-relationships', 'line-color', '#64d8cf');
    fixture.destroy();
    expect(mapMocks.map.remove).toHaveBeenCalledOnce();
  });

  it('creates bounded curved links only for distinct known countries', () => {
    const result = buildRelationshipFeatures([row('FR', 'DE'), row('FR', 'FR'), row('FR', 'EU27')], new Map([
      ['FR', [2.5, 46.5]], ['DE', [10.4, 51.1]],
    ]));
    expect(result.data.features).toHaveLength(1);
    expect(result.data.features[0]?.geometry.coordinates.length).toBe(13);
    expect(result.unmapped).toBe(1);
  });
});
