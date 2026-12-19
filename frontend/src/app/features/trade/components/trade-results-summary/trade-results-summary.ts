import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { LanguageService } from '../../../../core/services/language.service';
import type { PageResponse } from '../../../../shared/models/page-response';
import type { TradeObservationFilter } from '../../models/trade-observation-filter';

type PaginationMetadata = PageResponse<unknown>['page'];

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  selector: 'app-trade-results-summary',
  templateUrl: './trade-results-summary.html',
  host: { class: 'block' },
})
export class TradeResultsSummary {
  private readonly languageService = inject(LanguageService);

  readonly metadata = input<PaginationMetadata>({
    size: 50,
    number: 0,
    totalElements: 0,
    totalPages: 0,
  });
  readonly filters = input<TradeObservationFilter>({});
  readonly hasSearched = input(false);
  readonly loading = input(false);
  readonly hasError = input(false);

  protected formatCount(value: number): string {
    return new Intl.NumberFormat(this.languageService.language()).format(value);
  }

  protected formatPeriod(period: string): string {
    const date = new Date(`${period}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) return period;
    return new Intl.DateTimeFormat(this.languageService.language(), {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(date);
  }
}
