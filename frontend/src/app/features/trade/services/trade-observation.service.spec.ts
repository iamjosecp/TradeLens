import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import type { PageResponse } from '../../../shared/models/page-response';
import type { TradeAggregateResponse } from '../models/trade-aggregate';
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

  it('searches a bounded page with default page and sort parameters', async () => {
    const page: PageResponse<TradeObservation> = {
      content: [observation],
      page: { size: 50, number: 0, totalElements: 1, totalPages: 1 },
    };
    const result = firstValueFrom(service.search());
    const request = http.expectOne((candidate) =>
      candidate.method === 'GET' && candidate.url === endpoint + '/search',
    );

    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('size')).toBe('50');
    expect(request.request.params.get('sort')).toBe('period,desc');
    request.flush(page);

    await expect(result).resolves.toEqual(page);
  });

  it('sends supported search filters and retains a zero value bound', async () => {
    const page: PageResponse<TradeObservation> = {
      content: [observation],
      page: { size: 20, number: 2, totalElements: 41, totalPages: 3 },
    };
    const result = firstValueFrom(
      service.search(
        {
          reporterId: ' PE ',
          reporterName: '  peru ',
          partnerId: '  ',
          productId: '090111',
          from: '2025-01-01',
          minValue: 0,
        },
        2,
        20,
        'period,asc',
      ),
    );
    const request = http.expectOne((candidate) =>
      candidate.method === 'GET' && candidate.url === endpoint + '/search',
    );

    expect(request.request.params.get('reporterId')).toBe('PE');
    expect(request.request.params.get('reporterName')).toBe('peru');
    expect(request.request.params.has('partnerId')).toBe(false);
    expect(request.request.params.get('productId')).toBe('090111');
    expect(request.request.params.get('from')).toBe('2025-01-01');
    expect(request.request.params.get('minValue')).toBe('0');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('size')).toBe('20');
    expect(request.request.params.get('sort')).toBe('period,asc');
    request.flush(page);

    await expect(result).resolves.toEqual(page);
  });

  it('gets bounded server-side aggregates with their truncation metadata', async () => {
    const aggregateResponse: TradeAggregateResponse = {
      content: [{
        groupBy: 'PERIOD',
        datasetCode: 'EUROSTAT',
        frequency: 'M',
        flow: 'EXPORT',
        indicator: 'VALUE_IN_EUROS',
        reporterId: null,
        partnerId: null,
        productId: null,
        period: '2025-01-01',
        value: 12500.75,
        observationCount: 1,
      }],
      truncated: false,
      limit: 100,
    };
    const result = firstValueFrom(
      service.getAggregates({ reporterId: 'PE', frequency: 'M' }, 'PERIOD'),
    );
    const request = http.expectOne((candidate) =>
      candidate.method === 'GET' && candidate.url === endpoint + '/aggregates',
    );

    expect(request.request.params.get('reporterId')).toBe('PE');
    expect(request.request.params.get('frequency')).toBe('M');
    expect(request.request.params.get('groupBy')).toBe('PERIOD');
    expect(request.request.params.get('limit')).toBe('100');
    request.flush(aggregateResponse);

    await expect(result).resolves.toEqual(aggregateResponse);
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
