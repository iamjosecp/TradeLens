import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

import type { SectionNavigationItem } from '../../navigation.config';

@Component({
  imports: [TranslocoPipe],
  selector: 'app-page-placeholder',
  styleUrl: './page-placeholder.css',
  templateUrl: './page-placeholder.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PagePlaceholder {
  private readonly route = inject(ActivatedRoute);
  private readonly routeData = toSignal(this.route.data, { initialValue: this.route.snapshot.data });

  protected readonly titleKey = computed(() => {
    const titleKey = this.routeData()['titleKey'];
    return typeof titleKey === 'string' ? titleKey : 'navigation.home';
  });

  protected readonly sections = computed(() => {
    const sections = this.routeData()['sections'];
    return Array.isArray(sections) ? (sections as readonly SectionNavigationItem[]) : [];
  });
}
