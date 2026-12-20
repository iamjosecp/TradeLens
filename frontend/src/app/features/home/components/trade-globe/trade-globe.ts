import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  ViewChild,
  ViewEncapsulation,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideGlobe, LucideMinus, LucidePlus, LucideRotateCcw } from '@lucide/angular';
import type { GeoJSONSource } from 'maplibre-gl';
import type { Feature, FeatureCollection, Geometry, LineString } from 'geojson';

import { ThemeService } from '../../../../core/services/theme.service';
import { configureMapLibre, MapLibreMap } from '../../../../shared/map/maplibre';
import type { TradeObservation } from '../../../trade/models/trade-observation';
import type { TradeAggregate } from '../../../trade/models/trade-aggregate';

interface TradeRelationshipPair {
  readonly reporterId: string | null;
  readonly partnerId: string | null;
}

type Coordinate = [number, number];
type CountryLocation = {
  isoA2: string | null;
  name: string;
  labelX: number | null;
  labelY: number | null;
};
type CountryLocationCollection = FeatureCollection<Geometry, CountryLocation>;
type TradeConnectionProperties = { reporterId: string; partnerId: string };
type TradeConnectionCollection = FeatureCollection<LineString, TradeConnectionProperties>;

const EMPTY_CONNECTIONS: TradeConnectionCollection = {
  type: 'FeatureCollection',
  features: [],
};

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [LucideGlobe, LucideMinus, LucidePlus, LucideRotateCcw, TranslocoPipe],
  selector: 'app-trade-globe',
  styleUrl: './trade-globe.css',
  templateUrl: './trade-globe.html',
})
export class TradeGlobe implements AfterViewInit {
  readonly observations = input<readonly TradeObservation[]>([]);
  readonly relationships = input<readonly TradeAggregate[]>([]);
  readonly wide = input(false);

  protected readonly isLoading = signal(true);
  protected readonly isFallback = signal(false);
  protected readonly hasConnections = signal(false);
  protected readonly activeRelationshipSeries = signal('');

  @ViewChild('mapCanvas') private mapCanvas?: ElementRef<HTMLDivElement>;

  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly themeService = inject(ThemeService);
  private readonly abortController = new AbortController();
  private map?: MapLibreMap;
  private resizeObserver?: ResizeObserver;
  private fittedZoom = 1.15;
  private locationsPromise?: Promise<ReadonlyMap<string, Coordinate>>;
  private disposed = false;
  private readonly reducedMotion = this.readReducedMotion();

