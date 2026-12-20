import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { DashboardView } from '../../models/dashboard-analytics';
import { DashboardViewSelector } from './dashboard-view-selector';

describe('DashboardViewSelector', () => {
  let fixture: ComponentFixture<DashboardViewSelector>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        DashboardViewSelector,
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
    }).compileComponents();
    fixture = TestBed.createComponent(DashboardViewSelector);
    fixture.detectChanges();
  });

  afterEach(() => document.documentElement.removeAttribute('lang'));

  it('renders all four view modes with a single selected state', () => {
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('[role="group"] button'),
    ) as HTMLButtonElement[];

    expect(buttons.map((button) => button.textContent?.trim())).toEqual([
      'Map',
      'Globe',
      'Analytics',
      'Split',
    ]);
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'false',
      'false',
    ]);
    expect(buttons.map((button) => button.classList.contains('bg-tl-action'))).toEqual([
      false,
      true,
      false,
      false,
    ]);
    expect(buttons[1]?.classList.contains('text-tl-on-action')).toBe(true);
  });

  it('emits the selected presentation without changing the selected filter state', () => {
    const viewChanged = vi.fn<(view: DashboardView) => void>();
    fixture.componentInstance.viewChange.subscribe(viewChanged);

    const mapButton = fixture.nativeElement.querySelector(
      'button[aria-pressed="false"]',
    ) as HTMLButtonElement;
    mapButton.click();
    fixture.detectChanges();

    expect(viewChanged).toHaveBeenCalledExactlyOnceWith('map');
    expect(fixture.componentInstance.view()).toBe('globe');
  });
});
