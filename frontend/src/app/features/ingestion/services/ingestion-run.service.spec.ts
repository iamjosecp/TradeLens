import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import type { PageResponse } from '../../../shared/models/page-response';
import type { IngestionRun } from '../models/ingestion-run';
import { IngestionRunService } from './ingestion-run.service';

describe('IngestionRunService', () => {
  const endpoint = '/api/v1/ingestions';
  const run: IngestionRun = {
    id: 101,
    source: 'EUROSTAT',
    datasetCode: 'DS-045409',
    structureVersion: null,
    sourceUpdatedAt: null,
    retrievedAt: '2026-05-02T11:20:00Z',
    status: 'COMPLETED',
    recordsInserted: 12,
    recordsUpdated: 3,
    recordsQuarantined: 1,
    errors: ['Missing partner reference.'],
  };
  const firstPage: PageResponse<IngestionRun> = {
    content: [run, { ...run, id: 100 }],
    page: { number: 0, size: 20, totalElements: 2, totalPages: 1 },
  };

  let service: IngestionRunService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(IngestionRunService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => {
    expect(service).toBeInstanceOf(IngestionRunService);
  });

  it('omits pagination parameters and preserves the order returned by the server', async () => {
    const result = firstValueFrom(service.getAll());
    http.expectOne({ method: 'GET', url: endpoint }).flush(firstPage);

    await expect(result).resolves.toEqual(firstPage);
  });

  it('sends both a zero page index and the requested page size', async () => {
    const page: PageResponse<IngestionRun> = {
      ...firstPage,
      page: { ...firstPage.page, size: 10 },
    };
    const result = firstValueFrom(service.getAll(0, 10));
    const request = http.expectOne((req) => req.method === 'GET' && req.url === endpoint);
    const params = request.request.params;
    expect(params.keys().sort()).toEqual(['page', 'size']);
    expect(params.get('page')).toBe('0');
    expect(params.get('size')).toBe('10');
    request.flush(page);

    await expect(result).resolves.toEqual(page);
  });

  it('sends only the page index and returns the metadata of an empty page', async () => {
    const page: PageResponse<IngestionRun> = {
      content: [],
      page: { ...firstPage.page, number: 2 },
    };
    const result = firstValueFrom(service.getAll(2));
    http.expectOne({ method: 'GET', url: `${endpoint}?page=2` }).flush(page);

    await expect(result).resolves.toEqual(page);
  });

  it('sends only the page size when the page index is omitted', async () => {
    const page: PageResponse<IngestionRun> = {
      ...firstPage,
      page: { ...firstPage.page, size: 50 },
    };
    const result = firstValueFrom(service.getAll(undefined, 50));
    http.expectOne({ method: 'GET', url: `${endpoint}?size=50` }).flush(page);

    await expect(result).resolves.toEqual(page);
  });

  it('gets an ingestion run by its numeric ID', async () => {
    const result = firstValueFrom(service.getById(101));
    http.expectOne({ method: 'GET', url: `${endpoint}/101` }).flush(run);

    await expect(result).resolves.toEqual(run);
  });

  it('propagates a forbidden response when listing ingestion runs', async () => {
    const result = firstValueFrom(service.getAll());
    const request = http.expectOne({ method: 'GET', url: endpoint });
    request.flush(null, { status: 403, statusText: 'Forbidden' });

    await expect(result).rejects.toMatchObject({ status: 403 });
  });
});
