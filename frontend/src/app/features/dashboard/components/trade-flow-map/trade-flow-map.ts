import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  ViewChild,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideMap, LucideMinus, LucidePlus, LucideRotateCcw } from '@lucide/angular';
import type { DataDrivenPropertyValueSpecification, ExpressionSpecification, GeoJSONSource, MapLayerMouseEvent } from 'maplibre-gl';
import type { Feature, FeatureCollection, LineString } from 'geojson';

import { ThemeService } from '../../../../core/services/theme.service';
import { configureMapLibre, MapLibreMap } from '../../../../shared/map/maplibre';
import { isoCountryCode } from '../../../../shared/country-flag/country-flag-url';
import type { TradeAggregate, TradeAggregateResponse } from '../../../trade/models/trade-aggregate';
import { aggregateSeriesFor, rowsForAggregateSeries } from '../../models/aggregate-series';
import { TradeSeriesPicker } from '../trade-series-picker/trade-series-picker';

type Coordinate = [number, number];
interface CountryProperties {
  readonly isoA2: string | null;
  readonly name: string;
  readonly labelX: number | null;
  readonly labelY: number | null;
}
type CountryCollection = FeatureCollection<never, CountryProperties>;
type RelationshipProperties = { readonly reporterId: string; readonly partnerId: string };
type RelationshipCollection = FeatureCollection<LineString, RelationshipProperties>;

const EMPTY_RELATIONSHIPS: RelationshipCollection = { type: 'FeatureCollection', features: [] };

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideMap, LucideMinus, LucidePlus, LucideRotateCcw, TradeSeriesPicker, TranslocoPipe],
  selector: 'app-trade-flow-map',
  templateUrl: './trade-flow-map.html',
  styleUrl: './trade-flow-map.css',
  host: { class: 'block min-w-0' },
})
export class TradeFlowMap implements AfterViewInit {
  readonly response = input<TradeAggregateResponse | null>(null);
  readonly loading = input(false);
  readonly hasError = input(false);
  readonly expanded = input(false);
  readonly focusedCountryId = input<string | null>(null);
  readonly headingId = input('trade-flow-map-title');
  readonly countrySelected = output<string>();

  protected readonly seriesKey = signal('');
  protected readonly isLoading = signal(true);
  protected readonly isFallback = signal(false);
  protected readonly relationshipCount = signal(0);
  protected readonly unmappedCount = signal(0);
  private readonly countriesWithData = signal<readonly string[]>([]);

  @ViewChild('mapCanvas') private mapCanvas?: ElementRef<HTMLDivElement>;

  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly themeService = inject(ThemeService);
  private readonly abortController = new AbortController();
  private map?: MapLibreMap;
  private resizeObserver?: ResizeObserver;
  private locationsPromise?: Promise<{
    locations: ReadonlyMap<string, Coordinate>;
    codes: ReadonlySet<string>;
  }>;
  private disposed = false;
  private centeredCountry: string | null = null;