  constructor() {
    effect(() => {
      this.observations();
      this.relationships();
      this.refreshConnections();
    });
    effect(() => {
      this.themeService.theme();
      this.applyThemeColors();
    });
    this.destroyRef.onDestroy(() => this.destroyMap());
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId) || !this.mapCanvas) {
      this.isLoading.set(false);
      this.isFallback.set(true);
      return;
    }

    if (!this.hasWebGlSupport()) {
      this.isLoading.set(false);
      this.isFallback.set(true);
      return;
    }

    try {
      this.createMap();
    } catch {
      this.isLoading.set(false);
      this.isFallback.set(true);
    }
  }

  protected zoomIn(): void {
    this.map?.zoomIn({ duration: this.reducedMotion ? 0 : 180 });
  }

  protected zoomOut(): void {
    this.map?.zoomOut({ duration: this.reducedMotion ? 0 : 180 });
  }

  protected resetView(): void {
    this.map?.easeTo({
      center: [0, 18],
      zoom: this.defaultZoom(),
      bearing: 0,
      pitch: 0,
      duration: this.reducedMotion ? 0 : 650,
    });
  }

  private defaultZoom(): number {
    const canvas = this.mapCanvas?.nativeElement;
    if (!this.wide() || !canvas) return 1.15;

    const size = Math.min(canvas.clientWidth, canvas.clientHeight);
    if (size === 0) return 1.15;
    return Math.max(1.05, Math.min(3.2, 1.15 + Math.log2(size / 384)));
  }

  private createMap(): void {
    configureMapLibre(document.baseURI);
    this.fittedZoom = this.defaultZoom();
    const map = new MapLibreMap({
      container: this.mapCanvas!.nativeElement,
      style: {
        version: 8,
        sources: {
          countries: {
            type: 'geojson',
            data: '/geodata/world-countries.geojson',
          },
          'trade-connections': {
            type: 'geojson',
            data: EMPTY_CONNECTIONS,
          },
        },
        layers: [
          {
            id: 'ocean',
            type: 'background',
            paint: { 'background-color': '#101b32' },
          },
          {
            id: 'country-fill',
            type: 'fill',
            source: 'countries',
            paint: {
              'fill-color': '#263d64',
              'fill-opacity': 0.88,
            },
          },
          {
            id: 'country-borders',
            type: 'line',
            source: 'countries',
            paint: {
              'line-color': '#a9bbd3',
              'line-opacity': 0.34,
              'line-width': 0.6,
            },
          },
          {
            id: 'trade-relationships',
            type: 'line',
            source: 'trade-connections',
            paint: {
              'line-color': '#64d8cf',
              'line-opacity': 0.82,
              'line-width': 1.45,
              'line-blur': 0.35,
            },
          },
        ],
      },
      center: [0, 18],
      zoom: this.fittedZoom,
      minZoom: 1.05,
      maxZoom: 3.2,
      pitch: 0,
      bearing: 0,
      attributionControl: false,
      dragPan: true,
      dragRotate: true,
      scrollZoom: true,
      touchZoomRotate: true,
    });

    this.map = map;
    map.on('style.load', () => {
      if (this.disposed) {
        return;
      }

      map.setProjection({ type: 'globe' });
      this.isLoading.set(false);
      this.applyThemeColors();
      this.refreshConnections();

      if (!this.reducedMotion) {
        map.easeTo({
          center: [7, 18],
          duration: 2200,
          easing: (progress) => progress,
        });
      }
    });
    map.on('error', () => {
      if (!this.disposed) {
        this.isLoading.set(false);
        this.isFallback.set(true);
        this.destroyMap();
      }
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.resizeMap);
      this.resizeObserver.observe(this.mapCanvas!.nativeElement);
    } else {
      window.addEventListener('resize', this.resizeMap);
    }
  }

  private readonly resizeMap = (): void => {
    const map = this.map;
    if (!map) return;

    map.resize();
    if (!this.wide()) return;

    const zoom = this.defaultZoom();
    if (zoom !== this.fittedZoom) {
      map.jumpTo({ zoom: map.getZoom() + zoom - this.fittedZoom });
      this.fittedZoom = zoom;
    }
  };

  private readReducedMotion(): boolean {
    if (!isPlatformBrowser(this.platformId)) {
      return true;
    }

    try {
      return globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return true;
    }
  }

  private hasWebGlSupport(): boolean {
    try {
      const context = document.createElement('canvas').getContext('webgl2');
      if (!context) {
        return false;
      }

      context.getExtension('WEBGL_lose_context')?.loseContext();
      return true;
    } catch {
      return false;
    }
  }

  private applyThemeColors(): void {
    if (!this.map) {
      return;
    }

    const style = this.map.getStyle();
    if (!style?.layers?.some((layer) => layer.id === 'country-fill')) {
      return;
    }

    this.map.setPaintProperty(
      'country-fill',
      'fill-color',
      this.cssToken('--tl-sidebar-active', '#263d64'),
    );
    this.map.setPaintProperty(
      'country-borders',
      'line-color',
      this.cssToken('--tl-sidebar-muted', '#a9bbd3'),
    );
    const connectionColor =
      this.themeService.theme() === 'light'
        ? this.cssToken('--tl-action', '#f0a77c')
        : this.cssToken('--tl-primary', '#64d8cf');
    this.map.setPaintProperty('trade-relationships', 'line-color', connectionColor);
  }

  private cssToken(name: string, fallback: string): string {
    const view = document.defaultView;
    const value = view?.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }

  private refreshConnections(): void {
    const map = this.map;
    if (!map) {
      return;
    }

    const compatibleRelationships = firstCompatibleRelationshipSeries(this.relationships());
    const selectedSeries = compatibleRelationships[0];
    this.activeRelationshipSeries.set(
      selectedSeries
        ? [selectedSeries.datasetCode, selectedSeries.frequency, selectedSeries.flow, selectedSeries.indicator].join(' · ')
        : '',
    );
    const pairs: TradeRelationshipPair[] = [
      ...this.observations().map(({ reporterId, partnerId }) => ({ reporterId, partnerId })),
      ...compatibleRelationships.map(({ reporterId, partnerId }) => ({ reporterId, partnerId })),
    ];
    if (pairs.length === 0) {
      this.setConnectionData(map, EMPTY_CONNECTIONS);
      return;
    }

    this.locationsPromise ??= this.loadCountryLocations();
    void this.locationsPromise.then((locations) => {
      if (this.disposed || map !== this.map) {
        return;
      }

      this.setConnectionData(map, this.createConnections(pairs, locations));
    });
  }

  private async loadCountryLocations(): Promise<ReadonlyMap<string, Coordinate>> {
    try {
      const response = await fetch('/geodata/world-countries.geojson', {
        signal: this.abortController.signal,
      });
      if (!response.ok) {
        return new globalThis.Map();
      }

      const world = (await response.json()) as CountryLocationCollection;
      return new globalThis.Map(
        world.features
          .filter((feature) => {
            const properties = feature.properties;
            return (
              Boolean(properties.isoA2) &&
              typeof properties.labelX === 'number' &&
              Number.isFinite(properties.labelX) &&
              typeof properties.labelY === 'number' &&
              Number.isFinite(properties.labelY)
            );
          })
          .map((feature) => [
            feature.properties.isoA2!.toUpperCase(),
            [feature.properties.labelX!, feature.properties.labelY!] as Coordinate,
          ]),
      );
    } catch {
      return new globalThis.Map();
    }
  }

  private createConnections(
    relationships: readonly TradeRelationshipPair[],
    locations: ReadonlyMap<string, Coordinate>,
  ): TradeConnectionCollection {
    const seenPairs = new Set<string>();
    const features: Feature<LineString, TradeConnectionProperties>[] = [];

    for (const relationship of relationships) {
      const reporterId = relationship.reporterId?.trim().toUpperCase() ?? '';
      const partnerId = relationship.partnerId?.trim().toUpperCase() ?? '';
      if (!reporterId || !partnerId || reporterId === partnerId) {
        continue;
      }

      const from = locations.get(reporterId);
      const to = locations.get(partnerId);
      if (!from || !to) {
        continue;
      }

      const pairKey = [reporterId, partnerId].sort().join(':');
      if (seenPairs.has(pairKey)) {
        continue;
      }
      seenPairs.add(pairKey);

      features.push({
        type: 'Feature',
        properties: { reporterId, partnerId },
        geometry: { type: 'LineString', coordinates: this.connectionArc(from, to) },
      });
    }

    return { type: 'FeatureCollection', features };
  }

  private connectionArc(start: Coordinate, end: Coordinate): Coordinate[] {
    let longitudeDelta = end[0] - start[0];
    if (longitudeDelta > 180) {
      longitudeDelta -= 360;
    } else if (longitudeDelta < -180) {
      longitudeDelta += 360;
    }

    const coordinates: Coordinate[] = [];
    for (let step = 0; step <= 12; step += 1) {
      const progress = step / 12;
      const latitude =
        start[1] +
        (end[1] - start[1]) * progress +
        Math.sin(Math.PI * progress) * Math.min(20, Math.abs(longitudeDelta) * 0.12);
      coordinates.push([start[0] + longitudeDelta * progress, latitude]);
    }
    return coordinates;
  }

  private setConnectionData(map: MapLibreMap, data: TradeConnectionCollection): void {
    const source = map.getSource('trade-connections') as GeoJSONSource | undefined;
    source?.setData(data);
    this.hasConnections.set(data.features.length > 0);
  }

  private destroyMap(): void {
    this.disposed = true;
    this.abortController.abort();
    this.resizeObserver?.disconnect();
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.resizeMap);
    }
    this.map?.remove();
    this.map = undefined;
  }
}

export function firstCompatibleRelationshipSeries(
  rows: readonly TradeAggregate[],
): TradeAggregate[] {
  const relationships = rows.filter(
    (row) => row.groupBy === 'RELATIONSHIP' && row.reporterId !== null && row.partnerId !== null,
  );
  const selectedKey = relationships
    .map((row) => JSON.stringify([row.datasetCode, row.frequency, row.flow, row.indicator]))
    .sort((left, right) => left.localeCompare(right))[0];
  return selectedKey
    ? relationships.filter(
        (row) =>
          JSON.stringify([row.datasetCode, row.frequency, row.flow, row.indicator]) === selectedKey,
      )
    : [];
}
