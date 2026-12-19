import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideRouter } from '@angular/router';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import { ThemeService } from '../../../../core/services/theme.service';
import type { IngestionRun } from '../../../ingestion/models/ingestion-run';
import { IngestionRunService } from '../../../ingestion/services/ingestion-run.service';
import type { PageResponse } from '../../../../shared/models/page-response';
import { routes } from '../../../../app.routes';

const emptyRuns: PageResponse<IngestionRun> = {
  content: [],
  page: { number: 0, size: 1, totalElements: 0, totalPages: 0 },
};

describe('HomePage', () => {
  beforeEach(async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    await TestBed.configureTestingModule({
      imports: [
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
      providers: [
        provideRouter(routes),
        {
          provide: IngestionRunService,
          useValue: { getAll: vi.fn(() => of(emptyRuns)) },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('assembles all home sections under the shared header without contextual sidebar', async () => {
    const harness = await RouterTestingHarness.create('/');
    harness.detectChanges();

    const page = harness.routeNativeElement;
    expect(page?.querySelectorAll('app-header')).toHaveLength(1);
    expect(page?.querySelector('app-sidebar')).toBeNull();
    expect(page?.querySelector('app-home-page')).not.toBeNull();
    expect(page?.querySelector('app-home-hero')).not.toBeNull();
    expect(page?.querySelector('app-home-features')).not.toBeNull();
    expect(page?.querySelector('app-home-data-overview')).not.toBeNull();
    expect(page?.querySelector('app-home-explore')).not.toBeNull();
    expect(page?.querySelector('h1')?.textContent).toContain('See the world through trade');
  });

  it('keeps the existing navigation and switches the home copy and theme', async () => {
    const harness = await RouterTestingHarness.create('/');
    TestBed.inject(TranslocoService).setActiveLang('es');
    TestBed.inject(ThemeService).setTheme('dark');
    harness.detectChanges();

    const page = harness.routeNativeElement;
    const links = Array.from(page?.querySelectorAll('main a[href]') ?? []) as HTMLAnchorElement[];
    const paths = links.map((link) => link.getAttribute('href'));

    expect(page?.querySelector('h1')?.textContent).toContain(
      'Observa el mundo a través del comercio',
    );
    expect(page?.textContent).toContain('Elige tu próxima vista');
    expect(paths).toContain('/dashboard');
    expect(paths).toContain('/countries');
    expect(paths).toContain('/products');
    expect(paths).toContain('/trade');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});
