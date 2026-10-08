// Adat-regiszter: pályák és szótárak. Androidon ugyanezek a JSON-ok mennek az assets/ mappába.
import type { Dict, Lang } from '../core/i18n';
import type { LevelDef } from '../core/types';
import en from './i18n/en.json';
import hu from './i18n/hu.json';
import level1 from './levels/level1.json';
import level2 from './levels/level2.json';
import level3 from './levels/level3.json';

export const LEVELS: LevelDef[] = [level1, level2, level3].map((l) => l as unknown as LevelDef);

export const DICTS: Record<Lang, Dict> = { hu, en };
