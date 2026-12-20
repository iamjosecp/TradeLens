import { isoCountryCode } from '../../../shared/country-flag/country-flag-url';
import type { Country } from './country';

const englishRegions = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });
const spanishRegions = new Intl.DisplayNames('es', { type: 'region', fallback: 'none' });

export function countryDisplayName(country: Country, language: string): string {
  const code = isoCountryCode(country.id);
  if (!code) return country.name;
  return (language === 'es' ? spanishRegions : englishRegions).of(code) ?? country.name;
}
