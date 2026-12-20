import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, map } from 'rxjs';

import { Header } from './components/header/header';
import { Sidebar } from './components/sidebar/sidebar';
import { resolveApplicationPage } from './navigation.config';
import { SidebarPanel } from './sidebar-panel';

@Component({
  imports: [Header, NgTemplateOutlet, RouterOutlet, Sidebar, TranslocoPipe],
  providers: [SidebarPanel],
  selector: 'app-main-layout',
  styleUrl: './main-layout.css',
  templateUrl: './main-layout.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MainLayout {
  protected readonly sidebar = inject(SidebarPanel);
  private readonly router = inject(Router);
  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url || '/' },
  );

  protected readonly page = computed(() => resolveApplicationPage(this.currentUrl()));
}