  constructor() {
    effect(() => {
      this.response();
      this.seriesKey();
      this.focusedCountryId();
      this.refreshRelationships();
    });
    effect(() => {
      this.themeService.theme();
      this.applyThemeColors();
    });
    this.destroyRef.onDestroy(() => this.destroyMap());
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId) || !this.mapCanvas || !this.hasWebGlSupport()) {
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
    this.map?.zoomIn({ duration: 160 });
  }

  protected zoomOut(): void {
    this.map?.zoomOut({ duration: 160 });
  }

  protected resetView(): void {
    this.map?.easeTo({ center: [0, 18], zoom: 1.15, duration: 400 });
  }

  protected seriesLabel(): string {
    const options = aggregateSeriesFor(this.selectedRows());
    return options.find((series) => series.key === this.seriesKey())?.label ?? options[0]?.label ?? '';
  }

  private selectedRows(): TradeAggregate[] {
    const response = this.response();
    return response && this.seriesKey()
      ? relationshipRowsForSeries(response.content, this.seriesKey())
      : [];
  }

  private createMap(): void {
    configureMapLibre(document.baseURI);
    const map = new MapLibreMap({
      container: this.mapCanvas!.nativeElement,
      style: {
        version: 8,
        sources: {
          countries: { type: 'geojson', data: '/geodata/world-countries.geojson' },
          'trade-relationships': { type: 'geojson', data: EMPTY_RELATIONSHIPS },
        },
        layers: [
          { id: 'ocean', type: 'background', paint: { 'background-color': '#101b32' } },
          {
            id: 'country-fill', type: 'fill', source: 'countries',
            paint: { 'fill-color': '#263d64', 'fill-opacity': 0.88 },
          },
          {
            id: 'country-borders', type: 'line', source: 'countries',
            paint: { 'line-color': '#a9bbd3', 'line-opacity': 0.34, 'line-width': 0.6 },
          },
          {
            id: 'trade-relationships', type: 'line', source: 'trade-relationships',
            paint: { 'line-color': '#64d8cf', 'line-opacity': 0.86, 'line-width': 1.6 },
          },
        ],
      },
      center: [0, 18],
      zoom: 1.15,
      minZoom: 1,
      maxZoom: 6,
      attributionControl: false,
    });
    this.map = map;
    map.on('style.load', () => {
      if (this.disposed) return;
      this.isLoading.set(false);
      this.applyThemeColors();
      this.refreshRelationships();
    });
    map.on('click', 'country-fill', (event: MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties?.['isoA2'];
      if (typeof id === 'string' && /^[A-Z]{2}$/i.test(id)) this.countrySelected.emit(id.toUpperCase());
    });
    map.on('error', () => {
      if (!this.disposed) {
        this.isLoading.set(false);
        this.isFallback.set(true);
        this.destroyMap();
      }
    });
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => map.resize());
      this.resizeObserver.observe(this.mapCanvas!.nativeElement);
    } else {
      window.addEventListener('resize', this.resizeMap);
    }
  }

  private readonly resizeMap = (): void => {
    this.map?.resize();
  };

  private hasWebGlSupport(): boolean {
    try {
      const context = document.createElement('canvas').getContext('webgl2');
      if (!context) return false;
      context.getExtension('WEBGL_lose_context')?.loseContext();
      return true;
    } catch {
      return false;
    }
  }

  private applyThemeColors(): void {
    if (!this.map?.getStyle()?.layers?.some((layer) => layer.id === 'country-fill')) return;
    this.applyCountryHighlights();
    this.map.setPaintProperty('country-borders', 'line-color', this.cssToken('--tl-sidebar-muted', '#a9bbd3'));
    const accent = this.themeService.theme() === 'light'
      ? this.cssToken('--tl-action', '#f0a77c')
      : this.cssToken('--tl-primary', '#64d8cf');
    this.map.setPaintProperty('trade-relationships', 'line-color', accent);
  }

  private applyCountryHighlights(): void {
    if (!this.map?.getStyle()?.layers?.some((layer) => layer.id === 'country-fill')) return;
    const countries = this.countriesWithData();
    const neutral = this.cssToken('--tl-sidebar-active', '#263d64');
    const iso: ExpressionSpecification = ['upcase', ['to-string', ['get', 'isoA2']]];
    const highlighted: DataDrivenPropertyValueSpecification<string> = countries.length
      ? [
          'match', iso, [...countries],
          this.cssToken('--tl-primary-container', '#183441'),
          neutral,
        ]
      : neutral;
    const focused = isoCountryCode(this.focusedCountryId());
    const fill: DataDrivenPropertyValueSpecification<string> = focused
      ? ['case', ['==', iso, focused], this.cssToken('--tl-action', '#f0b467'), highlighted]
      : highlighted;
    this.map.setPaintProperty('country-fill', 'fill-color', fill);
  }

  private refreshRelationships(): void {
    const map = this.map;
    const response = this.response();
    const series = this.seriesKey();
    const selectedRows = this.selectedRows();
    const focused = isoCountryCode(this.focusedCountryId());
    if (!map || !selectedRows.length) {
      this.countriesWithData.set([]);
      this.unmappedCount.set(0);
      this.relationshipCount.set(0);
      this.applyCountryHighlights();
      this.setRelationshipData(EMPTY_RELATIONSHIPS);
    }
    if (!map || (!selectedRows.length && !focused)) return;
    this.locationsPromise ??= this.loadCountryLocations();
    void this.locationsPromise.then(({ locations, codes }) => {
      if (this.disposed || map !== this.map || this.response() !== response || this.seriesKey() !== series) return;
      if (focused && focused === isoCountryCode(this.focusedCountryId()) && focused !== this.centeredCountry) {
        const center = locations.get(focused);
        if (center) {
          map.setCenter(center);
          this.centeredCountry = focused;
        }
      }
      const { data, unmapped } = buildRelationshipFeatures(selectedRows, locations, codes);
      this.unmappedCount.set(unmapped);
      this.countriesWithData.set([...new Set(data.features.flatMap((feature) => [
        feature.properties.reporterId,
        feature.properties.partnerId,
      ]))]);
      this.applyCountryHighlights();
      this.setRelationshipData(data);
    });
  }

  private async loadCountryLocations(): Promise<{
    locations: ReadonlyMap<string, Coordinate>;
    codes: ReadonlySet<string>;
  }> {
    try {
      const response = await fetch('/geodata/world-countries.geojson', { signal: this.abortController.signal });
      if (!response.ok) return { locations: new globalThis.Map(), codes: new Set() };
      const world = (await response.json()) as CountryCollection;
      const locations = new globalThis.Map<string, Coordinate>();
      for (const feature of world.features) {
        const { isoA2, labelX, labelY } = feature.properties;
        if (typeof isoA2 === 'string' && isoA2 && typeof labelX === 'number' && typeof labelY === 'number') {
          locations.set(isoA2.toUpperCase(), [labelX, labelY]);
        }
      }
      return { locations, codes: new Set(locations.keys()) };
    } catch {
      return { locations: new globalThis.Map(), codes: new Set() };
    }
  }

  private setRelationshipData(data: RelationshipCollection): void {
    const source = this.map?.getSource('trade-relationships') as GeoJSONSource | undefined;
    source?.setData(data);
    this.relationshipCount.set(data.features.length);
  }

  private cssToken(name: string, fallback: string): string {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  }

  private destroyMap(): void {
    this.disposed = true;
    this.abortController.abort();
    this.resizeObserver?.disconnect();
    if (typeof window !== 'undefined') window.removeEventListener('resize', this.resizeMap);
    this.map?.remove();
    this.map = undefined;
  }
}

