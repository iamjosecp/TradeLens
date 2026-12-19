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
    http.expectNone(tradeUrl);
  });

  it('keeps at most two unique countries for comparison', () => {
    facade.setComparisonCountries(['PE', 'PE', 'CL', 'BR']);
    expect(facade.comparisonCountryIds()).toEqual(['PE', 'CL']);
    facade.clearSelection();
    expect(facade.comparisonCountryIds()).toEqual([]);
  });
});
