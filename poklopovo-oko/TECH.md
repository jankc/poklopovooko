# Technologie

Pravidlo, které rozhoduje všechno ostatní: **žádný build.** Hra je složka souborů.
Otevře se v prohlížeči a běží. Nic se nekompiluje, nic se nečeká.
Důvod: chceme být u hratelné věci co nejdřív a děti mají vidět změnu hned.

## Běh hry
| Co | Čím | Proč |
|---|---|---|
| 3D | **three.js 0.187.0**, lokální kopie v `vendor/` | funguje i bez internetu, zároveň to jde nahrát na web |
| Moduly | nativní ES moduly + import map v `index.html` | žádný npm, žádný bundler |
| Fyzika | **žádná** | hra je kolečka na rovině, stačí vzdálenost dvou bodů |
| UI (životy, duše, vlna, Sukovy hlášky) | obyčejné HTML + CSS přes plátno | psát text v 3D je zbytečná práce |
| Zvuk | zatím nic | děti si pak můžou samy nahrát |

three.js je jediná závislost. Nic jiného se nepřidává.

**Zvažoval jsem TypeScript a npm a nepoužil je.** Výsledkem má být složka, kterou
jde poslat kamarádovi a otevřít — build krok mezi děti a jejich hru staví nástroj,
který musí někdo udržovat. Hra vyjde kolem 1500 řádků v pěti souborech a tam se
TypeScript nevyplatí; logika, kde bugy žijí, je v `rules.js` a tu kryje `node --test`.
Až to přeroste pár tisíc řádků, přidat TypeScript jde kdykoliv a nic z toho,
co bude hotové, se kvůli tomu nepřepisuje.

## Jak se kreslí výstřižky
- **Nasvícení žádné** (`MeshBasicMaterial`). Světlo by kresbám změnilo barvy, a ty jsou dětské.
- Textury v sRGB, průhlednost přes `alphaTest` — ne míchání. Míchané průhledné plochy
  se v 3D špatně řadí a prolínaly by se.
- Výstřižky stojí kolmo na zemi a natáčejí se za kamerou jen kolem svislé osy —
  papírové loutky na jevišti.
- **Pohled je z boku** a postavy se pohybují po přímce. Kamera je blízko (7,6 m)
  se širokým záběrem místo daleko s úzkým: při stejné velikosti hrdiny to dá
  mnohem silnější perspektivu, takže scéna má hloubku a ne jen vrstvy.
- **Záběr kamery se počítá z velikosti hrdiny, ne naopak.** V kódu je zapsané,
  že hrdina zabírá čtvrtinu výšky obrazovky, a z toho se odvodí fov. Jinak by
  stačilo hrábnout do fov a postavy by se potichu zmenšily.

## Generované prostředí
`src/world.js` staví noční krajinu kódem, žádné další assety: obloha s přechodem,
hvězdy, měsíc, zvlněný terén z šumu, les jehlanů v dálce a rozhrkané kameny.
Podél herní dráhy je terén srovnaný do roviny, aby po něm šlo chodit.

Pravidlo, které drží celý vzhled pohromadě:
**prostředí je nasvícené, kresby ne.** Prostředí má materiály reagující na světlo,
výstřižky `MeshBasicMaterial`. Světlo se jich proto vůbec nedotkne a dětské barvy
zůstanou, jaké jsou — ale **kresby přesto vrhají stín svého skutečného tvaru**,
takže stojí v krajině a nevznášejí se nad ní.

Měsíc je zdroj stínů. Jeho stínová kamera obepíná jen hřiště, ne celou krajinu,
jinak by se rozlišení stínu rozteklo. `PCFSoftShadowMap` ve verzi 187 už neexistuje.

## Výroba výstřižků
Skript `tools/cutout.mjs` (node + ffmpeg, obojí už na stroji je).
Papír spojený s okrajem fotky se zprůhlední, uzavřené plochy uvnitř obrysu zůstanou.
Kolem kresby zůstane tenký bílý lem — vypadá to jako nálepka a je to záměr.

**Ověřeno na skutečných kresbách:**
- Luke, Anabeth → vyšli čistě, včetně obličeje a oblečení z holého papíru.
- Jablka a duše ve výřezech → fungují jako samostatné kousky.
- **Strom** se z původní kresby (IMG_1763) rozpadl — pastelka byla moc světlá.
  Po obtažení černým linerem (IMG_1765) vyšel celistvý včetně koruny.
- Skript si na listu **sám najde všechny samostatné kresby** a každou uloží
  oříznutou natěsno. Z jednoho listu tak padne víc postav najednou.

Pravidlo: co má **uzavřený obrys propiskou nebo fixou**, jde vystřihnout.
Pastelkové šrafování ne — je světlé a nesouvislé.

Druhá, méně zjevná podmínka je **rovné světlo při focení**. U stromu života měl
papír v rohu jas 166, zatímco pastelka uprostřed 233 — kresba byla světlejší než
prázdný papír jinde na listu. Žádný práh tohle nerozdělí. Viz `KRESBY.md`.

Jablka a duše z pastelky vyříznout nejdou — nemají uzavřený obrys.
Do první verze se kreslí kódem.

## Ovládání
Klávesnice i dotyk, obojí najednou.
- **Počítač**: hráč 1 WASD + mezerník, hráč 2 šipky + Enter. Dva u jedné klávesnice.
- **Tablet/telefon**: dvě šipky, skok a sek na obrazovce. Jeden hráč.
- Přes Pointer Events, aby to byl jeden kód pro myš i prst.

Místo páčky dvě šipky. Hraje se jen doleva a doprava, takže páčka nic nepřidá —
zato má mrtvý střed a ujíždí pod palcem. Tlačítko se trefí.

