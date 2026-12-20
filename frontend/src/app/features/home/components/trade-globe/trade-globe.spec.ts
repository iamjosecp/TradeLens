import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import { ThemeService } from '../../../../core/services/theme.service';
import type { TradeObservation } from '../../../trade/models/trade-observation';
import type { TradeAggregate } from '../../../trade/models/trade-aggregate';
import { firstCompatibleRelationshipSeries, TradeGlobe } from './trade-globe';

const mapMocks = vi.hoisted(() => {
  const map = {
    easeTo: vi.fn(),
    getSource: vi.fn(() => ({ setData: vi.fn((_data: unknown) => undefined) })),
    getStyle: vi.fn(() => ({
      layers: [{ id: 'country-fill' }, { id: 'country-borders' }, { id: 'trade-relationships' }],
    })),
    on: vi.fn((_event: string, _handler: (...args: unknown[]) => void) => undefined),
    remove: vi.fn(),
    resize: vi.fn(),
    setPaintProperty: vi.fn(),
    setProjection: vi.fn(),
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
  };

  const Map = vi.fn(
    class MockMap {
      constructor(_options: unknown) {
        Object.assign(this, map);
      }
    },
  );

  return {
    map,
    Map,
  };
});

vi.mock('maplibre-gl', () => ({
  Map: mapMocks.Map,
  setWorkerUrl: vi.fn(),
}));

