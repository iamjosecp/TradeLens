import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import { HomeFeatures } from './home-features';

describe('HomeFeatures', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HomeFeatures,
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
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('explains international analysis, countries, products, relationships, and historical data', () => {
    const fixture = TestBed.createComponent(HomeFeatures);
    fixture.detectChanges();

    const content = fixture.nativeElement.textContent as string;
    expect(content).toContain('International trade analysis');
    expect(content).toContain('Country intelligence');
    expect(content).toContain('Product classification and rankings');
    expect(content).toContain('Trade relationships');
    expect(content).toContain('Historical observations');
    expect(fixture.nativeElement.querySelectorAll('article')).toHaveLength(5);
    fixture.destroy();
  });

  it('connects each feature to the matching existing route', () => {
    const fixture = TestBed.createComponent(HomeFeatures);
    fixture.detectChanges();
    const links = Array.from(fixture.nativeElement.querySelectorAll('a')) as HTMLAnchorElement[];

    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/dashboard',
      '/countries',
      '/products',
      '/trade',
      '/dashboard',
    ]);
    fixture.destroy();
  });

  it('translates feature descriptions into Spanish', () => {
    const fixture = TestBed.createComponent(HomeFeatures);
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();

    const content = fixture.nativeElement.textContent as string;
    expect(content).toContain('Análisis del comercio internacional');
    expect(content).toContain('Inteligencia por país');
    expect(content).toContain('Clasificación y rankings de productos');
    expect(content).toContain('Relaciones comerciales');
    expect(content).toContain('Observaciones históricas');
    fixture.destroy();
  });
});
