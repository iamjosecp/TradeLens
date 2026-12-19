import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { TradeAggregateResponse } from '../../../trade/models/trade-aggregate';
import type { Country } from '../../models/country';
import { CountryTradeAnalysis } from './country-trade-analysis';

describe('CountryTradeAnalysis', () => {
  const countries: Country[] = [
    { id: 'PE', name: 'Peru', description: 'Republic of Peru' },
    { id: 'CL', name: 'Chile', description: 'Republic of Chile' },
  ];
  const response: TradeAggregateResponse = {
    content: [{
      groupBy: 'PARTNER',
      datasetCode: 'DS-045409',
      frequency: 'M',
      flow: '1',
      indicator: 'VALUE_IN_EUROS',
      reporterId: null,
      partnerId: 'CL',
      productId: null,
      period: null,
      value: 12500.75,
      observationCount: 12,
    }],
    truncated: false,
    limit: 100,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CountryTradeAnalysis,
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

  function createAnalysis(aggregates: TradeAggregateResponse | null = null) {
    const fixture = TestBed.createComponent(CountryTradeAnalysis);
    fixture.componentRef.setInput('aggregates', aggregates);
    fixture.componentRef.setInput('countries', countries);
    fixture.detectChanges();
    return fixture;
  }

  it('shows an honest empty state before any aggregate request', () => {
    const fixture = createAnalysis();
    expect(fixture.nativeElement.textContent).toContain('Trade aggregates have not been requested.');
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
    fixture.destroy();
  });

  it('renders group labels, source series codes, aggregate values, and counts', () => {
    const fixture = createAnalysis(response);
    const content = fixture.nativeElement.textContent as string;
    expect(content).toContain('Chile');
    expect(content).toContain('DS-045409');
    expect(content).toContain('1 · VALUE_IN_EUROS');
    expect(content).toContain('12,500.75');
    expect(content).toContain('12');
    expect(fixture.nativeElement.querySelector('table caption')?.textContent).toContain('Grouped trade values');
    fixture.destroy();
  });

  it('preserves unknown aggregate area codes instead of treating them as countries', () => {
    const aggregateResponse: TradeAggregateResponse = {
      ...response,
      content: [{ ...response.content[0]!, partnerId: 'WORLD' }],
    };
    const fixture = createAnalysis(aggregateResponse);
    expect(fixture.nativeElement.querySelector('tbody')?.textContent).toContain('WORLD');
    fixture.destroy();
  });

  it('discloses when the server truncated the grouped results', () => {
    const fixture = createAnalysis({ ...response, truncated: true, limit: 100 });
    expect(fixture.nativeElement.textContent).toContain(
      'The server returned at most 100 groups; results are incomplete.',
    );
    fixture.destroy();
  });

  it('displays the empty and error states with a retry action', () => {
    const emptyFixture = createAnalysis({ ...response, content: [] });
    expect(emptyFixture.nativeElement.textContent).toContain(
      'No grouped trade observations are available for these criteria.',
    );
    emptyFixture.destroy();

    const errorFixture = TestBed.createComponent(CountryTradeAnalysis);
    errorFixture.componentRef.setInput('hasError', true);
    errorFixture.detectChanges();
    let retried = false;
    errorFixture.componentInstance.retry.subscribe(() => (retried = true));
    expect(errorFixture.nativeElement.textContent).toContain('The trade analysis could not be loaded.');
    (errorFixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(retried).toBe(true);
    errorFixture.destroy();
  });

  it('translates its empty state into Spanish', () => {
    const fixture = createAnalysis();
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Aún no se han solicitado agregados comerciales.');
    fixture.destroy();
  });
});
