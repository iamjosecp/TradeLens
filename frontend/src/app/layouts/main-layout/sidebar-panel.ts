import {
  afterNextRender,
  Directive,
  inject,
  Injectable,
  OnDestroy,
  OnInit,
  signal,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';

@Injectable()
export class SidebarPanel {
  readonly content = signal<TemplateRef<unknown> | null>(null);
}

@Directive({ selector: 'ng-template[appSidebarPanel]' })
export class SidebarPanelContent implements OnInit, OnDestroy {
  private readonly panel = inject(SidebarPanel, { optional: true });
  private readonly template = inject<TemplateRef<unknown>>(TemplateRef);
  private readonly outlet = inject(ViewContainerRef);

  constructor() {
    if (this.panel) afterNextRender(() => this.panel?.content.set(this.template));
  }

  ngOnInit(): void {
    if (!this.panel) this.outlet.createEmbeddedView(this.template);
  }

  ngOnDestroy(): void {
    this.panel?.content.update((content) => (content === this.template ? null : content));
  }
}
