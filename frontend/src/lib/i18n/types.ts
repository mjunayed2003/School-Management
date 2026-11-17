export type Locale = 'bn' | 'en' | 'ar';
export type Direction = 'ltr' | 'rtl';

export interface Translations {
  common: Record<string, string>;
  auth: Record<string, string>;
  nav: Record<string, string>;
  table: Record<string, string>;
  [key: string]: Record<string, string>;
}
