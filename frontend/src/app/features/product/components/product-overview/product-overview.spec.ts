import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Product } from '../../models/product';
import { ProductOverview } from './product-overview';

describe('ProductOverview', () => {
  const coffee: Product = {
    id: '090111',
    name: 'Coffee beans',
    description: 'Unroasted coffee beans with caffeine.',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ProductOverview,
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

  it('shows the product name, API description, and exact classification code', () => {
    const fixture = TestBed.createComponent(ProductOverview);
    fixture.componentRef.setInput('product', coffee);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Coffee beans');
    expect(fixture.nativeElement.textContent).toContain('Unroasted coffee beans with caffeine.');
    expect(fixture.nativeElement.querySelector('code')?.textContent).toBe('090111');
    fixture.destroy();
  });

  it('prompts for a product when no profile is selected', () => {
    const fixture = TestBed.createComponent(ProductOverview);
    fixture.componentRef.setInput('product', null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain('Product profile');
    expect(fixture.nativeElement.textContent).toContain('Select a product from the catalog.');
    fixture.destroy();
  });
});