describe('TradeGlobe', () => {
  let originalTheme: string | null;

  beforeEach(async () => {
    originalTheme = document.documentElement.getAttribute('data-theme');
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false })),
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      getExtension: vi.fn(() => ({ loseContext: vi.fn() })),
    } as unknown as WebGL2RenderingContext);
    mapMocks.Map.mockClear();
    mapMocks.map.easeTo.mockReset();
    mapMocks.map.getSource.mockReset().mockReturnValue({
      setData: vi.fn((_data: unknown) => undefined),
    });
    mapMocks.map.getStyle.mockReset().mockReturnValue({
      layers: [{ id: 'country-fill' }, { id: 'country-borders' }, { id: 'trade-relationships' }],
    });
    mapMocks.map.on.mockReset();
    mapMocks.map.remove.mockReset();
    mapMocks.map.resize.mockReset();
    mapMocks.map.setPaintProperty.mockReset();
    mapMocks.map.setProjection.mockReset();
    mapMocks.map.zoomIn.mockReset();
    mapMocks.map.zoomOut.mockReset();

    await TestBed.configureTestingModule({
      imports: [
        TradeGlobe,
        TranslocoTestingModule.forRoot({
          langs: { en: english, es: spanish },
          preloadLangs: true,
          translocoConfig: {
            availableLangs: ['en', 'es'],
            defaultLang: 'en',
            fallbackLang: 'en',
            reRenderOnLangChange: true,
          },
        }),
      ],
    }).compileComponents();
  });

  afterEach(() => {
    if (originalTheme === null) {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', originalTheme);
    }
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('creates a local MapLibre globe with country boundaries and no invented connections', () => {
    const fixture = TestBed.createComponent(TradeGlobe);
    fixture.detectChanges();

    expect(mapMocks.Map).toHaveBeenCalledOnce();
    const options = mapMocks.Map.mock.calls[0]?.[0] as {
      style: { sources: Record<string, { data: unknown }>; layers: readonly { id: string }[] };
    };
    expect(options.style.sources['countries']?.data).toBe('/geodata/world-countries.geojson');
    expect(options.style.layers.map((layer) => layer.id)).toContain('trade-relationships');
    expect(fixture.nativeElement.textContent).toContain(
      'Geographic outlines · Trade links appear when supported observations are available.',
    );
    expect(
      fixture.nativeElement.querySelector('[aria-label="Interactive globe with country outlines"]'),
    ).not.toBeNull();

    fixture.destroy();
  });

  it('sets the globe projection, animates gently, and exposes zoom and reset controls', () => {
    const fixture = TestBed.createComponent(TradeGlobe);
    fixture.detectChanges();
    const onStyleLoad = mapMocks.map.on.mock.calls.find(
      ([event]) => event === 'style.load',
    )?.[1] as () => void;

    onStyleLoad();
    fixture.detectChanges();

    expect(mapMocks.map.setProjection).toHaveBeenCalledWith({ type: 'globe' });
    expect(mapMocks.map.easeTo).toHaveBeenCalledWith(expect.objectContaining({ duration: 2200 }));

    (
      fixture.nativeElement.querySelector(
        '[aria-label="Zoom in on the globe"]',
      ) as HTMLButtonElement
    ).click();
    (
      fixture.nativeElement.querySelector(
        '[aria-label="Zoom out on the globe"]',
      ) as HTMLButtonElement
    ).click();
    (
      fixture.nativeElement.querySelector('[aria-label="Reset globe view"]') as HTMLButtonElement
    ).click();

    expect(mapMocks.map.zoomIn).toHaveBeenCalledOnce();
    expect(mapMocks.map.zoomOut).toHaveBeenCalledOnce();
    expect(mapMocks.map.easeTo).toHaveBeenLastCalledWith(
      expect.objectContaining({
        center: [0, 18],
        zoom: 1.15,
        pitch: 0,
        bearing: 0,
      }),
    );

    fixture.destroy();
  });

  it('skips the initial animation when reduced motion is requested', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true })),
    );
    const fixture = TestBed.createComponent(TradeGlobe);
    fixture.detectChanges();
    const onStyleLoad = mapMocks.map.on.mock.calls.find(
      ([event]) => event === 'style.load',
    )?.[1] as () => void;

    onStyleLoad();

    expect(mapMocks.map.easeTo).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('shows an accessible alternative when WebGL is not supported', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const fixture = TestBed.createComponent(TradeGlobe);
    fixture.detectChanges();

    expect(mapMocks.Map).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toContain(
      'This browser cannot display the interactive globe.',
    );
    expect(fixture.nativeElement.querySelector('svg[lucideGlobe]')).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('svg[lucideGlobe]')?.classList.contains('text-tl-sidebar-text'),
    ).toBe(true);

    fixture.destroy();
  });

  it('uses a visible relationship color over the navy ocean in both themes', () => {
    const fixture = TestBed.createComponent(TradeGlobe);
    fixture.detectChanges();
    const onStyleLoad = mapMocks.map.on.mock.calls.find(
      ([event]) => event === 'style.load',
    )?.[1] as () => void;

    onStyleLoad();
    expect(mapMocks.map.setPaintProperty).toHaveBeenCalledWith(
      'trade-relationships',
      'line-color',
      '#f0a77c',
    );

    TestBed.inject(ThemeService).setTheme('dark');
    fixture.detectChanges();
    expect(mapMocks.map.setPaintProperty).toHaveBeenLastCalledWith(
      'trade-relationships',
      'line-color',
      '#64d8cf',
    );

    fixture.destroy();
  });

  it('switches to the accessible fallback and releases the map after a render error', () => {
    const fixture = TestBed.createComponent(TradeGlobe);
    fixture.detectChanges();
    const onError = mapMocks.map.on.mock.calls.find(
      ([event]) => event === 'error',
    )?.[1] as () => void;

    onError();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toContain(
      'This browser cannot display the interactive globe.',
    );
    expect(mapMocks.map.remove).toHaveBeenCalledOnce();
    fixture.destroy();
  });

  it('cleans up the observer and MapLibre resources when the component is destroyed', () => {
    const disconnect = vi.fn();
    const observe = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class ResizeObserverMock {
        constructor(_callback: ResizeObserverCallback) {}
        observe = observe;
        disconnect = disconnect;
      },
    );

    const fixture = TestBed.createComponent(TradeGlobe);
    fixture.detectChanges();
    fixture.destroy();

    expect(observe).toHaveBeenCalledOnce();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(mapMocks.map.remove).toHaveBeenCalledOnce();
  });

  it('draws one bilateral relationship for real observation pairs only', async () => {
    const features = [
      {
        type: 'Feature',
        properties: { isoA2: 'FR', name: 'France', labelX: 2.5, labelY: 46.5 },
        geometry: { type: 'Polygon', coordinates: [] },
      },
      {
        type: 'Feature',
        properties: { isoA2: 'DE', name: 'Germany', labelX: 10.4, labelY: 51.1 },
        geometry: { type: 'Polygon', coordinates: [] },
      },
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ type: 'FeatureCollection', features }),
      }),
    );
    const fixture = TestBed.createComponent(TradeGlobe);
    const observations: TradeObservation[] = [
      {
        id: 1,
        reporterId: 'FR',
        partnerId: 'DE',
        productId: '090111',
        datasetCode: 'DS-045409',
        frequency: 'A',
        flow: 'EXPORT',
        indicator: 'TRADE_VALUE',
        period: '2025-01-01',
        value: 250,
        flag: null,
      },
      {
        id: 2,
        reporterId: 'DE',
        partnerId: 'FR',
        productId: '090111',
        datasetCode: 'DS-045409',
        frequency: 'A',
        flow: 'IMPORT',
        indicator: 'TRADE_VALUE',
        period: '2025-01-01',
        value: 250,
        flag: null,
      },
      {
        id: 3,
        reporterId: 'FR',
        partnerId: 'FR',
        productId: '090111',
        datasetCode: 'DS-045409',
        frequency: 'A',
        flow: 'EXPORT',
        indicator: 'TRADE_VALUE',
        period: '2025-01-01',
        value: 250,
        flag: null,
      },
    ];
    fixture.componentRef.setInput('observations', observations);
    fixture.detectChanges();
    const onStyleLoad = mapMocks.map.on.mock.calls.find(
      ([event]) => event === 'style.load',
    )?.[1] as () => void;
    onStyleLoad();
    await new Promise((resolve) => setTimeout(resolve, 0));

    const sources = mapMocks.map.getSource.mock.results;
    const setData = sources[sources.length - 1]?.value.setData;
    expect(setData).toHaveBeenCalledOnce();
    const data = setData.mock.calls[0]?.[0] as {
      features: readonly { properties: { reporterId: string; partnerId: string } }[];
    };
    expect(data.features).toHaveLength(1);
    expect(data.features[0]?.properties).toEqual({ reporterId: 'FR', partnerId: 'DE' });
    expect(fixture.nativeElement.textContent).toContain(
      'Lines represent trade relationships, not transport routes.',
    );

    fixture.destroy();
  });

  it('can reuse backend relationship aggregates without fabricating observations', async () => {
    const features = [
      {
        type: 'Feature',
        properties: { isoA2: 'FR', name: 'France', labelX: 2.5, labelY: 46.5 },
        geometry: { type: 'Polygon', coordinates: [] },
      },
      {
        type: 'Feature',
        properties: { isoA2: 'DE', name: 'Germany', labelX: 10.4, labelY: 51.1 },
        geometry: { type: 'Polygon', coordinates: [] },
      },
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ type: 'FeatureCollection', features }) }),
    );
    const fixture = TestBed.createComponent(TradeGlobe);
    const relationships: TradeAggregate[] = [
      {
        groupBy: 'RELATIONSHIP',
        datasetCode: 'DS-045409',
        frequency: 'A',
        flow: 'EXPORT',
        indicator: 'TRADE_VALUE',
        reporterId: 'FR',
        partnerId: 'DE',
        productId: null,
        period: null,
        value: 250,
        observationCount: 1,
      },
      {
        groupBy: 'PARTNER',
        datasetCode: 'DS-045409',
        frequency: 'A',
        flow: 'EXPORT',
        indicator: 'TRADE_VALUE',
        reporterId: 'FR',
        partnerId: 'DE',
        productId: null,
        period: null,
        value: 250,
        observationCount: 1,
      },
    ];
    fixture.componentRef.setInput('relationships', relationships);
    fixture.detectChanges();
    const onStyleLoad = mapMocks.map.on.mock.calls.find(
      ([event]) => event === 'style.load',
    )?.[1] as () => void;
    onStyleLoad();
    await new Promise((resolve) => setTimeout(resolve, 0));

    const sources = mapMocks.map.getSource.mock.results;
    const setData = sources[sources.length - 1]?.value.setData;
    const data = setData.mock.calls[0]?.[0] as {
      features: readonly { properties: { reporterId: string; partnerId: string } }[];
    };
    expect(data.features).toHaveLength(1);
    expect(data.features[0]?.properties).toEqual({ reporterId: 'FR', partnerId: 'DE' });
    fixture.destroy();
  });

  it('keeps aggregated globe links within one complete data series', () => {
    const rows: TradeAggregate[] = [
      {
        groupBy: 'RELATIONSHIP', datasetCode: 'DS-B', frequency: 'M', flow: 'IMPORT', indicator: 'NET_MASS_KG',
        reporterId: 'DE', partnerId: 'JP', productId: null, period: null, value: 80, observationCount: 1,
      },
      {
        groupBy: 'RELATIONSHIP', datasetCode: 'DS-A', frequency: 'A', flow: 'EXPORT', indicator: 'VALUE_EUR',
        reporterId: 'FR', partnerId: 'DE', productId: null, period: null, value: 250, observationCount: 1,
      },
      {
        groupBy: 'RELATIONSHIP', datasetCode: 'DS-A', frequency: 'A', flow: 'EXPORT', indicator: 'VALUE_EUR',
        reporterId: 'FR', partnerId: 'ES', productId: null, period: null, value: 100, observationCount: 1,
      },
      {
        groupBy: 'PARTNER', datasetCode: 'DS-A', frequency: 'A', flow: 'EXPORT', indicator: 'VALUE_EUR',
        reporterId: 'FR', partnerId: 'DE', productId: null, period: null, value: 250, observationCount: 1,
      },
    ];
    expect(firstCompatibleRelationshipSeries(rows).map(({ reporterId, partnerId }) => [reporterId, partnerId])).toEqual([
      ['FR', 'DE'], ['FR', 'ES'],
    ]);
  });
});
