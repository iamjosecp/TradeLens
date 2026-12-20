import { inject } from '@angular/core';
import { Router, type Routes } from '@angular/router';

const loadProductPage = () => import('./pages/product-page/product-page').then(({ ProductPage }) => ProductPage);

export const productRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [(route) => {
      const router = inject(Router);
      const product = route.queryParamMap.get('product');
      const compare = route.queryParamMap.get('compare');
      if (route.fragment === 'markets' || (!product && compare)) {
        return router.createUrlTree(['/products', 'compare'], { queryParams: compare ? { compare } : {} });
      }
      return product ? router.createUrlTree(['/products', product]) : true;
    }],
    data: { view: 'catalog' },
    loadComponent: loadProductPage,
  },
  { path: 'compare', data: { view: 'comparison' }, loadComponent: loadProductPage },
  { path: 'profile', data: { view: 'profile' }, loadComponent: loadProductPage },
  { path: ':productId', data: { view: 'profile' }, loadComponent: loadProductPage },
];
