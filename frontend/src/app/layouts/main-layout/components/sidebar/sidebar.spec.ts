import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { ContextualNavigation } from '../../navigation.config';
import { Sidebar } from './sidebar';

@Component({ template: '' })
class SidebarTarget {}

describe('Sidebar', () => {
  let fixture: ComponentFixture<Sidebar>;
  let router: Router;

  const context: ContextualNavigation = {
    titleKey: 'navigation.sections.dashboard',
    items: [
      { id: 'overview', labelKey: 'navigation.sections.dashboardOverview', icon: 'globe' },
      { id: 'flows', labelKey: 'navigation.sections.tradeFlows', icon: 'arrows' },
      { id: 'trends', labelKey: 'navigation.sections.trendsAndRankings', icon: 'chart' },
    ],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        Sidebar,
        TranslocoTestingModule.forRoot({
          langs: { en: english, es: spanish },
          preloadLangs: true,
          translocoConfig: {
            availableLangs: ['en', 'es'],
            defaultLang: 'en',
            fallbackLang: 'en',
          },
        }),
      ],
      providers: [provideRouter([{ path: 'dashboard', component: SidebarTarget }])],
    }).compileComponents();

    fixture = TestBed.createComponent(Sidebar);
    fixture.componentRef.setInput('context', context);
    fixture.componentRef.setInput('pagePath', 'dashboard');
    router = TestBed.inject(Router);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    document.documentElement.removeAttribute('lang');
  });

  it('renders the contextual section links without global or ingestion routes', () => {
    const links = fixture.nativeElement.querySelectorAll('.section-navigation a') as NodeListOf<HTMLAnchorElement>;

    expect(links).toHaveLength(3);
    expect(fixture.nativeElement.textContent).toContain('Global overview');
    expect(fixture.nativeElement.textContent).toContain('Trade flows');
    expect(fixture.nativeElement.textContent).not.toContain('Ingestions');
    expect(Array.from(links, (link) => link.getAttribute('href'))).toEqual([
      '/dashboard#overview',
      '/dashboard#flows',
      '/dashboard#trends',
    ]);
    expect(links[0].classList.contains('is-active')).toBe(true);
    expect(links[0].getAttribute('aria-current')).toBe('location');
    expect(links[0].querySelector('svg[lucideGlobe]')).not.toBeNull();
    expect(links[1].querySelector('svg[lucideArrowLeftRight]')).not.toBeNull();
    expect(links[2].querySelector('svg[lucideChartLine]')).not.toBeNull();
  });

  it('navigates to the selected section and marks it as the current location', async () => {
    const flowsLink = fixture.nativeElement.querySelector(
      'a[href="/dashboard#flows"]',
    ) as HTMLAnchorElement;

    flowsLink.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(router.url).toBe('/dashboard#flows');
    expect(flowsLink.getAttribute('aria-current')).toBe('location');
    expect(flowsLink.classList.contains('is-active')).toBe(true);
  });
});
