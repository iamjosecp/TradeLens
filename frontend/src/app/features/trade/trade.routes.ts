import { inject } from '@angular/core';
import { Router, type Routes } from '@angular/router';

const loadTradePage = () => import('./pages/trade-explorer-page/trade-explorer-page')
  .then(({ TradeExplorerPage }) => TradeExplorerPage);

export const tradeRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [(route) => route.fragment === 'charts'
      ? inject(Router).createUrlTree(['/trade', 'charts'], { queryParams: route.queryParams })
      : true],
    loadComponent: loadTradePage,
  },
  { path: 'charts', data: { visualizations: true }, loadComponent: loadTradePage },
];
