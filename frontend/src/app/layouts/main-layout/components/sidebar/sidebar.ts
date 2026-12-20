import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, PRIMARY_OUTLET, Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideArrowLeftRight,
  LucideChartLine,
  LucideGlobe,
  LucideListFilter,
  LucideMap,
  LucideMapPin,
  LucidePackage,
  LucidePackageSearch,
  LucideScale,
  LucideTable,
} from '@lucide/angular';
import { filter, map } from 'rxjs';

import type { ContextualNavigation } from '../../navigation.config';

@Component({
  imports: [
    LucideArrowLeftRight,
    LucideChartLine,
    LucideGlobe,
    LucideListFilter,
    LucideMap,
    LucideMapPin,
    LucidePackage,
    LucidePackageSearch,
    LucideScale,
    LucideTable,
    RouterLink,
    TranslocoPipe,
  ],
  selector: 'app-sidebar',
  styleUrl: './sidebar.css',
  templateUrl: './sidebar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar {
  private readonly router = inject(Router);
  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url || '/' },
  );

  readonly context = input.required<ContextualNavigation>();
  readonly pagePath = input.required<string>();

  private readonly childPath = computed(
    () => this.router.parseUrl(this.currentUrl()).root.children[PRIMARY_OUTLET]?.segments[1]?.path,
  );
  protected readonly sectionLinksArePages = computed(
    () => this.pagePath() === 'countries' || this.pagePath() === 'products',
  );

  protected readonly activeItemId = computed(() => {
    if (this.sectionLinksArePages()) {
      const path = this.childPath();
      return path === 'compare' ? 'comparison' : path ? 'profile' : 'directory';
    }
    const fragment = this.router.parseUrl(this.currentUrl()).fragment;
    if (this.pagePath() === 'trade') {
      return fragment === 'filters' ? 'filters' : this.childPath() === 'charts' ? 'charts' : 'observations';
    }
    return fragment ?? this.context().items[0]?.id ?? null;
  });

  protected linkFor(id: string): string[] {
    const base = ['/', this.pagePath()];
    if (this.pagePath() === 'trade') {
      const charts = id === 'charts' || (id === 'filters' && this.childPath() === 'charts');
      return charts ? [...base, 'charts'] : base;
    }
    if (!this.sectionLinksArePages()) return base;
    if (id === 'comparison') return [...base, 'compare'];
    if (id === 'profile') return [...base, this.activeItemId() === 'profile' ? (this.childPath() ?? 'profile') : 'profile'];
    return base;
  }

  protected isPageLink(id: string): boolean {
    return this.sectionLinksArePages() || (this.pagePath() === 'trade' && id !== 'filters');
  }
}
