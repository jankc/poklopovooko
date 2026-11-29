# Plán

Hra: **Poklopovo Oko**. Papírové výstřižky z dětských kreseb stojí v 3D scéně
kolem stromu. Hráč odráží vlny nepřátel, poslední je Poklop. Podrobnosti v `DESIGN.md`,
technologie v `TECH.md`, zdrojové kresby v `ASSETS.md`.

Všech 13 kousků je hotových — viz [docs/prehled.png](docs/prehled.png).

---

## 1. Rozhodnutí, která v návrhu chyběla

Dodělal jsem je, aby se dalo stavět. **Projdi je a oprav, co je jinak.**

### Prohra a životy
- **Strom má vlastní život.** Nepřítel, který k němu dojde, z něj ukousne.
  Spadne strom → konec hry. To je jediná prohra.
- **Hrdina má tři srdce.** Když je ztratí, lehne si a za pět vteřin vstane s jedním.
  Nezemře nadobro — jinak by desetiletý hráč půlku hry jen koukal.
- **Jablko vrátí hrdinovi jedno srdce.** Rostou na stromě a dorůstají pomalu.

### Finále
V první verzi je boss **Poklop**. Krkavčice je ve hře od začátku — posílá vlny,
komentuje, je vidět nad arénou — ale **nebojuje se s ní**.
Souboj s Krkavčicí je přirozené pokračování, ne součást první verze.

### Poklopovo oko
Kresba je zepředu a oko se na ní otočit nedá — zkoušel jsem ho vyříznout, je
propletené s čárami na hlavě. Takže:
- „Dívá se" je **stav celé hry**, ne směr pohledu. Platí pro oba hráče najednou.
- **Varování asi vteřinu předem**: Poklop se napřímí, zvětší a rozsvítí se kolem něj kruh.
  Zvuk v první verzi není, takže to musí být vidět.
- **Zamrznutí = žádný pohyb a žádný útok.** Kdo se pohne, přijde o srdce.
- **NPC parťák zamrzat nemusí.** Hráč ho neovládá, vypadalo by to jen rozbitě.

### Vzhled světa
**Tmavá země a tmavá obloha.** Není to jen nálada hřbitova a noční bažiny —
Luke je nakreslený skoro celý na holém bílém papíře a na světlé zemi by zmizel.
Na přehledu výše je vidět, že na tmavé všech jedenáct výstřižků drží.

---

## 2. Milníky

Každý končí něčím, co jde spustit a zahrát. Pořadí je podle rizika: co se může
nejdřív ukázat jako slepá ulička, to je dřív.

### M1 — Jeviště  ✅ hotovo
Scéna, kamera, země, obloha. Všech třináct kousků stojí na svém místě.
Pohled z boku jako u plošinovky, hrdina zabírá zhruba čtvrtinu výšky obrazovky.
Kolem je generovaná noční krajina (`src/world.js`) — terén, les, měsíc, hvězdy —
a kresby do ní vrhají stíny, takže v ní stojí a netrčí ve vzduchu.
Velikosti v jedné tabulce (soubor, výška ve světě, stojí/leží, poloměr).
Bažina leží naplocho na zemi, ostatní stojí.
*Nic se nehýbe. Jde jen o to vidět, že to spolu vypadá dobře.*
**Kontrola:** snímek obrazovky, čistá konzole. — oboje prošlo.

### M2 — Výřez  ✅ hotovo
Jeden hrdina, chodí. Kostrč k němu jde. Výpad a seknutí. Padá duše, sbírá se.
Tři srdce, konec, restart. 24 testů v `test/rules.test.js`.
**Děti to zatím nehrály.**
*Tady to děti poprvé zahrají.* Když výpad s rukama v kapsách nebude vypadat jako
boj, chci to vědět teď, ne až bude hotová půlka hry.
**Kontrola:** `node --test`, snímek, čistá konzole.

### M3 — Vlny  ✅ hotovo
Pět vln, Suk hlásí a komentuje, jablka na stromě, život stromu.
Přibývají duch a ohnivý jelen. Okraj arény je bažina — kdo do ní vleze, zpomalí
a ubývá mu život, bludičky ho tam lákají.

