import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Country } from '../../models/country';
import { CountryOverview } from './country-overview';

describe('CountryOverview', () => {
  const peru: Country = { id: 'PE', name: 'Peru', description: 'Republic of Peru' };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CountryOverview,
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

  it('presents the country name, official description, and API code', () => {
    const fixture = TestBed.createComponent(CountryOverview);
    fixture.componentRef.setInput('country', peru);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Peru');
    expect(fixture.nativeElement.textContent).toContain('Republic of Peru');
    expect(fixture.nativeElement.querySelector('code')?.textContent).toBe('PE');
    fixture.destroy();
  });

  it('prompts for a country when no profile is selected', () => {
    const fixture = TestBed.createComponent(CountryOverview);
    fixture.componentRef.setInput('country', null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain('Country profile');
    expect(fixture.nativeElement.textContent).toContain('Select a country from the directory.');
    fixture.destroy();
  });
});
