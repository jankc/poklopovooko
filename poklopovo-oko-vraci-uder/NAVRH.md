# Poklopovo oko vrací úder

Při vývoji se hra jmenovala „Hora jménem Poklop". Přejmenovaná je, aby navazovala na první hru.
Rozcestník obou her je `../index.html`, jejich přebaly dělá `../tools/obaly.mjs`.

Nástupce hry Poklopovo Oko (`../doodle-game`). Celá ve 3D, v prohlížeči,
pro jednoho hráče, pro děti 8–12 let. Kresby z první hry jsou jen předloha.

**Krkavčice nechala Poklopa vyrůst do velikosti hory a poslala ho rozšlápnout
strom života. Musíš na něj za chůze vylézt a zastavit ho.** Poklop je zároveň
boss i celý level.

## Rozhodnuto
- Obr je level a na konci se **zachrání**, nezabíjí.
- Jeden hráč. Vybere si Luka, nebo Anabeth. Liší se jen vzhledem, zbraní a švihem, trasa je pro oba stejně těžká.
- Všechno zadarmo. Poklop, postavy a strom se modelují výpočtem přímo v kódu, tvrdé předměty
  (meč, náhrobky, věž) v Scultě. Hýbe jimi kód. Kresby se nenahrávají do žádné služby na 3D modely.
- Kamera se vede sama. Ovládání: pohyb, skok (podržením ve vzduchu plachtíš), sek.
- Pád není smrt, ale něco stojí: duch chytí hrdinu třikrát a vrátí ho na poslední mech.
  Nový mech mu jedno chycení přidá. Když už sílu nemá, udrží ho až o mech níž (návrat na chodidlo byl moc přísný).
- V jednom skoku unese duch hrdinu jen kousek. Celou cestu ho nese jen z dlaně na hlavu.

## Průběh
Poklop měří 140 m a trasa vede kolem celého těla. Mechů je dvanáct, úsek začíná na každém z nich.

| Úsek | Kde | Co tam je |
|---|---|---|
| Chodidlo | zadní strana nohy | drolivá sláma na kývajícím se lýtku |
| Koleno | mezi nohama, stehno | přeskok na druhé koleno, kamení při lezení nahoru |
| Opasek | záda | houpačka, kostrči |
| Bok | bok a břicho | zasouvající se žebra, houpání na lanech |
| Břicho | zepředu, pak pod paží | přeskok mezi liánami, vlna knoflíků, drolivý most, na kterém se nesmí zastavit |
| Záda | záda | pěst na úzké římse, přeskoky mezi liánami |
| Lopatka | páteř | zajíždějící obratle, kamení při lezení stranou |
| Rameno | paže | oko s úkryty, kostrči mezi nimi |
| Dlaň | vzduch | dlaň hrdinu zvedne a on letí k obličeji |
| Tlama | zuby pod okem | oko z bezprostřední blízkosti, výdech vynese hrdinu nahoru |
| Obočí | čelo a spánek | hýbající se obočí, dvě náušnice, drolivé vlasy |
| Temeno | hlava | souboj s Krkavčicí |

Chybí zatím úvodní jízda na jelenovi.

### Souboj s Krkavčicí
Pravidla jsou v `src/boj.js`. Vznáší se ve štítu a kolem ní krouží tři runy, které drží Poklopa v hypnóze.
Meč na ni nestačí, hráč musí **odpálit její kouli zpátky**. Omráčená spadne, a kdo k ní doběhne a sekne, rozbije runu.
- 1. kolo: jen koule. 2. kolo: přibude vlna, která se přeskakuje, a dva kostrči, kouli jednou vrátí.
  3. kolo: přibude Poklopova pěst a třetí kostrč, kouli vrátí dvakrát.
- Útoky chodí po jednom a každý se předem ohlásí. Na odpal i na skok je přes půl vteřiny, hlídají to testy.
- Zásah kouzlem stojí jednu sílu ducha. Kdo už žádnou nemá, začne znovu to samé kolo s plnou silou. Rozbité runy
  zůstanou a o mech níž se tu nepadá.

Rozhled kamery přeskočí jen Escape a hrozby při něm stojí. Seká se klávesou F nebo myší.

**Pauza:** klávesa P nebo Escape (při rozhledu ho Escape jen přeskočí), Start na ovladači, tlačítko v pravém horním rohu.
Hra se pozastaví i sama, když hráč přepne jinam nebo se odpojí ovladač.

**Ovládání** je celé v `src/ovladani.js`, pravidla nevědí, čím se hraje:
- iPad a telefon: vlevo páčka, která vznikne tam, kde palec dosedne, vpravo Skok a Sek. Šipky z první hry
  nestačí, tady se chodí všemi směry. Hraje se na šířku, na výšku hra počká. Rozhled přeskočí tlačítko.
- Herní ovladač: páčka nebo kříž, spodní tlačítko skok, levé (i pravé a zadní) sek, Start přeskočí rozhled.
- Páčka určuje jen směr, rychlost je vždycky plná. Na liáně zná osm směrů jako klávesnice.
- Rady pojmenují tlačítka podle toho, čím se zrovna hraje.

Na zubech oko v klidu spí. Jakmile se začne otevírat, setmí se a jeho světlo ukáže, kde je stín bílých kamenů. Výdech ukazují šipky a koho jednou chytí, toho donese až nahoru.

### Překážky se neopakují jako kopie
Každá je nejvýš **třikrát** a pokaždé se hraje jinak. Liány jsou cesta, ne překážka. Kde liána vede na římsu, prochází jí zarostlým otvorem; hrdina nikdy neobchází převis vzduchem.

