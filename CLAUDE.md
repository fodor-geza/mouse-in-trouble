# Mouse in Trouble – fejlesztési jegyzet

Point & click + platform lopakodós játék (TypeScript + Vite + Canvas 2D), később Androidra.
Részletes leírás: `README.md`. A felhasználóval **magyarul** kommunikálunk; a kód kommentjei is magyarok.

## Parancsok

```bash
npm run dev        # fejlesztői szerver: http://localhost:5173
npm run typecheck  # tsc + a core külön, DOM nélkül (tsconfig.core.json)
npm run build      # typecheck + vite build
npm run test:sim   # 44 szimulált mechanika- és végigjátszási teszt – mindig zöld legyen
```

## Felépítés és szabályok

- `src/core/` – platformfüggetlen játékmag. **Nem használhat DOM-ot** (a typecheck ellenőrzi).
  - `world.ts` szimuláció, `enemies.ts` macska/kutya, `creatures.ts` galamb/bagoly,
    `lighting.ts` fény/árnyék raycast, `difficulty.ts` minden hangolható érték nehézségenként.
- `src/data/` – pályák (`levels/levelN.json`) és szövegek (`i18n/hu.json`, `en.json`).
  Új szöveg **mindkét** nyelvi fájlba kerül. Új pálya: JSON + `src/data/index.ts` LEVELS.
- `src/platform/web/` – böngészős réteg: `app.ts` ciklus és menük, `render/` rajzolás
  (`characters.ts` egér/macska/kutya/galamb/bagoly, `art.ts` tárgyak, `background.ts` zónák).
- `tests/simulation.ts` – fej nélküli botok a core-on. Új pályaszakasznál/mechanikánál
  **előbb szimulációval igazoljuk a végigjátszhatóságot** (mindhárom nehézségen), csak utána
  mondjuk késznek.

## Munkamód

- Kisebb, logikus commitok magyar üzenettel; ha egy változtatás nem tetszik a felhasználónak,
  `git revert`-tel állunk vissza (nem írjuk át a történetet). A felhasználó Git Extensions-ben nézi.
- Vizuális ellenőrzés: Chrome-ban `window.__app` (csak dev módban) – pl. `__app.world.player.x = …`
  teleport, `__app.world.lives = 99`. Nagyított karakterpróba: `await import('/src/platform/web/render/characters.ts')`
  és saját canvasra rajzolás.
- Windows + Git Bash: ékezetes/emojis szöveget tartalmazó heredoc elakadhat – nagyobb szerkesztésekhez
  Python szkriptet írunk a scratchpadba, és azt futtatjuk.
- A felhasználó képernyőképet a vágólapra tehet: PowerShell `System.Windows.Forms.Clipboard.GetImage()`
  mentéssel olvasható be.

## Állapot (2026-10-08)

- 3 pálya (éjszakai hazaút, park, piactér), nehézségi szintek, HU/EN, érintésvezérlés, szintetizált hangok.
- A **macska rajza** a `28ee226` állapotban van – a felhasználó két átdolgozást elvetett;
  a testéhez/lábaihoz csak kifejezett kérésre nyúlunk.

## Lehetséges következő lépések

- További pályák (pl. csatorna, eső: csúszós tetők, villámlás mint ideiglenes fény), új ellenfelek.
- Pontozás/csillagok (sajt, idő, észrevétlenség), mentés.
- Valódi rajzolt sprite-ok és hangfájlok a procedurális helyett.
- Android: Capacitorral becsomagolás (lásd README), vagy a core portolása Kotlinra.
