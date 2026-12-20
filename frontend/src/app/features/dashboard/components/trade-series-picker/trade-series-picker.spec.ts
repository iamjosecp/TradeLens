import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { TradeAggregate } from '../../../trade/models/trade-aggregate';
import { TradeSeriesPicker } from './trade-series-picker';

const aggregates: TradeAggregate[] = [
  {
    groupBy: 'PARTNER',
    datasetCode: 'DS-A',
    frequency: 'M',
    flow: 'EXPORT',
    indicator: 'VALUE_EUR',
    reporterId: null,
    partnerId: 'DE',
    productId: null,
    period: null,
    value: 100,
    observationCount: 2,
  },
  {
    groupBy: 'PARTNER',
    datasetCode: 'DS-A',
    frequency: 'A',
    flow: 'EXPORT',
    indicator: 'NET_MASS_KG',
    reporterId: null,
    partnerId: 'DE',
    productId: null,
    period: null,
    value: 900,
    observationCount: 1,
  },
];

describe('TradeSeriesPicker', () => {
  let fixture: ComponentFixture<TradeSeriesPicker>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TradeSeriesPicker,
        TranslocoTestingModule.forRoot({
          langs: { en: english, es: spanish },
          preloadLangs: true,
          translocoConfig: { availableLangs: ['en', 'es'], defaultLang: 'en', fallbackLang: 'en' },
        }),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(TradeSeriesPicker);
    fixture.componentRef.setInput('aggregates', aggregates);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    document.documentElement.removeAttribute('lang');
  });

  it('selects one exact series and lets the user choose a different unit/frequency', () => {
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    expect(select.options).toHaveLength(2);
    expect(select.options[0]?.textContent).toBe('DS-A · M · EXPORT · VALUE_EUR');
    expect(select.value).toBe(select.options[0]?.value);

    select.value = select.options[1]!.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedKey()).toBe(select.options[1]?.value);
  });

  it('shows the series description without a chooser when there is one compatible series', () => {
    fixture.componentRef.setInput('aggregates', aggregates.slice(0, 1));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('select')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('DS-A · M · EXPORT · VALUE_EUR');
  });
});
