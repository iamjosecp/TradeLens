import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import type { Product } from '../../models/product';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  selector: 'app-product-overview',
  templateUrl: './product-overview.html',
  host: { class: 'block' },
})
export class ProductOverview {
  readonly product = input<Product | null>(null);
}
