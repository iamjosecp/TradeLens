import { Routes } from '@angular/router';
import { MainLayout } from './layouts/main-layout/main-layout';
import { PagePlaceholder } from './layouts/main-layout/components/page-placeholder/page-placeholder';
import { APPLICATION_PAGES } from './layouts/main-layout/navigation.config';

export const routes: Routes = [
  {
    path: '',
    component: MainLayout,
    children: APPLICATION_PAGES.map((page) => ({
      path: page.path,
      ...(page.path === '' ? { pathMatch: 'full' as const } : {}),
      ...(page.path === ''
        ? {
            loadComponent: () =>
              import('./features/home/pages/home-page/home-page').then(({ HomePage }) => HomePage),
          }
        : page.path === 'dashboard'
          ? {
              loadComponent: () =>
                import('./features/dashboard/pages/dashboard-page/dashboard-page').then(
                  ({ DashboardPage }) => DashboardPage,
                ),
            }
          : page.path === 'countries'
          ? {
              loadComponent: () =>
                import('./features/country/pages/country-page/country-page').then(
                  ({ CountryPage }) => CountryPage,
                ),
            }
          : page.path === 'products'
            ? {
                loadComponent: () =>
                  import('./features/product/pages/product-page/product-page').then(
                    ({ ProductPage }) => ProductPage,
                  ),
              }
            : page.path === 'trade'
              ? {
                  loadComponent: () =>
                    import('./features/trade/pages/trade-explorer-page/trade-explorer-page').then(
                      ({ TradeExplorerPage }) => TradeExplorerPage,
                    ),
                }
              : { component: PagePlaceholder }),
      data: {
        titleKey: page.titleKey,
        sections: page.contextualNavigation?.items ?? [],
      },
    })),
  },
];
