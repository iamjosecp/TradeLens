import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { PageResponse } from '../../../../shared/models/page-response';
import { TradePagination } from './trade-pagination';

describe('TradePagination', () => {
  const firstPage: PageResponse<never>['page'] = {
    size: 50,
    number: 0,
    totalElements: 124,
    totalPages: 3,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TradePagination,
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

  function createPagination(metadata: PageResponse<never>['page'] = firstPage, loading = false) {
    const fixture = TestBed.createComponent(TradePagination);
    fixture.componentRef.setInput('metadata', metadata);
    fixture.componentRef.setInput('loading', loading);
    fixture.detectChanges();
    return fixture;
  }

  it('uses zero-based API metadata but displays human-readable one-based pages and counts', () => {
    const fixture = createPagination(firstPage);
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Showing 1–50 of 124 observations');
    expect(text).toContain('Page 1 of 3');
    expect(
      (fixture.nativeElement.querySelector('#trade-page-size') as HTMLSelectElement).value,
    ).toBe('50');
    fixture.destroy();
  });

  it('emits zero-based previous and next page numbers at valid boundaries', () => {
    const fixture = createPagination({ ...firstPage, number: 1 });
    const pages: number[] = [];
    fixture.componentInstance.pageChanged.subscribe((page) => pages.push(page));
    const buttons = fixture.nativeElement.querySelectorAll(
      'nav button',
    ) as NodeListOf<HTMLButtonElement>;

    buttons[0]?.click();
    buttons[1]?.click();

    expect(pages).toEqual([0, 2]);
    fixture.destroy();
  });

  it('disables previous and next at the first and last pages', () => {
    const first = createPagination(firstPage);
    const firstButtons = first.nativeElement.querySelectorAll(
      'nav button',
    ) as NodeListOf<HTMLButtonElement>;
    expect(firstButtons[0]?.disabled).toBe(true);
    expect(firstButtons[1]?.disabled).toBe(false);
    first.destroy();

    const last = createPagination({ ...firstPage, number: 2 });
    const lastButtons = last.nativeElement.querySelectorAll(
      'nav button',
    ) as NodeListOf<HTMLButtonElement>;
    expect(lastButtons[0]?.disabled).toBe(false);
    expect(lastButtons[1]?.disabled).toBe(true);
    expect(last.nativeElement.textContent).toContain('Showing 101–124 of 124 observations');
    last.destroy();
  });

  it('allows only page sizes up to the API maximum and emits a selected size', () => {
    const fixture = createPagination(firstPage);
    const sizes = fixture.nativeElement.querySelectorAll(
      '#trade-page-size option',
    ) as NodeListOf<HTMLOptionElement>;
    expect(Array.from(sizes).map((option) => option.value)).toEqual(['20', '50', '100']);
    const changes: number[] = [];
    fixture.componentInstance.pageSizeChanged.subscribe((size) => changes.push(size));
    const select = fixture.nativeElement.querySelector('#trade-page-size') as HTMLSelectElement;
    select.value = '100';
    select.dispatchEvent(new Event('change', { bubbles: true }));

    expect(changes).toEqual([100]);
    fixture.destroy();
  });

  it('keeps restored page sizes visible and formats counts for the active locale', () => {
    const fixture = createPagination({
      ...firstPage,
      size: 75,
      number: 1,
      totalElements: 154,
      totalPages: 3,
    });
    const select = fixture.nativeElement.querySelector('#trade-page-size') as HTMLSelectElement;
    expect(Array.from(select.options).map((option) => option.value)).toEqual([
      '20',
      '50',
      '75',
      '100',
    ]);
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Mostrando 76–150 de 154 observaciones');
    expect(fixture.nativeElement.textContent).toContain('Página 2 de 3');
    fixture.destroy();
  });

  it('hides pagination for an empty result set and disables controls while loading', () => {
    const empty = createPagination({ size: 50, number: 0, totalElements: 0, totalPages: 0 });
    expect(empty.nativeElement.querySelector('nav')).toBeNull();
    empty.destroy();

    const loading = createPagination(firstPage, true);
    const controls = loading.nativeElement.querySelectorAll(
      'nav button, #trade-page-size',
    ) as NodeListOf<HTMLButtonElement | HTMLSelectElement>;
    expect(Array.from(controls).every((control) => control.disabled)).toBe(true);
    loading.destroy();
  });
});
