export interface SectionNavigationItem {
  readonly id: string;
  readonly labelKey: string;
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
        { id: 'overview', labelKey: 'navigation.sections.dashboardOverview' },
        { id: 'flows', labelKey: 'navigation.sections.tradeFlows' },
        { id: 'trends', labelKey: 'navigation.sections.trendsAndRankings' },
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
        { id: 'directory', labelKey: 'navigation.sections.countryDirectory' },
        { id: 'profile', labelKey: 'navigation.sections.countryProfile' },
        { id: 'comparison', labelKey: 'navigation.sections.countryComparison' },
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
        { id: 'catalog', labelKey: 'navigation.sections.productCatalog' },
        { id: 'product-profile', labelKey: 'navigation.sections.productProfile' },
        { id: 'markets', labelKey: 'navigation.sections.leadingMarkets' },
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
        { id: 'observations', labelKey: 'navigation.sections.tradeObservations' },
        { id: 'trade-flows', labelKey: 'navigation.sections.tradeFlows' },
        { id: 'balance', labelKey: 'navigation.sections.tradeBalance' },
      ],
    },
  },
];

const HOME_PAGE = APPLICATION_PAGES[0]!;

export function resolveApplicationPage(url: string): ApplicationPage {
  const pathname = url.split(/[?#]/, 1)[0].replace(/^\/+|\/+$/g, '');
  return APPLICATION_PAGES.find((page) => page.path === pathname) ?? HOME_PAGE;
}
