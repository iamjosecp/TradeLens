import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';
import { Observable, of, throwError } from 'rxjs';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { PageResponse } from '../../../../shared/models/page-response';
import type { IngestionRun } from '../../../ingestion/models/ingestion-run';
import { IngestionRunService } from '../../../ingestion/services/ingestion-run.service';
import { HomeDataOverview } from './home-data-overview';

const completedRun: IngestionRun = {
  id: 101,
  source: 'ESTAT',
  datasetCode: 'DS-045409',
  structureVersion: null,
  sourceUpdatedAt: '2026-05-01T10:00:00Z',
  retrievedAt: '2026-05-02T11:20:00Z',
  status: 'COMPLETED',
  recordsInserted: 12000,
  recordsUpdated: 30,
  recordsQuarantined: 4,
  errors: [],
};

const latestPage: PageResponse<IngestionRun> = {
  content: [completedRun],
  page: { number: 0, size: 1, totalElements: 1, totalPages: 1 },
};

describe('HomeDataOverview', () => {
  let response$: Observable<PageResponse<IngestionRun>>;
  let getAllCalls: Array<[number | undefined, number | undefined]>;

  beforeEach(async () => {
    response$ = of(latestPage);
    getAllCalls = [];
    const serviceMock = {
      getAll: (page?: number, size?: number) => {
        getAllCalls.push([page, size]);
        return response$;
      },
    };

    await TestBed.configureTestingModule({
      imports: [
        HomeDataOverview,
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
      providers: [{ provide: IngestionRunService, useValue: serviceMock }],
    }).compileComponents();
  });

  it('uses the bounded latest-run endpoint and presents its actual metadata and counters', () => {
    const fixture = TestBed.createComponent(HomeDataOverview);
    fixture.detectChanges();

    expect(getAllCalls).toEqual([[0, 1]]);
    const content = fixture.nativeElement.textContent as string;
    expect(content).toContain('Eurostat');
    expect(content).toContain('DS-045409');
    expect(content).toContain('EU trade since 1988 by HS2, HS4, HS6 and CN8');
    expect(content).toContain('Completed');
    expect(content).toContain('12,000');
    expect(content).toContain('30');
    expect(content).toContain('4');
    expect(fixture.nativeElement.querySelector('a[href*="DS-045409"]')?.getAttribute('target'))
      .toBe('_blank');
    fixture.destroy();
  });

  it('describes an empty ingestion history without presenting invented run details', () => {
    response$ = of({
      content: [],
      page: { number: 0, size: 1, totalElements: 0, totalPages: 0 },
    });
    const fixture = TestBed.createComponent(HomeDataOverview);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No ingestion run is available yet.');
    expect(fixture.nativeElement.textContent).not.toContain('DS-045409');
    expect(fixture.nativeElement.textContent).not.toContain('Completed');
    expect(fixture.nativeElement.textContent).not.toContain('12,000');
    fixture.destroy();
  });

  it('shows a retry action on API failure and recovers when the next request succeeds', () => {
    response$ = throwError(() => new Error('API unavailable'));
    const fixture = TestBed.createComponent(HomeDataOverview);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent)
      .toContain('Latest processing details could not be loaded.');
    response$ = of(latestPage);
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(getAllCalls).toEqual([[0, 1], [0, 1]]);
    expect(fixture.nativeElement.textContent).toContain('Completed');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.destroy();
  });

  it('translates metadata and formats dates and counts in Spanish', () => {
    const fixture = TestBed.createComponent(HomeDataOverview);
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();

    const content = fixture.nativeElement.textContent as string;
    expect(content).toContain('Fuente');
    expect(content).toContain('Completada');
    expect(content).toContain('12.000');
    expect(content).toContain('DS-045409');
    fixture.destroy();
  });
});
