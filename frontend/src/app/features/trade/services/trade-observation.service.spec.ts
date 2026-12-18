import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import type { TradeObservation } from '../models/trade-observation';
import { TradeObservationService } from './trade-observation.service';

describe('TradeObservationService', () => {
  const endpoint = '/api/v1/traders';
  const observation: TradeObservation = {
    id: 101,
    reporterId: 'PE',
    partnerId: 'CL',
    productId: '090111',
    datasetCode: 'COMTRADE',
    frequency: 'A',
    flow: 'EXPORT',
    indicator: 'TRADE_VALUE',
    period: '2025-01-01',
    value: 12500.75,
    flag: null,
  };

  let service: TradeObservationService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TradeObservationService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => {
    expect(service).toBeInstanceOf(TradeObservationService);
  });

  it('gets observations without a filter', async () => {
    const result = firstValueFrom(service.getAll());
    http.expectOne({ method: 'GET', url: endpoint }).flush([observation]);

    await expect(result).resolves.toEqual([observation]);
  });

  it('sends the trimmed reporting country name filter', async () => {
    const result = firstValueFrom(service.getAll('  peRu  '));
    http.expectOne({ method: 'GET', url: `${endpoint}?name=peRu` }).flush([observation]);

    await expect(result).resolves.toEqual([observation]);
  });

  it.each(['', ' \t '])('omits a blank name filter (%j)', async (name) => {
    const result = firstValueFrom(service.getAll(name));
    http.expectOne({ method: 'GET', url: endpoint }).flush([observation]);

    await expect(result).resolves.toEqual([observation]);
  });

  it('returns an empty list when no observations match', async () => {
    const result = firstValueFrom(service.getAll('Argentina'));
    http.expectOne({ method: 'GET', url: `${endpoint}?name=Argentina` }).flush([]);

    await expect(result).resolves.toEqual([]);
  });

  it('gets an observation by its numeric ID', async () => {
    const result = firstValueFrom(service.getById(101));
    http.expectOne({ method: 'GET', url: `${endpoint}/101` }).flush(observation);

    await expect(result).resolves.toEqual(observation);
  });

  it('propagates a not-found response for an unknown observation ID', async () => {
    const problem = {
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      detail: 'Trade observation not found with id: 999',
    };
    const result = firstValueFrom(service.getById(999));
    const request = http.expectOne({ method: 'GET', url: `${endpoint}/999` });
    request.flush(problem, { status: 404, statusText: 'Not Found' });

    await expect(result).rejects.toMatchObject({ status: 404, error: problem });
  });
});
