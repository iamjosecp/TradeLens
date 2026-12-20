import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import type { Country } from '../models/country';
import { CountryExplorerFacade } from './country-explorer.facade';

describe('CountryExplorerFacade', () => {
  const countriesUrl = '/api/v1/countries';
  const tradeUrl = '/api/v1/traders/aggregates';
  const peru: Country = { id: 'PE', name: 'Peru', description: 'Peru' };
  const chile: Country = { id: 'CL', name: 'Chile', description: 'Chile' };

  let facade: CountryExplorerFacade;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    facade = TestBed.inject(CountryExplorerFacade);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('is created with empty state', () => {
    expect(facade).toBeInstanceOf(CountryExplorerFacade);
    expect(facade.countries()).toEqual([]);
    expect(facade.selectedCountry()).toBeNull();
    expect(facade.hasNoCountries()).toBe(true);
  });

  it('loads the country catalog and records an empty result', () => {
    facade.loadCountries();
    http.expectOne({ method: 'GET', url: countriesUrl }).flush([peru, chile]);
    expect(facade.countries()).toEqual([peru, chile]);
    expect(facade.hasNoCountries()).toBe(false);

    facade.loadCountries('unknown');
    http.expectOne({ method: 'GET', url: `${countriesUrl}?name=unknown` }).flush([]);
    expect(facade.countries()).toEqual([]);
    expect(facade.hasNoCountries()).toBe(true);
  });

  it('trims country search and cancels an obsolete query', () => {
    facade.loadCountries('  peru ');
    const obsolete = http.expectOne(`${countriesUrl}?name=peru`);
    facade.loadCountries(' chile ');
    expect(obsolete.cancelled).toBe(true);
    http.expectOne(`${countriesUrl}?name=chile`).flush([chile]);
    expect(facade.countryQuery()).toBe(' chile ');
    expect(facade.countries()).toEqual([chile]);
  });

  it('stores country loading errors without throwing from the facade', () => {
    facade.loadCountries();
    http.expectOne(countriesUrl).flush({ detail: 'Unavailable' }, { status: 500, statusText: 'Server Error' });
    expect(facade.countriesError()).toMatchObject({ status: 500 });
    expect(facade.hasNoCountries()).toBe(false);
  });

  it('loads a selected country by its backend ID and clears it on request', () => {
    facade.selectCountry('PE');
    http.expectOne(`${countriesUrl}/PE`).flush(peru);
    expect(facade.selectedCountryId()).toBe('PE');
    expect(facade.selectedCountry()).toEqual(peru);

    facade.selectCountry(null);
    expect(facade.selectedCountryId()).toBeNull();
    expect(facade.selectedCountry()).toBeNull();
  });

  it('loads bounded aggregates for the selected reporter without merging filter context', () => {
    facade.selectCountry('PE');
    http.expectOne(`${countriesUrl}/PE`).flush(peru);

    expect(facade.loadTradeAggregates('PARTNER', { frequency: 'M', from: '2025-01-01' }, 250)).toBe(true);
    const request = http.expectOne((candidate) => candidate.url === tradeUrl);
    expect(request.request.params.get('reporterId')).toBe('PE');
    expect(request.request.params.get('frequency')).toBe('M');
    expect(request.request.params.get('from')).toBe('2025-01-01');
    expect(request.request.params.get('groupBy')).toBe('PARTNER');
    expect(request.request.params.get('limit')).toBe('250');
    const response = { content: [], truncated: false, limit: 250 };
    request.flush(response);
    expect(facade.tradeAggregates()).toEqual(response);
    expect(facade.hasNoTradeAggregates()).toBe(true);
  });

  it('does not request trade aggregates without a selected country', () => {
    expect(facade.loadTradeAggregates('PERIOD')).toBe(false);
    expect(facade.loadTradeAnalysis()).toBe(false);
    http.expectNone(tradeUrl);
  });

  it('loads bounded chart and map aggregates for all supported dimensions', () => {
    facade.selectCountry('PE');
    http.expectOne(`${countriesUrl}/PE`).flush(peru);
    expect(facade.loadTradeAnalysis({ frequency: 'M', from: '2025-01-01' }, 250)).toBe(true);
    const requests = http.match((candidate) => candidate.method === 'GET' && candidate.url === tradeUrl);
    expect(requests.map((request) => request.request.params.get('groupBy'))).toEqual([
      'PERIOD', 'PARTNER', 'PRODUCT', 'RELATIONSHIP', 'RELATIONSHIP',
    ]);
    for (const [index, request] of requests.entries()) {
      expect(request.request.params.get(index === 4 ? 'partnerId' : 'reporterId')).toBe('PE');
      expect(request.request.params.get('frequency')).toBe('M');
      expect(request.request.params.get('from')).toBe('2025-01-01');
      expect(request.request.params.get('limit')).toBe('250');
      request.flush({ content: [], truncated: false, limit: 250 });
    }
    expect(facade.tradeAnalysis()).toEqual({
      periods: { content: [], truncated: false, limit: 250 },
      partners: { content: [], truncated: false, limit: 250 },
      products: { content: [], truncated: false, limit: 250 },
      relationships: { content: [], truncated: false, limit: 250 },
    });
  });

  it('cancels country analysis requests when a newer date filter is applied', () => {
    facade.selectCountry('PE');
    http.expectOne(`${countriesUrl}/PE`).flush(peru);
    facade.loadTradeAnalysis({ from: '2024-01-01' });
    const obsolete = http.match((candidate) => candidate.url === tradeUrl);
    facade.loadTradeAnalysis({ from: '2025-01-01' });
    expect(obsolete).toHaveLength(5);
    expect(obsolete.every((request) => request.cancelled)).toBe(true);
    const latest = http.match((candidate) => candidate.url === tradeUrl);
    expect(latest).toHaveLength(5);
    expect(latest.every((request) => request.request.params.get('from') === '2025-01-01')).toBe(true);
    for (const request of latest) request.flush({ content: [], truncated: false, limit: 500 });
  });

  it('keeps at most four unique countries for comparison', () => {
    facade.setComparisonCountries(['PE', 'PE', 'CL', 'BR', 'ES', 'FR']);
    expect(facade.comparisonCountryIds()).toEqual(['PE', 'CL', 'BR', 'ES']);
    facade.clearSelection();
    expect(facade.comparisonCountryIds()).toEqual([]);
  });

  it('requests comparison aggregates for both selected countries with identical filters', () => {
    facade.setComparisonCountries(['PE', 'CL']);
    expect(facade.loadComparisonAggregates('PRODUCT', { frequency: 'A', indicator: 'VALUE_IN_EUROS' }, 50))
      .toBe(true);
    const requests = http.match((candidate) => candidate.method === 'GET' && candidate.url === tradeUrl);
    expect(requests).toHaveLength(2);
    expect(requests.map((request) => request.request.params.get('reporterId'))).toEqual(['PE', 'CL']);
    for (const request of requests) {
      expect(request.request.params.get('frequency')).toBe('A');
      expect(request.request.params.get('indicator')).toBe('VALUE_IN_EUROS');
      expect(request.request.params.get('groupBy')).toBe('PRODUCT');
      expect(request.request.params.get('limit')).toBe('50');
    }
    const left = { content: [], truncated: false, limit: 50 };
    const right = { content: [], truncated: false, limit: 50 };
    requests[0]!.flush(left);
    requests[1]!.flush(right);
    expect(facade.comparisonAggregates()).toEqual({
      countryIds: ['PE', 'CL'],
      responses: [left, right],
    });
  });

  it('does not request comparison aggregates until at least two countries are chosen', () => {
    facade.setComparisonCountries(['PE']);
    expect(facade.loadComparisonAggregates('PRODUCT')).toBe(false);
    http.expectNone(tradeUrl);
  });
});
