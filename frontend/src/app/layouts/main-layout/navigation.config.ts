export interface SectionNavigationItem {
  readonly id: string;
  readonly labelKey: string;
  readonly icon:
    | 'globe'
    | 'arrows'
    | 'chart'
    | 'map'
    | 'pin'
    | 'scale'
    | 'package-search'
    | 'package'
    | 'filter'
    | 'table';
}

export interface ContextualNavigation {
  readonly titleKey: string;
  readonly items: readonly SectionNavigationItem[];
}

export interface ApplicationPage {
  readonly path: string;
  readonly navigationKey: string;
  readonly titleKey: string;
  readonly contextualNavigation?: ContextualNavigation;
}

export const APPLICATION_PAGES: readonly ApplicationPage[] = [
  {
    path: '',
    navigationKey: 'navigation.home',
    titleKey: 'home.title',
  },
  {
    path: 'dashboard',
    navigationKey: 'navigation.dashboard',
    titleKey: 'dashboard.title',
    contextualNavigation: {
      titleKey: 'navigation.sections.dashboard',
      items: [
        { id: 'coverage', labelKey: 'dashboard.coverage.title', icon: 'globe' },
        { id: 'filters', labelKey: 'navigation.sections.tradeFilters', icon: 'filter' },
        { id: 'visualizations', labelKey: 'dashboard.analysisTitle', icon: 'chart' },
      ],
    },
  },
  {
    path: 'countries',
    navigationKey: 'navigation.countries',
    titleKey: 'countries.title',
    contextualNavigation: {
      titleKey: 'navigation.sections.countries',
      items: [
        { id: 'directory', labelKey: 'navigation.sections.countryDirectory', icon: 'map' },
        { id: 'profile', labelKey: 'navigation.sections.countryProfile', icon: 'pin' },
        { id: 'comparison', labelKey: 'navigation.sections.countryComparison', icon: 'scale' },
      ],
    },
  },
  {
    path: 'products',
    navigationKey: 'navigation.products',
    titleKey: 'products.title',
    contextualNavigation: {
      titleKey: 'navigation.sections.products',
      items: [
        { id: 'directory', labelKey: 'navigation.sections.productCatalog', icon: 'package-search' },
        { id: 'profile', labelKey: 'navigation.sections.productProfile', icon: 'package' },
        { id: 'comparison', labelKey: 'products.comparison.title', icon: 'scale' },
      ],
    },
  },
  {
    path: 'trade',
    navigationKey: 'navigation.trade',
    titleKey: 'trade.title',
    contextualNavigation: {
      titleKey: 'navigation.sections.trade',
      items: [
        { id: 'filters', labelKey: 'navigation.sections.tradeFilters', icon: 'filter' },
        { id: 'observations', labelKey: 'navigation.sections.tradeObservations', icon: 'table' },
        { id: 'charts', labelKey: 'trade.visualizations.title', icon: 'chart' },
      ],
    },
  },
];

const HOME_PAGE = APPLICATION_PAGES[0]!;

export function resolveApplicationPage(url: string): ApplicationPage {
  const pathname = url.split(/[?#]/, 1)[0].replace(/^\/+|\/+$/g, '');
  const [base] = pathname.split('/');
  const pagePath = base === 'countries' || base === 'products' || base === 'trade' ? base : pathname;
  return APPLICATION_PAGES.find((page) => page.path === pagePath) ?? HOME_PAGE;
}
