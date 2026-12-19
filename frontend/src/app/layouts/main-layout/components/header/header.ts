import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, ViewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideMenu, LucideMoon, LucideSun, LucideX } from '@lucide/angular';
import { RouterLink, RouterLinkActive } from '@angular/router';

import type { Language } from '../../../../core/models/language';
import { LanguageService } from '../../../../core/services/language.service';
import { ThemeService } from '../../../../core/services/theme.service';
import { APPLICATION_PAGES } from '../../navigation.config';

@Component({
  imports: [
    LucideMenu,
    LucideMoon,
    LucideSun,
    LucideX,
    MatButtonModule,
    RouterLink,
    RouterLinkActive,
    TranslocoPipe,
  ],
  selector: 'app-header',
  styleUrl: './header.css',
  templateUrl: './header.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Header {
  private readonly themeService = inject(ThemeService);
  private readonly languageService = inject(LanguageService);

  @ViewChild('menuButton') private menuButton?: ElementRef<HTMLButtonElement>;

  protected readonly theme = this.themeService.theme;
  protected readonly language = this.languageService.language;
  protected readonly mobileNavigationOpen = signal(false);
  protected readonly navigation = APPLICATION_PAGES.map((page) => ({
    path: page.path ? `/${page.path}` : '/',
    labelKey: page.navigationKey,
  }));

  protected toggleTheme(): void {
    this.themeService.toggleTheme();
  }

  protected selectLanguage(language: Language): void {
    void this.languageService.setLanguage(language);
  }

  protected toggleMobileNavigation(): void {
    this.mobileNavigationOpen.update((isOpen) => !isOpen);
  }

  protected closeMobileNavigation(): void {
    if (!this.mobileNavigationOpen()) {
      return;
    }

    this.mobileNavigationOpen.set(false);
    queueMicrotask(() => this.menuButton?.nativeElement?.focus());
  }
}
