import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { vi } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { TradeAggregateResponse } from '../../../trade/models/trade-aggregate';
import type { CountryComparisonAggregates } from '../../services/country-explorer.facade';
import type { Country } from '../../models/country';
import { CountryComparison } from './country-comparison';

vi.mock('echarts/core', () => ({
  init: () => ({ setOption: vi.fn(), resize: vi.fn(), dispose: vi.fn() }),
  use: vi.fn(),
}));

describe('CountryComparison', () => {
  const countries: Country[] = [
    { id: 'PE', name: 'Peru', description: 'Republic of Peru' },
    { id: 'CL', name: 'Chile', description: 'Republic of Chile' },
  ];
  const leftResponse: TradeAggregateResponse = {
    content: [{
      groupBy: 'PRODUCT', datasetCode: 'DS-045409', frequency: 'A', flow: '1',
      indicator: 'VALUE_IN_EUROS', reporterId: 'PE', partnerId: null, productId: '090111',
      period: null, value: 100, observationCount: 2,
    }],
    truncated: false,
    limit: 100,
  };
  const rightResponse: TradeAggregateResponse = {
    content: [{
      ...leftResponse.content[0]!, reporterId: 'CL', value: 75, observationCount: 1,
    }],
    truncated: false,
    limit: 100,
  };
  const comparison: CountryComparisonAggregates = {
    countryIds: ['PE', 'CL'],
    responses: [leftResponse, rightResponse],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CountryComparison,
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

  function createComparison(data: CountryComparisonAggregates | null = null) {
    const fixture = TestBed.createComponent(CountryComparison);
    fixture.componentRef.setInput('comparison', data);
    fixture.componentRef.setInput('countries', countries);
    fixture.detectChanges();
    return fixture;
  }

  it('aligns values only across matching groups and matching series metadata', () => {
    const fixture = createComparison(comparison);
    const rows = Array.from(fixture.nativeElement.querySelectorAll('tbody tr')) as HTMLTableRowElement[];
    expect(rows).toHaveLength(1);
    expect(rows[0]?.textContent).toContain('090111');
    expect(rows[0]?.textContent).toContain('VALUE_IN_EUROS');
    expect(rows[0]?.textContent).toContain('100');
    expect(rows[0]?.textContent).toContain('75');
    expect(fixture.nativeElement.textContent).toContain('Peru');
    expect(fixture.nativeElement.textContent).toContain('Chile');
    expect(fixture.nativeElement.querySelector('app-echarts-canvas')).not.toBeNull();
    fixture.destroy();
  });

  it('shows missing records as a dash instead of zero', () => {
    const oneSided: CountryComparisonAggregates = {
      ...comparison,
      responses: [leftResponse, { ...rightResponse, content: [] }],
    };
    const fixture = createComparison(oneSided);
    const cells = Array.from(fixture.nativeElement.querySelectorAll('tbody tr td')) as HTMLTableCellElement[];
    expect(cells[2]?.textContent?.trim()).toBe('—');
    expect(cells[2]?.querySelector('[aria-label]')?.getAttribute('aria-label')).toBe('No matching records');
    expect(fixture.nativeElement.querySelector('app-echarts-canvas')).toBeNull();
    fixture.destroy();
  });

  it('keeps flow codes separate when aligning records', () => {
    const otherFlow = { ...leftResponse.content[0]!, flow: '2' };
    const withTwoFlows: CountryComparisonAggregates = {
      ...comparison,
      responses: [
        { ...leftResponse, content: [...leftResponse.content, otherFlow] },
        rightResponse,
      ],
    };
    const fixture = createComparison(withTwoFlows);
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(2);
    fixture.destroy();
  });

  it('discloses truncation if either aggregate result is incomplete', () => {
    const fixture = createComparison({
      ...comparison,
      responses: [leftResponse, { ...rightResponse, truncated: true }],
    });
    expect(fixture.nativeElement.textContent).toContain('One or both result sets were truncated');
    fixture.destroy();
  });

  it('offers retry on error and has an explicit unrequested state', () => {
    const emptyFixture = createComparison();
    expect(emptyFixture.nativeElement.textContent).toContain('No comparison has been requested.');
    emptyFixture.destroy();

    const errorFixture = TestBed.createComponent(CountryComparison);
    errorFixture.componentRef.setInput('hasError', true);
    errorFixture.detectChanges();
    let retried = false;
    errorFixture.componentInstance.retry.subscribe(() => (retried = true));
    expect(errorFixture.nativeElement.textContent).toContain('Country comparison could not be loaded.');
    (errorFixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(retried).toBe(true);
    errorFixture.destroy();
  });

  it('translates its not-requested state into Spanish', () => {
    const fixture = createComparison();
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Aún no se ha solicitado una comparación.');
    fixture.destroy();
  });
});
