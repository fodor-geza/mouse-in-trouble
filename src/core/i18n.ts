// Egyszerű, platformfüggetlen fordító. A szótárak JSON-ban vannak (src/data/i18n).

export type Lang = 'hu' | 'en';
export type Dict = Record<string, string>;

export const LANGS: Lang[] = ['hu', 'en'];

export class I18n {
  lang: Lang;

  constructor(private dicts: Record<Lang, Dict>, lang: Lang = 'hu') {
    this.lang = lang;
  }

  setLang(lang: Lang): void {
    this.lang = lang;
  }

  t(key: string, params?: Record<string, string | number>): string {
    let s = this.dicts[this.lang][key] ?? this.dicts.en[key] ?? key;
    if (params) {
      for (const k of Object.keys(params)) s = s.split(`{${k}}`).join(String(params[k]));
    }
    return s;
  }
}
