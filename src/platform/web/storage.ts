// Beállítások tárolása. Interfész mögött, hogy Androidon SharedPreferences-re cserélhető legyen.

export interface Storage {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

export const webStorage: Storage = {
  get(key) {
    try {
      return window.localStorage.getItem(`mit.${key}`);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      window.localStorage.setItem(`mit.${key}`, value);
    } catch {
      /* privát mód / letiltott tárhely – nem baj */
    }
  },
};
