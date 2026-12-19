import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { LanguageService } from '../../../../core/services/language.service';
import type { PageResponse } from '../../../../shared/models/page-response';

type PaginationMetadata = PageResponse<unknown>['page'];

const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  selector: 'app-trade-pagination',
  templateUrl: './trade-pagination.html',
  host: { class: 'block' },
})
export class TradePagination {
  private readonly languageService = inject(LanguageService);

  readonly metadata = input<PaginationMetadata>({
    size: 50,
    number: 0,
    totalElements: 0,
    totalPages: 0,
  });
  readonly loading = input(false);
  readonly pageChanged = output<number>();
  readonly pageSizeChanged = output<number>();

  protected readonly pageSizeOptions = computed(() =>
    [...new Set([...PAGE_SIZE_OPTIONS, this.metadata().size])].sort(
      (first, second) => first - second,
    ),
  );
  protected readonly firstItem = computed(() =>
    this.metadata().totalElements === 0 ? 0 : this.metadata().number * this.metadata().size + 1,
  );
  protected readonly lastItem = computed(() =>
    Math.min(this.metadata().totalElements, (this.metadata().number + 1) * this.metadata().size),
  );
  protected readonly canGoPrevious = computed(() => !this.loading() && this.metadata().number > 0);
  protected readonly canGoNext = computed(
    () => !this.loading() && this.metadata().number + 1 < this.metadata().totalPages,
  );

  protected formattedCount(value: number): string {
    return new Intl.NumberFormat(this.languageService.language()).format(value);
  }

  protected goPrevious(): void {
    if (this.canGoPrevious()) this.pageChanged.emit(this.metadata().number - 1);
  }

  protected goNext(): void {
    if (this.canGoNext()) this.pageChanged.emit(this.metadata().number + 1);
  }

  protected changePageSize(event: Event): void {
    const size = Number((event.target as HTMLSelectElement).value);
    if (Number.isInteger(size) && size >= 1 && size <= 100 && size !== this.metadata().size) {
      this.pageSizeChanged.emit(size);
    }
  }
}
