# Zdrojové obrázky

Kresby dětí ve `sources/`. Popis podle obrázků, doplněný poznámkami od uživatele.

## IMG_1758 — Luke, bojovník (podpis "Soťi 2026")
Anime styl, propiska. Štíhlý kluk, rozcuchané špičaté vlasy, náušnice, roztrhané
tričko, přes hruď závěs na meč, rukojeť meče za pravým ramenem, ruce v kapsách
širokých kalhot. Vpravo nahoře studie hlavy z profilu.
Poznámka autorky: *"Postav ho do bojových pozic. Je to bojovník, který touží po krvi."*
→ hratelná postava, potřebuje bojové animace

## IMG_1759 — Anabeth, holka s mačetou (chibi)
Barevná fixa, velká hlava a oči. Hnědé vlnité vlasy, olivový šátek, zelený top,
maskáčové široké kalhoty, černé boty. Za zády zkřížená sekera a modrý meč,
u pásku zahnutá dýka.
→ hratelná postava / parťačka

## IMG_1760 — Poklop (kyklop) a bažina
- **Poklop**, kyklop (strašák): velká hlava, jedno spirálové oko, červené plameny na hlavě,
  žluto-černá zubatá pusa, tělo z čmáraných čar, slaměné ruce. Boss nebo silný nepřítel.
- **Kostrč**, kostlivec: stick-figure s lebkou. Běžný nepřítel.
- **Zelený duch** vylézající z náhrobku RIP. Nepřítel.
- **Bažina s bludičkami**: žlutá hmota, zelené a modré tečky = bludičky.
  Terén/hazard, bludičky jako pohyblivé světýlka.

## IMG_1761 — Krkavčice (čarodějka), ohnivý jelen, duch
- **Krkavčice**, elfí čarodějka: bledá kůže, špičaté uši, bílé vlasy, koruna, černé rukavice
  s drápy, fialové šaty, fialové kozačky. Kolem ní modrofialové runy = kouzlí.
  Boss nebo NPC.
- **Hlava ohnivého jelena** (na skenu otočená 90° po směru hod. ručiček):
  oranžové paroží, z očí dva červené lasery s rozstřikem. Nepřítel se střeleckým útokem.
- **Zelený duch** (na skenu otočený 90° proti směru hod. ručiček): trojúhelníkové oči,
  zubatá pusa, roztažené ruce, vlnitý ocas.

## IMG_1763 — Strom života
Pastelky. Tyrkysová koruna, hnědý kmen, obličej uprostřed je **suk**.
Černé/šedé obrysy = **větve a blesky**. Zelené pruhy = **liány**.
Červené ovály = **jablka, sbíratelná, přidávají hráči životy**.
Kolem stromu jsou **duše** (žluté a tyrkysové ovály — přiřazení je můj odhad).
→ centrální lokace nebo hub

## Jména
Luke, Anabeth, Krkavčice, Poklop, Kostrč.
Jména jsou volně inspirovaná Percy Jacksonem, ale **hra na to nenavazuje**.
Žádné odkazy na tu sérii, žádná řecká mytologie. Svět stavíme jen z toho, co je na kresbách:
hřbitov, bažina, strom života.
Poklop a Kostrč jsou české slovní hříčky. Pojmenování dalších věcí drž v tomhle hravém tónu.

## Výtvarný styl — rozhodnutí
Nesourodost mezi kresbami se **zachovává záměrně**. Každou postavu kreslil někdo jiný
a to má být vidět. Nesjednocovat styl, nepřekreslovat.

## Otevřené otázky
- **Role**: není řečeno, kdo je hrdina a kdo záporák. Krkavčici a Poklopa beru
  prozatím jako nepřátele, Luka a Anabeth jako hratelné. Čeká na potvrzení.
- **Lukova póza**: na kresbě má ruce v kapsách a meč na zádech — žádná bojová póza
  se z ní vytáhnout nedá. Poznámka autorky ("postav ho do bojových pozic") a pravidlo
  "nepřekreslovat" se tlučou. Řešení: dokreslí to děti.
- Nejsou žádné kresby země, oblohy ani pozadí.

---

# Hotové výstřižky (`assets/`)

Vyrobeno `tools/cutout.mjs` z fotek ve `sources/`. Všechno má průhledné pozadí
a tenký bílý lem.

| soubor | co to je | z čeho |
|---|---|---|
| `luke.png` | Luke, celá postava | IMG_1758 |
| `luke-profil.png` | Lukova hlava z profilu | IMG_1758 |
| `anabeth.png` | Anabeth | IMG_1759 |
| `krkavcice.png` | Krkavčice | IMG_1761 |
| `poklop.png` | Poklop | IMG_1764 |
| `kostrc.png` | Kostrč | IMG_1764 |
| `duch.png` | zelený duch (srovnaný do svislé polohy) | IMG_1761 |
| `jelen.png` | hlava ohnivého jelena s lasery (srovnaná) | IMG_1761 |
| `bazina.png` | bažina s bludičkami | IMG_1764 |
| `duch-nahrobek.png` | náhrobek RIP s duchem | IMG_1764 |
| `strom.png` | strom života | IMG_1765 |
| `jablko.png` | jablko (dokreslené) | `tools/doodle.mjs` |
| `duse.png` | duše (dokreslená) | `tools/doodle.mjs` |
| `runa-*.png` | runy Krkavčice | IMG_1761 |

Příkazy, kterými to vzniklo:
```
node tools/cutout.mjs sources/IMG_1765.jpeg assets/strom   --close 4
node tools/cutout.mjs sources/IMG_1764.jpeg assets/hrbitov --crop 865:1215:48:42
node tools/cutout.mjs sources/IMG_1758.jpeg assets/luke    --bri 175 --close 2
node tools/cutout.mjs sources/IMG_1759.jpeg assets/anabeth --bri 180 --sat 50 --close 2
node tools/cutout.mjs sources/IMG_1761.jpeg assets/l1761   --bri 185 --sat 50 --close 2
```

**IMG_1764 a IMG_1765 nahrazují IMG_1760 a IMG_1763** — jsou to tytéž kresby
obtažené černým linerem. Staré verze zůstávají ve `sources/` jen pro historii.

## Co ještě chybí
- **Jablka a duše** z pastelky vyříznout nejdou. Zkusil jsem to dvěma způsoby —
  podle obrysu i podle barvy. Červené jablko šlo vzít podle barvy, ale je to jen
  šmouha, nepozná se v něm jablko. Proto je `tools/doodle.mjs` dokresluje
  v barvách vzatých z IMG_1765. Až je děti nakreslí linerem, stačí přepsat ta dvě PNG.
- **Duch je slepený s náhrobkem** v `duch-nahrobek.png`. Pro hru se použije `duch.png`
  z IMG_1761, náhrobek zůstane jako kulisa.
- **Bojové pózy Luka a Anabeth** — hra je nepotřebuje, ale autorka Luka si je přála.
