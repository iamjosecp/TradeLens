import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { CountrySearch } from '../../../country/components/country-search/country-search';
import type { Country } from '../../../country/models/country';
import { ProductSearch } from '../../../product/components/product-search/product-search';
import type { Product } from '../../../product/models/product';
import type { TradeObservationFilter } from '../../models/trade-observation-filter';

type TextFilterKey = 'datasetCode' | 'frequency' | 'flow' | 'indicator';
type CountryFilterKey = 'reporterId' | 'partnerId';
type DateFilterKey = 'from' | 'to';
type ValueFilterKey = 'minValue' | 'maxValue';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountrySearch, ProductSearch, TranslocoPipe],
  selector: 'app-trade-filters',
  templateUrl: './trade-filters.html',
  host: { class: 'block' },
})
export class TradeFilters {
  readonly countries = input<readonly Country[]>([]);
  readonly products = input<readonly Product[]>([]);
  readonly filters = input<TradeObservationFilter>({});
  readonly compact = input(false);
  readonly filtersApplied = output<TradeObservationFilter>();
  readonly filtersReset = output<void>();

  protected readonly draft = signal<TradeObservationFilter>({});
  protected readonly hasInvalidDateRange = computed(() => {
    const { from, to } = this.draft();
    return Boolean(from && to && from > to);
  });
  protected readonly hasInvalidValueRange = computed(() => {
    const { minValue, maxValue } = this.draft();
    return (
      (minValue !== undefined && !Number.isFinite(minValue)) ||
      (maxValue !== undefined && !Number.isFinite(maxValue)) ||
      (minValue !== undefined && maxValue !== undefined && minValue > maxValue)
    );
  });
  protected readonly isValid = computed(
    () => !this.hasInvalidDateRange() && !this.hasInvalidValueRange(),
  );

  constructor() {
    effect(() => this.draft.set({ ...this.filters() }));
  }

  protected setCountryFilter(key: CountryFilterKey, country: Country | null): void {
    this.updateDraft({ [key]: country?.id });
  }

  protected setProductFilter(product: Product | null): void {
    this.updateDraft({ productId: product?.id });
  }

  protected setTextFilter(key: TextFilterKey, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.updateDraft({ [key]: value.trim() || undefined });
  }

  protected setDateFilter(key: DateFilterKey, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.updateDraft({ [key]: value || undefined });
  }

  protected setValueFilter(key: ValueFilterKey, event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    const value = inputElement.value === '' ? undefined : inputElement.valueAsNumber;
    this.updateDraft({ [key]: value });
  }

  protected apply(event: SubmitEvent): void {
    event.preventDefault();
    if (!this.isValid()) return;
    this.filtersApplied.emit(normalizeFilters(this.draft()));
  }

  protected reset(): void {
    this.draft.set({});
    this.filtersReset.emit();
  }

  private updateDraft(update: Partial<TradeObservationFilter>): void {
    this.draft.update((filters) => ({ ...filters, ...update }));
  }
}

function normalizeFilters(filters: TradeObservationFilter): TradeObservationFilter {
  const normalized: TradeObservationFilter = {};
  const textKeys: readonly TextFilterKey[] = ['datasetCode', 'frequency', 'flow', 'indicator'];
  for (const key of textKeys) {
    const value = filters[key]?.trim();
    if (value) normalized[key] = value;
  }

  if (filters.reporterId) normalized.reporterId = filters.reporterId;
  if (filters.partnerId) normalized.partnerId = filters.partnerId;
  if (filters.productId) normalized.productId = filters.productId;
  if (filters.from) normalized.from = filters.from;
  if (filters.to) normalized.to = filters.to;
  if (filters.minValue !== undefined) normalized.minValue = filters.minValue;
  if (filters.maxValue !== undefined) normalized.maxValue = filters.maxValue;
  return normalized;
}
