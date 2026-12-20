import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import { LanguageService } from '../../../../core/services/language.service';
import { ThemeService } from '../../../../core/services/theme.service';
import { Header } from './header';

@Component({ template: '' })
class NavigationTarget {}

describe('Header', () => {
  let fixture: ComponentFixture<Header>;
  let router: Router;
  let languageService: LanguageService;
  let themeService: ThemeService;
  let originalTheme: string | null;
  let originalLanguage: string | null;

  beforeEach(async () => {
    originalTheme = document.documentElement.getAttribute('data-theme');
    originalLanguage = document.documentElement.getAttribute('lang');

    await TestBed.configureTestingModule({
      imports: [
        Header,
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
        provideRouter([
          { path: '', component: NavigationTarget },
          { path: 'dashboard', component: NavigationTarget },
          { path: 'countries', component: NavigationTarget },
          { path: 'products', component: NavigationTarget },
          { path: 'trade', component: NavigationTarget },
        ]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    router = TestBed.inject(Router);
    languageService = TestBed.inject(LanguageService);
    themeService = TestBed.inject(ThemeService);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    window.localStorage.removeItem('tradeLens.theme');
    window.localStorage.removeItem('tradeLens.language');
    if (originalTheme === null) {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', originalTheme);
    }
    if (originalLanguage === null) {
      document.documentElement.removeAttribute('lang');
    } else {
      document.documentElement.setAttribute('lang', originalLanguage);
    }
  });

  it('creates the header with all public navigation links and no ingestion link', () => {
    const links = fixture.nativeElement.querySelectorAll('.primary-navigation a') as NodeListOf<HTMLAnchorElement>;

    expect(links).toHaveLength(5);
    expect(Array.from(links, (link) => link.textContent?.trim())).toEqual([
      'Home',
      'Dashboard',
      'Countries',
      'Products',
      'Trade explorer',
    ]);
    expect(fixture.nativeElement.textContent).not.toContain('Ingestions');
  });

  it('toggles and persists the theme with a matching accessible icon label', () => {
    const themeButton = fixture.nativeElement.querySelector('.theme-control') as HTMLButtonElement;

    themeButton.click();
    fixture.detectChanges();

    expect(themeService.theme()).toBe('dark');
    expect(window.localStorage.getItem('tradeLens.theme')).toBe('dark');
    expect(themeButton.getAttribute('aria-label')).toBe('Switch to light theme');
    expect(themeButton.querySelector('svg[lucideSun]')).not.toBeNull();
  });

  it('changes the selected language and translates the navigation', async () => {
    const spanishButton = fixture.nativeElement.querySelector(
      'button[aria-label="Switch language to Spanish"]',
    ) as HTMLButtonElement;

    spanishButton.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(languageService.language()).toBe('es');
    expect(window.localStorage.getItem('tradeLens.language')).toBe('es');
    expect(fixture.nativeElement.querySelector('.primary-navigation')?.textContent).toContain('Inicio');
    expect(fixture.nativeElement.querySelector('.primary-navigation')?.textContent).toContain('Explorador comercial');
  });

  it('opens the mobile navigation and closes it after selecting a route', async () => {
    const menuButton = fixture.nativeElement.querySelector('.menu-control') as HTMLButtonElement;
    menuButton.click();
    fixture.detectChanges();

    expect(menuButton.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('.primary-navigation')?.classList.contains('is-open')).toBe(true);

    const dashboardLink = fixture.nativeElement.querySelector(
      '.primary-navigation a[href="/dashboard"]',
    ) as HTMLAnchorElement;
    dashboardLink.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(router.url).toBe('/dashboard');
    expect(menuButton.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes the mobile navigation with Escape', () => {
    const menuButton = fixture.nativeElement.querySelector('.menu-control') as HTMLButtonElement;
    menuButton.click();
    fixture.detectChanges();

    fixture.nativeElement.querySelector('header')?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    fixture.detectChanges();

    expect(menuButton.getAttribute('aria-expanded')).toBe('false');
  });
});