Nepřátelé **jdou po stromu, ne po hráči** — hráče napadnou, jen když jim stojí
v cestě. To je podstatná změna proti M2 a dělá z hry obranu, ne souboj.

Vyváženo botem (`node tools/bot.mjs`, 20 partií na každou úroveň obratnosti):
zkušený hráč vyhraje vždy, nepozorný skoro nikdy. Hra trvá kolem minuty.
**Děti to zatím nehrály.**

### M4 — Poklop  ✅ hotovo
Boss, oko, varování, zamrzání. Obrazovka po výhře.
Poklop přichází sám, až je po pěti vlnách, a hra končí až jeho pádem.

Oko je stav celé hry (`klid` → `varování` → `dívá se`), ne směr pohledu —
kresba je zepředu a oko se na ní otočit nedá. Trestá se **vstup, ne pohyb**:
kdo za pohledu zmáčkne cokoliv, přijde o srdce a stejně se nepohne. Kdyby se
pohnul, srdce by si koupil jako vstupenku k volnému bušení.

Ověřeno botem: dokonalý hráč, který oko **ignoruje**, prohrál 20× z 20.
Poslušný vyhrál 20× z 20. Oko tedy není ozdoba.

*Doplněno po zlehčení hry:* po něm bot vyhraje i s ignorovaným okem, jen mu
na stromě zbyde 88 % místo 100 %. Ta čísla neznamenají, že oko přestalo platit —
znamenají, že bot mezitím zesílil (drží cíl, nepřepíná zbytečně) a hra zlehčila.
Přesně proto se podle něj obtížnost nenastavuje, viz `TECH.md`.
**Děti to zatím nehrály.**

### Po první zpětné vazbě
Výpad prý nevypadá jako boj (necháno), ale vadil **krátký dosah** a **chybějící skok**.
Obojí doplněno, a hra tím dostala svislý rozměr: zásah platí, jen když se hrdina
a nepřítel potkají i výškou. Z toho plyne, že jde přeskočit nepřítele, přeskočit
jelenovu střelu i doskočit na ducha.

Přibylo taky, že je **ubývající život vidět na samotném stromě** — vybledne,
svěsí se, nakloní, mýtina kolem něj tmavne a při každém kousnutí sebou trhne.

### M5 — Dva hráči  ✅ hotovo
Hra začíná výběrem: **Luke, Anabeth, nebo oba**. Nevybraná postava nastoupí jako
NPC parťák, takže ve hře jsou pokaždé všechny.
*Od M2 je vstup vedený jako záznam na hráče a hráči jako seznam — proto se tu nic
nepřepisovalo, jen přidávalo.*

Parťák **není hráč navíc, je to zdržovač**. Slot 0 kryje levou stranu a je vždycky
člověk, slot 1 pravou. Parťák za okraj bažiny nejde, na druhou stranu stromu
nechodí a chodí i seká pomaleji než hráč — to jsou ty páky na obtížnost.
Luke se bije zblízka, Anabeth hází sekeru a kryje tím i jelena, na kterého by
zblízka nedosáhla.

Tohle je schválně hloupější než bot z `tools/bot.mjs`: ten umí hlídat obě strany
a je lepší než jakékoliv dítě, takže parťák s jeho rozumem by hru odehrál za
hráče. **Ověřeno: s parťákem a nečinným hráčem strom pořád spadne.**

Poklop přichází vždycky zleva (před ním jde 22 nepřátel a strany se střídají od
levé), takže se s parťákem nikdy nepotká a jeho oko zůstane starostí hráče —
NPC před okem zamrzat nemusí.

Když hraje jeden, poslouchají ho obě sady kláves; při dvou hráčích má každý svou.

**Jak je parťák vyvážený.** Měřeno přes celou hru s dokonalým hráčem na levé
straně, takže všechno, co ze stromu ubude, jde za parťákem. Oba — Luke i
Anabeth — pustí ke kmeni dva nepřátele a strom přijdou zprava asi o třetinu
života. Čtyři vlny vydrží bez škrábnutí a v páté proleží skoro polovinu času.

