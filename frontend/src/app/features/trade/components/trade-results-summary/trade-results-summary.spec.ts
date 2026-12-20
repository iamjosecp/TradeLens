import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { PageResponse } from '../../../../shared/models/page-response';
import type { TradeObservationFilter } from '../../models/trade-observation-filter';
import { TradeResultsSummary } from './trade-results-summary';

describe('TradeResultsSummary', () => {
  const metadata: PageResponse<never>['page'] = {
    size: 50,
    number: 0,
    totalElements: 154,
    totalPages: 4,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TradeResultsSummary,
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

  function createSummary(
    options: {
      filters?: TradeObservationFilter;
      page?: PageResponse<never>['page'];
      hasSearched?: boolean;
      loading?: boolean;
      hasError?: boolean;
    } = {},
  ) {
    const fixture = TestBed.createComponent(TradeResultsSummary);
    fixture.componentRef.setInput('metadata', options.page ?? metadata);
    fixture.componentRef.setInput('filters', options.filters ?? {});
    fixture.componentRef.setInput('hasSearched', options.hasSearched ?? true);
    fixture.componentRef.setInput('loading', options.loading ?? false);
    fixture.componentRef.setInput('hasError', options.hasError ?? false);
    fixture.detectChanges();
    return fixture;
  }

  it('uses the server totalElements instead of deriving a count from the visible page', () => {
    const fixture = createSummary();

    expect(fixture.nativeElement.textContent).toContain('154');
    expect(fixture.nativeElement.textContent).toContain('All recorded periods');
    expect(fixture.nativeElement.textContent).toContain('All indicators');
    fixture.destroy();
  });

  it('summarizes inclusive period filters and preserves the indicator code', () => {
    const filters: TradeObservationFilter = {
      from: '2024-01-01',
      to: '2024-12-31',
      indicator: 'VALUE_EUR',
    };
    const fixture = createSummary({ filters });
    const expectedFrom = new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date('2024-01-01T00:00:00Z'));
    const expectedTo = new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date('2024-12-31T00:00:00Z'));

    expect(fixture.nativeElement.textContent).toContain(
      `From ${expectedFrom} through ${expectedTo}`,
    );
    expect(fixture.nativeElement.textContent).toContain('VALUE_EUR');
    expect(fixture.nativeElement.textContent).toContain(
      'The API does not return a unit label for this indicator.',
    );
    fixture.destroy();
  });

  it('summarizes a single date bound and formats dates in the active locale', () => {
    const fixture = createSummary({ filters: { from: '2024-01-01' } });
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();
    const formattedFrom = new Intl.DateTimeFormat('es', {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date('2024-01-01T00:00:00Z'));

    expect(fixture.nativeElement.textContent).toContain(`Desde ${formattedFrom}`);
    fixture.destroy();
  });

  it('hides a stale summary before a query, while loading, and after an error', () => {
    for (const options of [{ hasSearched: false }, { loading: true }, { hasError: true }]) {
      const fixture = createSummary(options);
      expect(fixture.nativeElement.querySelector('section')).toBeNull();
      fixture.destroy();
    }
  });
});
