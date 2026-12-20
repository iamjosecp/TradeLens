import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Country } from '../../models/country';
import { CountryCatalog } from './country-catalog';

describe('CountryCatalog', () => {
  const countries: Country[] = [
    { id: 'PE', name: 'Peru', description: 'Republic of Peru' },
    { id: 'CL', name: 'Chile', description: 'Republic of Chile' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CountryCatalog,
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

  function createCatalog(inputs: {
    countries?: readonly Country[];
    selectedId?: string | null;
    loading?: boolean;
    hasError?: boolean;
  } = {}) {
    const fixture = TestBed.createComponent(CountryCatalog);
    fixture.componentRef.setInput('countries', inputs.countries ?? countries);
    fixture.componentRef.setInput('selectedId', inputs.selectedId ?? null);
    fixture.componentRef.setInput('loading', inputs.loading ?? false);
    fixture.componentRef.setInput('hasError', inputs.hasError ?? false);
    fixture.detectChanges();
    return fixture;
  }

  it('lists countries by name and code with their flags', () => {
    const fixture = createCatalog();
    const rows = Array.from(fixture.nativeElement.querySelectorAll('li')) as HTMLLIElement[];
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toContain('Chile');
    expect(rows[0]?.textContent).toContain('CL');
    expect(rows[0]?.querySelector('img')?.getAttribute('src')).toBe('/flags/cl.svg');
    expect(rows[0]?.textContent).not.toContain('Republic of Chile');
    expect(rows[1]?.textContent).toContain('Peru');
    fixture.destroy();
  });

  it('marks the selected country and emits its complete model', () => {
    const fixture = createCatalog({ selectedId: 'PE' });
    const selected: Country[] = [];
    fixture.componentInstance.countrySelected.subscribe((country) => selected.push(country));
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
    const peru = buttons.find((button) => button.textContent?.includes('Peru'))!;
    expect(peru.getAttribute('aria-pressed')).toBe('true');
    peru.click();
    expect(selected).toEqual([countries[0]]);
    fixture.destroy();
  });

  it('shows a loading status while countries are being fetched', () => {
    const fixture = createCatalog({ loading: true, countries: [] });
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toContain('Loading countries');
    expect(fixture.nativeElement.textContent).not.toContain('No countries are available.');
    fixture.destroy();
  });

  it('offers retry after a catalog error', () => {
    const fixture = createCatalog({ hasError: true, countries: [] });
    let retried = false;
    fixture.componentInstance.retry.subscribe(() => (retried = true));
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain(
      'Country information could not be loaded.',
    );
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(retried).toBe(true);
    fixture.destroy();
  });

  it('shows the empty state when the API returns no countries', () => {
    const fixture = createCatalog({ countries: [] });
    expect(fixture.nativeElement.textContent).toContain('No countries are available.');
    fixture.destroy();
  });

  it('translates its title into Spanish', () => {
    const fixture = createCatalog();
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Directorio de países');
    fixture.destroy();
  });
});
