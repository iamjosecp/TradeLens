import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import type { Product } from '../../models/product';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  selector: 'app-product-catalog',
  templateUrl: './product-catalog.html',
  host: { class: 'block' },
})
export class ProductCatalog {
  readonly products = input<readonly Product[]>([]);
  readonly selectedId = input<string | null>(null);
  readonly loading = input(false);
  readonly hasError = input(false);
  readonly productSelected = output<Product>();
  readonly retry = output<void>();

  protected readonly sortedProducts = computed(() =>
    [...this.products()].sort((first, second) =>
      first.name.localeCompare(second.name, undefined, { sensitivity: 'base' }) ||
      first.id.localeCompare(second.id),
    ),
  );

  protected select(product: Product): void {
    this.productSelected.emit(product);
  }
}
