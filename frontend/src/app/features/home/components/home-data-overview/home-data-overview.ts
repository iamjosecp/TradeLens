import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';

import { LanguageService } from '../../../../core/services/language.service';
import type { IngestionRun } from '../../../ingestion/models/ingestion-run';
import { IngestionRunService } from '../../../ingestion/services/ingestion-run.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  selector: 'app-home-data-overview',
  templateUrl: './home-data-overview.html',
})
export class HomeDataOverview implements OnInit {
  protected readonly isLoading = signal(true);
  protected readonly hasError = signal(false);
  protected readonly latestRun = signal<IngestionRun | null>(null);

  protected readonly datasetDescriptionKey = computed(() => {
    const run = this.latestRun();
    return run?.datasetCode.toUpperCase() === 'DS-045409' && this.isEurostatSource(run.source)
      ? 'home.data.datasetDescriptionKnown'
      : 'home.data.datasetDescription';
  });

  protected readonly sourceUpdatedAt = computed(() =>
    this.formatTimestamp(this.latestRun()?.sourceUpdatedAt ?? null),
  );
  protected readonly retrievedAt = computed(() =>
    this.formatTimestamp(this.latestRun()?.retrievedAt ?? null),
  );

  protected readonly statusTranslationKey = computed(() => {
    switch (this.latestRun()?.status.toUpperCase()) {
      case 'COMPLETED':
        return 'home.data.status.completed';
      case 'FAILED':
        return 'home.data.status.failed';
      case 'RUNNING':
        return 'home.data.status.running';
      default:
        return null;
    }
  });

  protected readonly statusTone = computed(() => {
    switch (this.latestRun()?.status.toUpperCase()) {
      case 'COMPLETED':
        return 'text-tl-positive';
      case 'FAILED':
        return 'text-tl-negative';
      case 'RUNNING':
        return 'text-tl-warning';
      default:
        return 'text-tl-muted';
    }
  });

  protected readonly eurostatDatasetUrl = computed(() => {
    const run = this.latestRun();
    if (!run || !this.isEurostatSource(run.source) || !run.datasetCode) {
      return null;
    }

    return 'https://ec.europa.eu/eurostat/databrowser/view/' + encodeURIComponent(run.datasetCode);
  });

  private readonly ingestionRunService = inject(IngestionRunService);
  private readonly languageService = inject(LanguageService);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.loadLatestRun();
  }

  protected loadLatestRun(): void {
    this.isLoading.set(true);
    this.hasError.set(false);

    this.ingestionRunService
      .getAll(0, 1)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.latestRun.set(page.content[0] ?? null);
          this.isLoading.set(false);
        },
        error: () => {
          this.hasError.set(true);
          this.isLoading.set(false);
        },
      });
  }

  protected formatCount(value: number): string {
    const locale = this.languageService.language() === 'es' ? 'es-ES' : 'en-GB';
    return new Intl.NumberFormat(locale).format(value);
  }

  private formatTimestamp(value: string | null): string | null {
    if (!value) {
      return null;
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return null;
    }

    const locale = this.languageService.language() === 'es' ? 'es-ES' : 'en-GB';
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  }

  private isEurostatSource(source: string): boolean {
    const normalizedSource = source.trim().toUpperCase();
    return normalizedSource === 'ESTAT' || normalizedSource === 'EUROSTAT';
  }
}
