import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { LucideArrowDown, LucideArrowUp } from '@lucide/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { CountryFlag } from '../../../../shared/country-flag/country-flag';

import { LanguageService } from '../../../../core/services/language.service';
import type { Country } from '../../../country/models/country';
import type { Product } from '../../../product/models/product';
import type { TradeObservation } from '../../models/trade-observation';
import type {
  TradeSort,
  TradeSortDirection,
  TradeSortField,
} from '../../services/trade-explorer.facade';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountryFlag, LucideArrowDown, LucideArrowUp, TranslocoPipe],
  selector: 'app-trade-observation-table',
  templateUrl: './trade-observation-table.html',
  host: { class: 'block' },
})
export class TradeObservationTable {
  private readonly languageService = inject(LanguageService);

  readonly observations = input<readonly TradeObservation[]>([]);
  readonly countries = input<readonly Country[]>([]);
  readonly products = input<readonly Product[]>([]);
  readonly loading = input(false);
  readonly hasError = input(false);
  readonly hasSearched = input(false);
  readonly sort = input<TradeSort>('period,desc');
  readonly sortChanged = output<TradeSort>();
  readonly retry = output<void>();

  protected countryName(id: string): string {
    return this.countries().find((country) => country.id === id)?.name ?? id;
  }

  protected productName(id: string): string | null {
    return this.products().find((product) => product.id === id)?.name ?? null;
  }

  protected formatPeriod(period: string): string {
    const date = new Date(`${period}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) return period;
    return new Intl.DateTimeFormat(this.languageService.language(), {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(date);
  }

  protected formatValue(value: number): string {
    return new Intl.NumberFormat(this.languageService.language(), {
      maximumFractionDigits: 20,
    }).format(value);
  }

  protected sortDirection(field: TradeSortField): TradeSortDirection | null {
    const [activeField, direction] = this.sort().split(',');
    return activeField === field && (direction === 'asc' || direction === 'desc')
      ? direction
      : null;
  }

  protected sortAria(field: TradeSortField): 'ascending' | 'descending' | 'none' {
    const direction = this.sortDirection(field);
    if (direction === 'asc') return 'ascending';
    if (direction === 'desc') return 'descending';
    return 'none';
  }

  protected requestSort(field: TradeSortField): void {
    const direction = this.sortDirection(field) === 'asc' ? 'desc' : 'asc';
    this.sortChanged.emit(`${field},${direction}`);
  }
}
