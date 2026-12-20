import { inject } from '@angular/core';
import { Router, type Routes } from '@angular/router';

const loadProfile = () => import('./pages/country-page/country-profile-page').then(({ CountryProfilePage }) => CountryProfilePage);

export const countryRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [(route) => {
      const router = inject(Router);
      const country = route.queryParamMap.get('country');
      const compare = route.queryParamMap.get('compare');
      if (route.fragment === 'comparison' || route.fragment === 'comparison-results' || (!country && compare)) {
        return router.createUrlTree(['/countries', 'compare'], { queryParams: compare ? { compare } : {} });
      }
      return country ? router.createUrlTree(['/countries', country]) : true;
    }],
    loadComponent: () => import('./pages/country-page/country-page').then(({ CountryPage }) => CountryPage),
  },
  {
    path: 'compare',
    loadComponent: () => import('./pages/country-page/country-comparison-page').then(({ CountryComparisonPage }) => CountryComparisonPage),
  },
  { path: 'profile', loadComponent: loadProfile },
  { path: ':countryId', loadComponent: loadProfile },
];
