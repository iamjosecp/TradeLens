import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import { TradeGlobe } from '../trade-globe/trade-globe';
import { HomeHero } from './home-hero';

@Component({
  selector: 'app-trade-globe',
  standalone: true,
  template: '<div data-trade-globe></div>',
})
class TradeGlobeStub {}

describe('HomeHero', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HomeHero,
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
    })
      .overrideComponent(HomeHero, {
        remove: { imports: [TradeGlobe] },
        add: { imports: [TradeGlobeStub] },
      })
      .compileComponents();
  });

  it('presents the localized Home message alongside the globe slot', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain(
      'See the world through trade',
    );
    expect(
      fixture.nativeElement.querySelector('app-trade-globe [data-trade-globe]'),
    ).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Source: Eurostat');
    fixture.destroy();
  });

  it('links the two hero actions to their existing routes', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const links = Array.from(
      fixture.nativeElement.querySelectorAll('nav a'),
    ) as HTMLAnchorElement[];

    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/dashboard', '/trade']);
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Explore the dashboard',
      'Explore Trade Explorer',
    ]);
    fixture.destroy();
  });

  it('translates the heading and actions into Spanish', () => {
    const fixture = TestBed.createComponent(HomeHero);
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain(
      'Observa el mundo a través del comercio',
    );
    expect(fixture.nativeElement.textContent).toContain('Explorar el panel');
    expect(fixture.nativeElement.textContent).toContain('Abrir el explorador comercial');
    fixture.destroy();
  });
});
