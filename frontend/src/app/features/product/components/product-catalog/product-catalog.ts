import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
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
  private readonly pageSize = 20;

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
  protected readonly pageCount = computed(() => Math.ceil(this.sortedProducts().length / this.pageSize));
  protected readonly currentPage = computed(() => Math.min(this.page(), Math.max(this.pageCount() - 1, 0)));
  protected readonly visibleProducts = computed(() => {
    const start = this.currentPage() * this.pageSize;
    return this.sortedProducts().slice(start, start + this.pageSize);
  });
  protected readonly page = signal(0);

  protected select(product: Product): void {
    this.productSelected.emit(product);
  }

  protected previousPage(): void {
    this.page.set(Math.max(this.currentPage() - 1, 0));
  }

  protected nextPage(): void {
    this.page.set(Math.min(this.currentPage() + 1, Math.max(this.pageCount() - 1, 0)));
  }
}