To poslední není porucha, ale finále: strana se otevře přesně ve chvíli, kdy
má být nejhůř. Proto se parťák mezi vlnami **neléčí** — se srdci zpátky
přestal padat úplně a pravá strana byla celou hru čistá. Stejně dopadla těžší
sekera za dva životy: Anabeth pak každého drobného nepřítele složila jedním
hodem. Obojí zkoušeno a zavrženo, ne odhadnuto.

99 testů.
**Děti to zatím nehrály.**

### M6 — Dotyk  ✅ hotovo
Dvě šipky, skok a sek na obrazovce. Jeden hráč na tabletu.

Místo páčky dvě šipky: hraje se jen doleva a doprava, takže páčka nic nepřidá,
zato má mrtvý střed a ujíždí pod palcem. Prvky se chovají jako klávesy se
svým vlastním kódem, takže v pravidlech ani ve vstupu není pro dotyk zvláštní
větev — viz `TECH.md`.

Hraje se jen na šířku. Na výšku je vidět sotva třetina arény, takže se hra
zastaví a vyzve k otočení. Na dotyku taky zmizí legenda kláves a volba „oba" —
dva hráči na jedné sadě tlačítek na obrazovce nedávají smysl.

`input.js` testy nemá, protože potřebuje DOM; ověřeno v prohlížeči.
**Děti to zatím nehrály.**

---

## 3. Struktura souborů

```
index.html          import map, plátno, HUD, výběr postav
src/main.js         scéna, kamera, herní smyčka
src/stage.js        výstřižky → three (tabulka velikostí)
src/rules.js        pravidla — vlny, zásahy, oko, životy. NEIMPORTUJE three
src/input.js        klávesnice a dotyk, jeden záznam na hráče
test/rules.test.js  node --test
assets/             hotové výstřižky
tools/cutout.mjs    výroba výstřižků z fotek
tools/bot.mjs       bot pro kontrolu, že je hra dohratelná
tools/server.py     vývojový server, který nenechá prohlížeč cachovat
vendor/             three.js
docs/prehled.png    přehled všech výstřižků
```

`rules.js` bez three je to hlavní rozhodnutí v téhle struktuře. Díky němu jdou
pravidla hry otestovat jedním příkazem bez prohlížeče.

---

## 4. Co potřebuju odsouhlasit, než začnu

1. **Stáhnout three.js 0.187.0 do `vendor/`.** Z oficiálního balíčku na npm,
   soubor `build/three.module.js` a to, co si sám načítá (v novějších verzích
   ještě `three.core.js`). Dohromady kolem 1,3 MB. Ověřím, že hra pak nedělá
   žádný požadavek mimo localhost.
2. **Založit git repozitář** a commitovat po milnících.

---

## 5. Chybějící kresby

Nic z toho nebrání začít.

| co | stav |
|---|---|
| **jablka a duše** | **Hotovo.** Z pastelky je vyříznout nejde, tak je `tools/doodle.mjs` dokresluje v barvách vzatých ze stromu. Až je děti nakreslí linerem, přepíšou se ta dvě PNG a nic jiného se nemění. |
| **bojové pózy** | Hra je nepotřebuje. Až přijdou, vymění se výstřižek. |
| **ohnivý jelen** | Lasery má zapečené v kresbě — zůstanou jako jeho svit. Výstřel bude červený pruh kreslený kódem v barvě z té kresby. |
| **strom** | Drží se ho pár tužkových úlomků větví a blesků. Buď je nechám jako větve, nebo oříznu. Rozhodne se, až bude stát ve scéně. |
| **duch** | Na levé straně má tenký proužek z ohybu papíru. Oříznu při M1. |
| **runy Krkavčice** | `assets/runa-*.png` — vyřezané, ale neprohlédnuté. Projdu je, až na Krkavčici dojde řada. |
| **luke-profil** | Není postava, jen varianta Lukovy hlavy. Použiju ji na obrazovce výběru, a jestli se tam nehodí, nepoužiju vůbec. |
| **duch-nahrobek** | Kulisa na hřbitovní straně arény. Duch na ní je jen namalovaný, létá ten z `duch.png`. |

---

## 6. Co v první verzi vědomě není

Vylepšování mezi vlnami · šplhání po liánách · víc lokací · ukládání ·
zvuk · souboj s Krkavčicí.

Nic z toho hra nepotřebuje, aby byla hra. Všechno se dá přidat potom.
