# Mouse in Trouble 🐭

Point & click + platform játék: egy kisegér próbál hazajutni éjszaka a veszélyes városon át.
Macskák, egy láncos kutya és autók leselkednek rá. A fény elárulja, az árnyék elrejti.

> Gyerekeknek szóló játék **demója**, nem kész játék.

**▶ Játszható változat: https://fodor-geza.github.io/mouse-in-trouble/**

Magyar és angol nyelven fut (menüből váltható, a választást megjegyzi).

## Futtatás

```bash
npm install
npm run dev        # fejlesztői szerver: http://localhost:5173
npm run build      # típusellenőrzés + production build a dist/ mappába
npm run preview    # a build kipróbálása
npm run test:sim   # szimulált végigjátszási és mechanika-tesztek (fej nélkül)
```

## Irányítás

| Művelet | Billentyűzet | Egér / érintés |
|---|---|---|
| Mozgás | ← → / A D | kattints oda, ahová menjen |
| Ugrás | Szóköz / W / ↑ | ⤒ gomb (automatikusan felugrik az akadályra) |
| Lopakodás | Shift (nyomva tartva) | 🐾 gomb (kapcsoló) |
| Elbújás | ↓ / S | kattints a dobozra, bokorra, csatornarácsra |
| Tárgyhasználat | E / Enter (a legközelebbi elérhető tárgy) | kattints a tárgyra, vagy ✋ gomb |
| Tippek ki/be | H | menü / szünetmenü kapcsoló |
| Szünet | Esc / P | ❚❚ gomb |

## Játékmechanika

- **Fény és árnyék**: valós idejű 2D sugárkövetés. Minden lámpának van egy megvilágítási poligonja,
  a ládák, kukák és a pad árnyékot vetnek. Az egér *láthatósága* a pozíciójában mért fényerő
  (a HUD szem-ikonja mutatja). Lopakodva 30%-kal kevésbé látszik, elbújva egyáltalán nem.
- **Macska**: látókúpja van (a sötétben is látszik), és ezt a takarók levágják. Gyanú-mérőt tölt,
  ha lát; teljesen feltöltve üldözni kezd. Hangra (leeső konzerv, csobbanás, nagy esés) odamegy
  szimatolni. Nem tud felmászni: ha az egér magasan van, lent fújtat, aztán feladja.
- **Kutya**: alszik, a zaj ébreszti fel (futás, ugrás-landolás). Ébren a lánc hosszáig üldöz.
- **Autók**: a gyalogos gombbal 8 másodpercre megállíthatók, vagy el lehet bújni a csatornarácsokban
  (ügyes ugrással át is lehet ugrani őket).
- **Point & click**: a konzervvel elcsalható a macska, a villanydobozzal lekapcsolható a lámpa.
- **Galamb**: futva közel menve felrebben (láncreakcióban a többi is), a szárnysuhogásra a
  macskák és a kutya odajönnek. Lopakodva el lehet osonni mellettük.
- **Bagoly**: fán vagy lámpán ül, fejét forgatva lefelé figyel. A sötétben is észreveszi a
  futó egeret, és lecsap; a lopakodót az árnyékban nem látja. Búvóhely vagy fedezék megment.
- **Egérfogó** (sajtcsalival): rálépni halálos – át kell ugrani, vagy rálökött tárggyal ártalmatlanítani.
- **Tó**: beleesni halálos, ugráló köveken lehet átkelni.
- 3 pálya: 1. Éjszakai hazaút, 2. Az éjszakai park, 3. A piactér. A teljesített pálya feloldja
  a következőt (pályaválasztó a menüben).
- 8 sajt pályánként, ellenőrzőpontok.
- **Nehézség** (főmenü): Könnyű / Normál / Nehéz – életek, macskák látása és sebessége
  (Nehézen váratlanul hátranéznek), kutya érzékenysége, autók sűrűsége, gyalogos-zöld hossza
  és a zaj. Minden érték egy helyen: `src/core/difficulty.ts`.

## Architektúra (Android-portra felkészítve)

```
src/
  core/            ← platformfüggetlen játékmag, NEM használ DOM-ot
    math.ts          geometria, sugár–szakasz metszés, determinisztikus RNG
    physics.ts       AABB mozgás/ütközés, egyirányú platformok
    lighting.ts      fénypoligon (raycast) + fényerő-mintavétel
    player.ts        egér állapot és paraméterek
    enemies.ts       macska és kutya MI (állapotgépek)
    world.ts         szimuláció: update(dt, input) → állapot + események
    events.ts        GameEvent típusok (hang/effekt/UI ezekre reagál)
    input.ts         platformfüggetlen InputState
    i18n.ts          fordító
  data/            ← tiszta adat, Androidon assets/-ba másolható
    levels/level1.json
    i18n/hu.json, en.json
  platform/web/    ← csak böngésző-specifikus kód
    app.ts           fix 60 Hz-es ciklus, állapotgép (menü/játék/szünet/eredmény)
    input.ts         billentyűzet, egér, érintőgombok → InputState
    audio.ts         szintetizált hangeffektek (WebAudio), GameEvent → hang
    storage.ts       beállítások (localStorage, interfész mögött)
    ui.ts            DOM menük
    render/          Canvas 2D: háttér, karakterek, fény-kompozitálás, HUD
```

A `npm run typecheck` a `core/` mappát külön, **DOM-típusok nélkül** is lefordítja
(`tsconfig.core.json`), így nem kerülhet bele véletlenül böngészőfüggés.

A szimuláció fix időlépéses (1/60 s), az ellenfelek "véletlenje" seedelt, így az eredmény
minden platformon azonos.

### Út Androidra

1. **Gyors út – Capacitor (WebView)**: a `dist/` build változtatás nélkül fut
   (`base: './'`, érintőgombok, fekvő tájolás).
   ```bash
   npm i @capacitor/core @capacitor/cli @capacitor/android
   npx cap init "Mouse in Trouble" hu.mouseintrouble.game --web-dir dist
   npm run build && npx cap add android && npx cap open android
   ```
2. **Natív út – Kotlin**: a `core/` 1:1-ben portolható (osztályok, tiszta függvények, nincs
   böngészős függőség). A JSON-ok mehetnek az `assets/` mappába. A renderer Android `Canvas`
   API-ra képezhető: `Path` → poligon, `RadialGradient` → fénygradiens,
   `PorterDuff.Mode.DST_OUT` → a fények "kivágása" a sötétség-rétegből, `ADD` → színes fénypászma.
   A hangokat `SoundPool` játssza a `GameEvent`-ek alapján.

## Fejlesztési ötletek / következő lépések

- Valódi (rajzolt) sprite-ok és hangfájlok a procedurális placeholderek helyett
  (az `art.ts` függvényei könnyen sprite-atlaszra cserélhetők)
- További pályák (csatorna, piac, eső: csúszós tetők, villámlás mint ideiglenes fény)
- Új mechanikák: elguruló sajt mint csali, zseblámpás házmester, galamb, aki "beárul"
- Pontozás / csillagok (sajt, idő, észrevétlenség), mentés

## Címötletek

- **Mouse in Trouble** (munkacím)
- **Egérút** – a „egérutat nyer” szólásból: kimenekülni a csapdából
- **Cin-cin haza!** / **Home Sweet Hole**