export function relationshipRowsForSeries(rows: readonly TradeAggregate[], key: string): TradeAggregate[] {
  return rowsForAggregateSeries(rows, key).filter(
    (row) => row.groupBy === 'RELATIONSHIP' && row.reporterId !== null && row.partnerId !== null,
  );
}

export function buildRelationshipFeatures(
  rows: readonly TradeAggregate[],
  locations: ReadonlyMap<string, Coordinate>,
  knownCodes: ReadonlySet<string> = new Set(locations.keys()),
): { data: RelationshipCollection; unmapped: number } {
  const seen = new Set<string>();
  let unmapped = 0;
  const features: Feature<LineString, RelationshipProperties>[] = [];
  for (const row of rows) {
    const reporterId = row.reporterId?.trim().toUpperCase() ?? '';
    const partnerId = row.partnerId?.trim().toUpperCase() ?? '';
    if (!reporterId || !partnerId || reporterId === partnerId) continue;
    if (!knownCodes.has(reporterId) || !knownCodes.has(partnerId)) {
      unmapped += 1;
      continue;
    }
    const from = locations.get(reporterId);
    const to = locations.get(partnerId);
    if (!from || !to) continue;
    const key = [reporterId, partnerId].sort().join(':');
    if (seen.has(key)) continue;
    seen.add(key);
    features.push({
      type: 'Feature',
      properties: { reporterId, partnerId },
      geometry: { type: 'LineString', coordinates: relationshipArc(from, to) },
    });
  }
  return { data: { type: 'FeatureCollection', features }, unmapped };
}

function relationshipArc(start: Coordinate, end: Coordinate): Coordinate[] {
  let longitudeDelta = end[0] - start[0];
  if (longitudeDelta > 180) longitudeDelta -= 360;
  if (longitudeDelta < -180) longitudeDelta += 360;
  return Array.from({ length: 13 }, (_, index) => {
    const progress = index / 12;
    const latitude = start[1] + (end[1] - start[1]) * progress
      + Math.sin(Math.PI * progress) * Math.min(20, Math.abs(longitudeDelta) * 0.12);
    return [start[0] + longitudeDelta * progress, latitude] as Coordinate;
  });
}
