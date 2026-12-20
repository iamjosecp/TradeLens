import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Country } from '../../models/country';
import { CountrySearch } from './country-search';

describe('CountrySearch', () => {
  const countries: Country[] = [
    { id: 'CI', name: "Côte d’Ivoire", description: 'Ivory Coast' },
    { id: 'CL', name: 'Chile', description: 'Republic of Chile' },
    { id: 'PE', name: 'Peru', description: 'Republic of Peru' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CountrySearch,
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

  function createSearch(
    selectedId: string | null = null,
    inputId = 'country-search',
    labelKey = 'countries.search.label',
  ) {
    const fixture = TestBed.createComponent(CountrySearch);
    fixture.componentRef.setInput('countries', countries);
    fixture.componentRef.setInput('selectedId', selectedId);
    fixture.componentRef.setInput('inputId', inputId);
    fixture.componentRef.setInput('labelKey', labelKey);
    fixture.detectChanges();
    fixture.componentInstance.countrySelected.subscribe((country) =>
      fixture.componentRef.setInput('selectedId', country?.id ?? null),
    );
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    return { fixture, input };
  }

  it('shows a labelled country search control', () => {
    const { fixture, input } = createSearch();
    expect(fixture.nativeElement.textContent).toContain('Find a country');
    expect(input.getAttribute('role')).toBe('combobox');
    fixture.destroy();
  });

  it('supports independent accessible IDs and displays an externally selected country', () => {
    const { fixture, input } = createSearch('CL', 'trade-partner-search', 'countries.country');
    expect(input.id).toBe('trade-partner-search');
    expect(input.getAttribute('aria-controls')).toBe('trade-partner-search-listbox');
    expect(input.value).toBe('Chile');
    expect(fixture.nativeElement.textContent).toContain('Country');
    input.focus();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="option"]')?.id).toBe('trade-partner-search-option-0');
    expect(fixture.nativeElement.querySelector('#trade-partner-search-option-1')?.getAttribute('aria-selected')).toBe('true');
    fixture.destroy();
  });

  it('matches names without case or accent sensitivity', () => {
    const { fixture, input } = createSearch();
    input.value = 'cote';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const options = Array.from(fixture.nativeElement.querySelectorAll('[role="option"]')) as HTMLButtonElement[];
    expect(
      options.map((option) =>
        Array.from(option.querySelectorAll('span span, :scope > span:last-child')).map((span) => span.textContent?.trim()),
      ),
    ).toEqual([["Côte d’Ivoire", 'CI']]);
    fixture.destroy();
  });

  it('matches country codes case-insensitively and clears a previous selection while typing', () => {
    const { fixture, input } = createSearch('CL');
    input.value = 'cl';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const option = fixture.nativeElement.querySelector('[role="option"]') as HTMLButtonElement;
    expect(option.textContent).toContain('Chile');
    expect(option.getAttribute('aria-selected')).toBe('false');
    fixture.destroy();
  });

  it('selects an option with the keyboard and emits the country', () => {
    const { fixture, input } = createSearch();
    const selected: Array<Country | null> = [];
    fixture.componentInstance.countrySelected.subscribe((country) => selected.push(country));
    input.focus();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    expect(selected).toEqual([countries[1]]);
    expect(input.value).toBe('Chile');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    fixture.destroy();
  });

  it('closes the suggestion list on Escape', () => {
    const { fixture, input } = createSearch();
    input.focus();
    fixture.detectChanges();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(input.getAttribute('aria-expanded')).toBe('false');
    fixture.destroy();
  });

  it('announces an empty search result', () => {
    const { fixture, input } = createSearch();
    input.value = 'no country';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No countries match your search.');
    fixture.destroy();
  });

  it('clears the query and selection', () => {
    const { fixture, input } = createSearch('PE');
    input.value = 'Peru';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const selected: Array<Country | null> = [];
    fixture.componentInstance.countrySelected.subscribe((country) => selected.push(country));
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(input.value).toBe('');
    expect(selected).toEqual([null]);
    fixture.destroy();
  });
});
