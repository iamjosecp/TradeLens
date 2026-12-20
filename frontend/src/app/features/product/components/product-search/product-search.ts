import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import type { Product } from '../../models/product';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  selector: 'app-product-search',
  templateUrl: './product-search.html',
  host: { class: 'block' },
})
export class ProductSearch {
  readonly products = input<readonly Product[]>([]);
  readonly selectedId = input<string | null>(null);
  readonly inputId = input('product-search');
  readonly labelKey = input('products.search.label');
  readonly placeholderKey = input('products.search.placeholder');
  readonly productSelected = output<Product | null>();
  readonly queryChanged = output<string>();

  protected readonly query = signal('');
  protected readonly isOpen = signal(false);
  protected readonly activeIndex = signal(0);
  protected readonly listboxId = computed(() => `${this.inputId()}-listbox`);
  protected readonly displayValue = computed(() => {
    const selectedProduct = this.products().find((product) => product.id === this.selectedId());
    return selectedProduct ? `${selectedProduct.id} · ${selectedProduct.name}` : this.query();
  });
  protected readonly results = computed(() => {
    const query = this.query().trim();
    const products = this.products();
    const matches = query
      ? products.filter((product) => matchesProduct(product, query))
      : products;
    return matches.slice(0, 8);
  });

  protected onInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.queryChanged.emit(this.query());
    this.activeIndex.set(0);
    this.isOpen.set(true);
    this.productSelected.emit(null);
  }

  protected onFocus(): void {
    this.isOpen.set(true);
  }

  protected onFocusOut(event: FocusEvent): void {
    const nextTarget = event.relatedTarget;
    const currentTarget = event.currentTarget;
    if (
      !(nextTarget instanceof Node) ||
      !(currentTarget instanceof HTMLElement) ||
      !currentTarget.contains(nextTarget)
    ) {
      this.isOpen.set(false);
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.isOpen.set(false);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.isOpen.set(true);
      this.activeIndex.update((index) => Math.min(index + 1, Math.max(this.results().length - 1, 0)));
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.activeIndex.update((index) => Math.max(index - 1, 0));
      return;
    }
    if (event.key === 'Enter' && this.isOpen()) {
      event.preventDefault();
      const product = this.results()[this.activeIndex()];
      if (product) this.selectProduct(product);
    }
  }

  protected selectProduct(product: Product): void {
    this.query.set('');
    this.isOpen.set(false);
    this.productSelected.emit(product);
  }

  protected clear(): void {
    this.query.set('');
    this.queryChanged.emit('');
    this.activeIndex.set(0);
    this.isOpen.set(false);
    this.productSelected.emit(null);
  }
}

export function matchesProduct(product: Product, query: string): boolean {
  return normalize(`${product.id} ${product.name} ${product.description}`).includes(normalize(query.trim()));
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase();
}
