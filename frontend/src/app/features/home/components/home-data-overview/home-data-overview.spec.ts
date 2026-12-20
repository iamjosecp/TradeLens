import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import { HomeDataOverview } from './home-data-overview';

describe('HomeDataOverview', () => {
  beforeEach(async () => {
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
    }).compileComponents();
  });

  it('explains the public data without requesting ingestion history', async () => {
    const fixture = TestBed.createComponent(HomeDataOverview);
    fixture.detectChanges();
    await fixture.whenStable();

    const content = fixture.nativeElement.textContent as string;
    expect(content).toContain('Eurostat');
    expect(content).toContain('Product codes are preserved');
    expect(content).toContain('Historical coverage depends');
    expect(fixture.nativeElement.querySelectorAll('dt')).toHaveLength(4);
  });

  it('translates the source and coverage information into Spanish', async () => {
    const fixture = TestBed.createComponent(HomeDataOverview);
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();
    await fixture.whenStable();

    const content = fixture.nativeElement.textContent as string;
    expect(content).toContain('Fuente');
    expect(content).toContain('Los códigos de producto se conservan');
    expect(content).toContain('La cobertura histórica depende');
  });
});