Ovládací prvky mají **vlastní „kódy kláves"** (`Dotyk:vlevo` a spol.) a sedí
v mapě prvního hráče vedle `KeyA`. Prst tím pádem dědí všechno, co už platilo
pro klávesnici — jednorázový útok, později stisknutá strana vyhrává — a v kódu
na to není jediná zvláštní větev.

**Hraje se jen na šířku.** Na výšku je vidět sotva třetina arény a nepřátelé by
přicházeli odnikud; hra se proto na tu dobu zastaví a vyzve k otočení.

## Vývoj
- Pravidla hry (vlny, Poklopovo oko, zásahy) v modulu, který **neimportuje three**.
  Díky tomu se dají spustit testem `node --test` bez prohlížeče.
- Lokální server je společný pro obě hry: `python3 ../tools/server.py`, hra běží na
  http://127.0.0.1:8124/poklopovo-oko/.
- Nasazení: složka se nahraje na GitHub Pages nebo itch.io. Nic se pro to nemění.

## Proč to vypadá 3D
Hloubku oko nepozná z perspektivy, ale z **pohybu**. Statická kamera dělá
ze scény obraz, i když 3D opravdu je. Proto:

- kamera jemně sleduje hrdinu a nepatrně se pohupuje,
- před herní dráhou stojí tmavé trsy a kameny (`popredi()` ve `world.js`),
  které se při pohybu kamery posunou mnohem víc než vzdálený les,
- nepřátelé stojí v různých hloubkách, takže se míjejí před sebou a za sebou.

## Poučení: vyvážení se měří, ale ne všechno
`tools/bot.mjs` odehraje hru bez prohlížeče a jedna z úrovní schválně ignoruje
Poklopovo oko.

**Co bot umí:** říct, jestli je hra dohratelná, jestli se dá některá vlna
vůbec dohrát a jestli má oko smysl. Bez něj bych netušil:

- že vlny nedělají stromu nic a všechno napětí leží na bossovi,
- že jelen stojí mimo dosah hráče a vlna se nedá dohrát,
- že hrdina sražený v bažině už nikdy nevstane.

**A hlavně past, na kterou se jinak nepřijde.** Obtížnost hry se překlápěla
z „nevyhratelné" na „neprohratelné" při změně rychlosti ducha z 2,5375 na 2,55 —
rozdíl půl procenta. Příčinou byl časovač jeho střemhlavu: trefoval se do
rezonance s dobou, za kterou doletí ke stromu. Žádné ladění čísel by to
nespravilo, protože chyba nebyla v číslech. Duch proto klesá podle **polohy**,
ne podle času, a od té doby se výsledky mění plynule.

Pravidlo, které z toho plyne: **když se výsledek mění skokem, nelaď číslo —
hledej rezonanci.**

**Co bot NEUMÍ: říct, jestli je hra přiměřeně těžká.** Míří plynule, drží cíl
a nikdy neudělá chybu, takže hraje líp než dítě — a hodnoty vyladěné podle něj
byly pro živého hráče nehratelné. Zkoušel jsem mu přidat lidské zpoždění, ale
podle toho, jak přesně se nastaví, vychází jednou že rychlejší hráč prohrává
víc než pomalejší, a jindy že je hra bez chyby. **Obtížnost se nastavuje podle
hraní živého člověka.** Bot k ní jen hlídá, že je hra pořád dohratelná.

## Vývojový server nesmí cachovat

`python3 -m http.server` neposílá nic proti cache, takže prohlížeč drží staré
moduly i po jejich změně. Hra se pak tváří, že úprava nezabrala — a jednou mě
to stálo půl hodiny hledání chyby, která v souborech dávno nebyla.

U téhle hry je to horší než obyčejná otrava: **obtížnost se ladí podle toho, jak
se hraje**, takže hrát starou verzi znamená dostat zpětnou vazbu na něco jiného,
než co je v kódu. Proto `../tools/server.py` — osm řádků, které přidají
`Cache-Control: no-store`.

## Herní čas po konci hry stojí

`krok()` se při `konec` nebo `vyhra` hned vrací, takže `stav.cas` zamrzne.
Prodleva, která po konci hry na chvíli ignoruje mezerník (ať poslední stisk
z boje nepřeskočí koncovou obrazovku), se podle něj počítala — a nikdy
nedopočítala. Mezerník na konci hry tedy nefungoval vůbec, přestože to
obrazovka slibovala. Odhalilo se to až tím, že jsem zmáčkl skutečnou klávesu
místo volání funkce.

Prodlevy, které mají běžet i mimo hru, měří `performance.now()`, ne `stav.cas`.

## Přibližování na tabletu hru ukončí

Rychlé ťukání na tlačítko útoku si prohlížeč přebere jako „přibliž sem".
A protože hra běží přes celou obrazovku a nedá se v ní rolovat, zvětšenou
stránku už hráč nemá jak vrátit — hra tím pro něj skončí. Není to kosmetická
vada, je to konec partie.

Jedno opatření nestačí, každý prohlížeč poslouchá něco jiného:

- `user-scalable=no` v hlavičce stránky — poslechne Android, **iOS ne**,
- `touch-action: manipulation` na stránce vypne přibližování dvojím ťuknutím
  i tam, kam hráč ťukne vedle tlačítka,
- `touch-action: none` na samotných tlačítkách,
- `preventDefault` na `touchstart` tlačítek,
- `preventDefault` na `gesturestart` a spol. — **na iOS jediná cesta, jak
  zarazit roztažení dvěma prsty**,
- `preventDefault` na `dblclick`.

Navrch hlídá `visualViewport.scale`: když se stránka přesto zvětší, naskočí
nahoře nápis, jak se vrátit zpátky. Ten nápis je zároveň signál, že zábrany
na daném prohlížeči nestačily.
