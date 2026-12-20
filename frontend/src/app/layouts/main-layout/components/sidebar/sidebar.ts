import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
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

  protected readonly activeItemId = computed(() => {
    const fragment = this.router.parseUrl(this.currentUrl()).fragment;
    if (this.pagePath() === 'countries' && fragment === 'comparison-results') return 'comparison';
    return fragment ?? this.context().items[0]?.id ?? null;
  });
}
