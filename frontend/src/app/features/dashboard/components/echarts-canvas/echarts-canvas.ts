import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  ViewChild,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { BarChart, LineChart, PieChart } from 'echarts/charts';
import {
  AriaComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from 'echarts/components';
import { init, use } from 'echarts/core';
import type { EChartsCoreOption, EChartsType } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';

use([
  BarChart,
  LineChart,
  PieChart,
  AriaComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  CanvasRenderer,
]);

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  selector: 'app-echarts-canvas',
  template: `
    <div
      #chartContainer
      class="h-full min-h-64 w-full min-w-0"
      role="img"
      [attr.aria-label]="ariaLabel()"
      [attr.aria-hidden]="unavailable() ? 'true' : null"
    ></div>
    @if (unavailable()) {
      <p class="m-0 py-5 text-sm text-tl-muted" role="status">
        {{ 'dashboard.chart.unavailable' | transloco }}
      </p>
    }
  `,
  host: { class: 'block min-h-64 min-w-0' },
})
export class EChartsCanvas implements AfterViewInit {
  readonly options = input<EChartsCoreOption>({});
  readonly ariaLabel = input.required<string>();

  protected readonly unavailable = signal(false);

  @ViewChild('chartContainer') private chartContainer?: ElementRef<HTMLDivElement>;

  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);
  private chart?: EChartsType;
  private resizeObserver?: ResizeObserver;

  constructor() {
    effect(() => {
      const options = this.options();
      if (this.chart) {
        this.chart.setOption(options, true);
      }
    });
    this.destroyRef.onDestroy(() => this.destroyChart());
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId) || !this.chartContainer) {
      this.unavailable.set(true);
      return;
    }

    try {
      this.chart = init(this.chartContainer.nativeElement, undefined, { renderer: 'canvas' });
      this.chart.setOption(this.options(), true);
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => this.chart?.resize());
        this.resizeObserver.observe(this.chartContainer.nativeElement);
      } else {
        window.addEventListener('resize', this.resizeChart);
      }
    } catch {
      this.unavailable.set(true);
      this.destroyChart();
    }
  }

  private readonly resizeChart = (): void => {
    this.chart?.resize();
  };

  private destroyChart(): void {
    this.resizeObserver?.disconnect();
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.resizeChart);
    }
    this.chart?.dispose();
    this.chart = undefined;
  }
}
