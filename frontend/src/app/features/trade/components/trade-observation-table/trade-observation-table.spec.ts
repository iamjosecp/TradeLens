import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Country } from '../../../country/models/country';
import type { Product } from '../../../product/models/product';
import type { TradeObservation } from '../../models/trade-observation';
import type { TradeSort } from '../../services/trade-explorer.facade';
import { TradeObservationTable } from './trade-observation-table';

describe('TradeObservationTable', () => {
  const countries: Country[] = [
    { id: 'PE', name: 'Peru', description: 'Republic of Peru' },
    { id: 'DE', name: 'Germany', description: 'Federal Republic of Germany' },
  ];
  const products: Product[] = [{ id: '0901', name: 'Coffee', description: 'Coffee products' }];
  const observation: TradeObservation = {
    id: 21,
    reporterId: 'PE',
    partnerId: 'DE',
    productId: '0901',
    datasetCode: 'dataset-A',
    frequency: 'A',
    flow: 'EXP',
    indicator: 'VALUE_EUR',
    period: '2024-03-15',
    value: 1234.5,
    flag: 'provisional',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TradeObservationTable,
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

  function createTable(
    options: {
      observations?: readonly TradeObservation[];
      loading?: boolean;
      hasError?: boolean;
      hasSearched?: boolean;
      sort?: TradeSort;
    } = {},
  ) {
    const fixture = TestBed.createComponent(TradeObservationTable);
    fixture.componentRef.setInput('observations', options.observations ?? [observation]);
    fixture.componentRef.setInput('countries', countries);
    fixture.componentRef.setInput('products', products);
    fixture.componentRef.setInput('loading', options.loading ?? false);
    fixture.componentRef.setInput('hasError', options.hasError ?? false);
    fixture.componentRef.setInput('hasSearched', options.hasSearched ?? true);
    fixture.componentRef.setInput('sort', options.sort ?? 'period,desc');
    fixture.detectChanges();
    return fixture;
  }

  it('renders real observation fields with catalog names, locale formats, and source flag', () => {
    const fixture = createTable();
    const row = fixture.nativeElement.querySelector('tbody tr') as HTMLTableRowElement;
    const text = row.textContent as string;
    const expectedDate = new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date('2024-03-15T00:00:00Z'));

    expect(text).toContain('Peru');
    expect(text).toContain('PE');
    expect(text).toContain('Germany');
    expect(text).toContain('0901');
    expect(text).toContain('Coffee');
    expect(text).toContain('dataset-A');
    expect(row.querySelector('time')?.textContent).toBe(expectedDate);
    expect(text).toContain(
      new Intl.NumberFormat('en', { maximumFractionDigits: 20 }).format(1234.5),
    );
    expect(text).toContain('provisional');
    expect(row.querySelector('[title="provisional"]')).not.toBeNull();
    fixture.destroy();
  });

  it('uses the selected Spanish locale for dates and numbers', () => {
    const fixture = createTable();
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();
    const row = fixture.nativeElement.querySelector('tbody tr') as HTMLTableRowElement;

    expect(row.querySelector('time')?.textContent).toBe(
      new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date('2024-03-15T00:00:00Z'),
      ),
    );
    expect(row.textContent).toContain(
      new Intl.NumberFormat('es', { maximumFractionDigits: 20 }).format(1234.5),
    );
    fixture.destroy();
  });

  it('shows a dash for a missing statistical flag without changing the observation', () => {
    const fixture = createTable({ observations: [{ ...observation, flag: null }] });
    const row = fixture.nativeElement.querySelector('tbody tr') as HTMLTableRowElement;

    expect(row.lastElementChild?.textContent?.trim()).toBe('—');
    fixture.destroy();
  });

  it('requests only API-supported sort fields and toggles the active direction', () => {
    const fixture = createTable();
    const requested: TradeSort[] = [];
    fixture.componentInstance.sortChanged.subscribe((sort) => requested.push(sort));
    const periodHeader = fixture.nativeElement.querySelector(
      'th[aria-sort="descending"] button',
    ) as HTMLButtonElement;
    periodHeader.click();
    fixture.componentRef.setInput('sort', 'period,asc');
    fixture.detectChanges();
    (
      fixture.nativeElement.querySelector('th[aria-sort="ascending"] button') as HTMLButtonElement
    ).click();
    const headers = fixture.nativeElement.querySelectorAll(
      'th',
    ) as NodeListOf<HTMLTableCellElement>;
    const valueHeader = Array.from(headers).find((header) =>
      header.textContent?.includes('Value'),
    )!;
    (valueHeader.querySelector('button') as HTMLButtonElement).click();

    expect(requested).toEqual(['period,asc', 'period,desc', 'value,asc']);
    expect(valueHeader.getAttribute('aria-sort')).toBe('none');
    fixture.destroy();
  });

  it('announces not searched, loading, error with retry, and empty states', () => {
    const notSearched = createTable({ hasSearched: false });
    expect(notSearched.nativeElement.textContent).toContain('Choose filters and apply them');
    expect(notSearched.nativeElement.querySelector('table')).toBeNull();
    notSearched.destroy();

    const loading = createTable({ loading: true });
    expect(loading.nativeElement.querySelector('[role="status"]')?.textContent).toContain(
      'Loading trade observations',
    );
    loading.destroy();

    const errored = createTable({ hasError: true });
    const retries: undefined[] = [];
    errored.componentInstance.retry.subscribe(() => retries.push(undefined));
    expect(errored.nativeElement.querySelector('[role="alert"]')?.textContent).toContain(
      'could not be loaded',
    );
    (errored.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(retries).toHaveLength(1);
    errored.destroy();

    const empty = createTable({ observations: [] });
    expect(empty.nativeElement.textContent).toContain(
      'No trade observations match these criteria.',
    );
    expect(empty.nativeElement.querySelector('table')).toBeNull();
    empty.destroy();
  });
});
