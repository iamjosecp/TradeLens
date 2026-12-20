import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideChartLine, LucideColumns2, LucideGlobe, LucideMap } from '@lucide/angular';

import type { DashboardView } from '../../models/dashboard-analytics';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideChartLine, LucideColumns2, LucideGlobe, LucideMap, TranslocoPipe],
  selector: 'app-dashboard-view-selector',
  templateUrl: './dashboard-view-selector.html',
  host: { class: 'block min-w-0' },
})
export class DashboardViewSelector {
  readonly view = input<DashboardView>('globe');
  readonly viewChange = output<DashboardView>();

  protected selectView(view: DashboardView): void {
    this.viewChange.emit(view);
  }
}