| Překážka | 1 | 2 | 3 |
|---|---|---|---|
| Drolivá sláma | schody na kývající se noze | dlouhý most, běh bez zastavení | vlasy nad propastí |
| Houpačka | stojí se na ní | lana, na kterých se visí | dvě náušnice proti sobě |
| Kostrči | hlídka na opasku | na paži, zatímco hledá oko | vyčaruje je Krkavčice, drtí je i pěst |
| Pěst | úzká římsa, uhýbá se do stran | volná plocha, uhýbá se všemi směry | |
| Oko | úkryty na paži | přímo nad hlavou, stín pod pyskem a za klem | |
| Zasouvací římsy | žebra ve vlně | obratle na střídačku | |
| Výtahy | vlna knoflíků | obočí | |
| Kamení | leze se nahoru, padá na hrdinu | leze se stranou, padá před něj | |
| Jen jednou | přeskok kolen, let z dlaně, výdech | | |

**Zvrat:** spirála v oku znamená, že zhypnotizovaný je sám Poklop. Hrdina ho
probudí a Poklop Krkavčici odfoukne.

## Závěrečný film

Po třetí runě běží asi 45 vteřin dlouhý film. Escape, Start nebo tlačítko Přeskočit vedou rovnou na výsledek, P ho zastaví.

1. Poklop se probudí: spirála se odvine a po mrknutí má laskavé zelené oko.
2. Nadechne se a Krkavčici odfoukne až do bažiny.
3. Donese hrdinu na dlani ke stromu života. Poslední skok zmáčkne hráč sám; když to do pěti vteřin neudělá, vezme ho duch.
4. Jakmile se hrdina stromu dotkne, rozběhne se od něj po krajině vlna: rozední se, les rozkvete a Poklop obroste květy od nohou po rohy.
5. Poklop si sedne a na jeho dlani tancují Luke, Anabeth, duch i kostrči.
6. Krkavčice vyleze z bláta a dupe, na hlavě jí vykvete kytka. Poklop mrkne na hráče.

Kdy se co stane, je v `src/finale.js` (`CASTI`), jak to vypadá v `src/konec.js` a rozkvět materiálů v `src/latky.js`.
Všechno se počítá jen z času filmu, takže přeskočení skončí stejným obrazem jako celý film.

Zelené fleky z kresby Poklopa jsou **mechové ostrovy**: odpočinek a místo návratu.

## Vzhled
**Kresby jsou jen předloha.** Bere se z nich, podle čeho postavu poznáš (Poklop: rohy, spirálové oko
s řasami, žluté a černé zuby, mech, dlouhé prsty, rozšířené nohy), zbytek má být propracovanější.
Pohádkový soumrak: měsíc za kamerou, záře u stromu života, svítící houby, runy a oko.
Strašidelné, ale milé. Žádná krev.

**Postavy** mají společnou kostru (`kostra` v `src/postavy.js`), takže je hýbe stejná animace. Luke je na kresbě
jen propiskou, barvy vybral uživatel: blond, modré tričko, béžové kalhoty. V menu stojí obě postavy na prvním mechu,
rozestup v `nastup` (`src/pohled.js`) musí sedět s tlačítky v `index.html`. Volba zůstává v adrese (`#luke`).

- `src/telo.js` — Poklopovo tělo jako funkce vzdálenosti. U trasy se přimkne ke kvádrům z pravidel,
  dál se smí vyklenout. Test hlídá, že kůže nezasahuje tam, kde hrdina stojí nebo leze.
- `src/kulisy.js` — římsy, liány, zuby, kosti a srst. Úkryty musí vyplnit svůj kvádr, jinak by stín oka lhal.
- `src/latky.js` materiály, `src/krajina.js` obloha, les a strom, `src/postavy.js` hrdinka, duch, kostrči a oko.
- `tools/modely.sculta` → `node tools/modely.mjs` → `src/modely.js`.
- Ladění: `?kvadry` v adrese ukáže kvádry z pravidel přes hotový obraz.

## Co ukázalo první hraní
Šedá zkouška byla **moc snadná a krátká**, hrdina **procházel římsami** a **strom života
nebyl skoro vidět**. Proto:
- delší trasa s nástrahami: přeskok mezi kráčejícíma nohama, houpačka, kostrči, drolící
  se sláma, plácající ruka, oko s úkryty a runy na temeni,
- na římsu se přelézá zvenku a test hlídá, že se hrdina do obra nezaboří,
- úvodní záběr na strom, rozhled na nových meších a limit: Poklop dojde ke stromu (tehdy za 10 minut).

Druhé hraní: **duch hru moc zjednodušoval**, **ruce se nedalo uhnout** a **na paži nebylo poznat,
jestli je hrdina schovaný**. Proto má duch omezenou sílu, z ruky je menší pěst se stínem, který
nejdřív sleduje (žlutá) a pak stojí (červená), a oko doopravdy svítí: kde je stín, tam nevidí.

Třetí hraní: hra byla pořád **malá a krátká**. Obr je proto 2,5× vyšší, trasa vede kolem celého
těla a bot ji leze třikrát déle (196 s místo 66 s). Limit je 20 minut.

Bot (`test/bot.js`) pozná, jestli se trasa dá vylézt. Obtížnost se ladí podle dětí.

## Postup
1. **Šedá zkouška** — kráčející obr, lezení, skok, plachtění, kamera. Hotová.
   Otázka, na kterou odpovídá: baví lézt po obrovi i bez grafiky?
2. **Vzhled** — Poklop, krajina a Anabeth v celé trase. *Teď.*
   Otázka: stačí kvalita modelů?
3. Luke a výběr postavy (hotovo), Krkavčice (hotovo), jízda na jelenovi.
