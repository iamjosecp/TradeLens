import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import { HomeExplore } from './home-explore';

describe('HomeExplore', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HomeExplore,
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

  it('presents the overview and the three focused exploration areas', () => {
    const fixture = TestBed.createComponent(HomeExplore);
    fixture.detectChanges();

    const content = fixture.nativeElement.textContent as string;
    expect(content).toContain('Choose your next view');
    expect(content).toContain('Global overview');
    expect(content).toContain('Countries');
    expect(content).toContain('Products');
    expect(content).toContain('Trade Explorer');
    fixture.destroy();
  });

  it('links to each existing application route', () => {
    const fixture = TestBed.createComponent(HomeExplore);
    fixture.detectChanges();
    const links = Array.from(fixture.nativeElement.querySelectorAll('a')) as HTMLAnchorElement[];

    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/dashboard',
      '/countries',
      '/products',
      '/trade',
    ]);
    expect(links).toHaveLength(4);
    fixture.destroy();
  });

  it('translates the section into Spanish', () => {
    const fixture = TestBed.createComponent(HomeExplore);
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();

    const content = fixture.nativeElement.textContent as string;
    expect(content).toContain('Elige tu próxima vista');
    expect(content).toContain('Panorama global');
    expect(content).toContain('Países');
    expect(content).toContain('Productos');
    expect(content).toContain('Explorador comercial');
    fixture.destroy();
  });
});
