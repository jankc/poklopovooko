# Návrh hry — Obrana stromu života

## Pohled
**Z boku, jako plošinovka.** Hraje se po přímce doleva a doprava, strom stojí
uprostřed a nepřátelé přicházejí **zleva a zprava** (ne ze všech stran).
Při dvou hráčích kryje každý jednu stranu.

Hrdina zabírá **čtvrtinu výšky obrazovky** — to je pravidlo, ze kterého se
odvozuje záběr kamery, ne naopak. Důsledek: na obrazovku se vejde asi 9,6 metru
šířky (12,8 na širokoúhlé). Celá aréna je tedy jedna obrazovka a nepřátelé do ní
přicházejí zpoza okraje.

Prostor je 3D a generovaný: noční krajina s terénem, lesem v dálce, měsícem
a hvězdami. Kresby do ní vrhají stíny, takže v ní stojí. Kamera jemně sleduje
hrdinu a před dráhou stojí tmavé popředí — teprve z toho rozdílu v posunu
je hloubka na první pohled poznat.
Kamera je blízko a má široký záběr, takže pozadí se propadá do dálky. Krkavčice se vznáší vzadu, bažina leží na zemi do perspektivy,
výstřižky se natáčejí za kamerou jako papírové loutky na jevišti.

## Jádro
Aréna kolem stromu života. Hráč ubrání strom proti vlnám nepřátel.
Poslední vlna je Poklop a s ním se mění pravidla (viz Poklopovo oko).

Cíl: dohrát 5 vln. Krátká hra, dá se dohrát na jedno sednutí.

**Prohra:** strom má vlastní život, nepřátelé z něj ukusují. Spadne strom → konec.
Hrdina má tři srdce; když je ztratí, lehne si a za pět vteřin vstane s jedním.
Jablko vrátí jedno srdce.

**Finále první verze je Poklop.** Krkavčice posílá vlny a je vidět nad arénou,
ale nebojuje se s ní — to je až pokračování.

**Svět je tmavý** — země i obloha. Luke je nakreslený skoro celý na holém papíře
a na světlém pozadí by zmizel.

## Hratelné postavy
Na začátku se vybere **Luke, Anabeth, nebo oba** (dva hráči na jedné klávesnici).
Nevybraná postava se objeví jako NPC parťák — každá postava je tak ve hře vždycky.

## Pohyb
Chůze doleva a doprava, **a skok**. Skok není ozdoba, dělá tři věci:
přeskočí nepřítele na druhou stranu stromu, přeskočí jelenovu střelu,
a dosáhne na ducha, dokud se vznáší.

Hra proto zná i svislý rozměr: zásah platí jen tehdy, když se hrdina
a nepřítel potkají i výškou. Z toho plyne všechno ostatní.

## Boj bez bojových póz
Kresby žádnou bojovou pózu nemají a nepřekreslujeme je. Řeší se jako papírová loutka:

- **Luke**: celý výstřižek se nakloní a vystřelí o kus dopředu, před ním se objeví
  oblouk seknutí. Tělo se nemění. Nula nových kreseb.
- **Anabeth**: stejný výpad jako Luke, ale se svým vlastním tvarem seknutí.
  (Vystřihnout jí sekeru a meč nejde — na kresbě se kříží za tělem, zůstaly by v ní díry.
  Ověřeno zkouškou.)
- Zásah = výstřižek zrudne a odskočí. Smrt = spadne a zůstane ležet.

## NPC a jejich práce
- **Suk** — tvář ve kmeni stromu. Mluví, radí, hlásí vlny. Je tam vždycky.
- **Luke jako NPC** — drží jednu stranu stromu. Nepřátelé z té strany se na něm
  zdrží. Nezemře, jen ho to na chvíli složí.
- **Anabeth jako NPC** — hází sekeru po vzdálených cílech. Pomalu, ale sama.
- **Krkavčice** — posílá vlny, komentuje, na konci přiletí.

## Nepřátelé
- **Kostrč** — chodí po zemi, pomalý, hodně jich je.
- **Duch** — vznáší se a **klesá podle toho, jak blízko je ke kmeni**: daleko letí
  vysoko, u stromu je na zemi. Musí dolů, aby mohl kousnout, takže se vždycky dá
  zasáhnout dřív, než uškodí. Kdo nechce čekat, vyskočí si na něj.
  (Dřív klesal na časovač. To vytvářelo rezonaci s dobou jeho letu a obtížnost
  celé hry pak visela na setinách jeho rychlosti — viz `TECH.md`.)
- **Ohnivý jelen** — dojde na dostřel a tam se zastaví; dál už nejde, ale zůstane
  v dosahu hrdiny. Střílí lasery z očí a **kmen je zastaví**, takže se za něj dá schovat.
- **Poklop** — boss, přichází sám po poslední vlně. Občas se rozhlédne a tehdy musí
  hráč **zamrznout**: žádný pohyb, žádný útok. Kdo zmáčkne cokoliv, přijde o srdce,
  stejně se nepohne, a navíc zůstane chvíli **omámený** — oko je spirála, tedy
  hypnóza. Ten ztracený čas je ten skutečný trest; samotné srdce je moc levné. Mezi tím se na něj dá útočit. Neodhazuje se — je to závod
  s životem stromu, ne zametání.
  „Dívá se" je stav celé hry, ne směr pohledu — kresba je zepředu a oko na ní otočit nejde.
  Varování asi vteřinu předem: Poklop se napřímí, zvětší, rozsvítí se kolem něj kruh.
  NPC parťák zamrzat nemusí.

## Sbírání
- **Duše** — padají z poražených nepřátel. Body a skóre.
- **Jablka** — rostou na stromě, dorůstají pomalu. Sebrané jablko = jeden život,
  ale jen do výchozích tří. Nad ně ne.
- **Bludičky** — svítí v bažině na konci dráhy a lákají ven. Kdo tam dojde, zapadne.

## Co v první verzi NENÍ
Vylepšování mezi vlnami, šplhání po liánách, více lokací, ukládání.
Liány a blesky jsou zatím jen kulisa.
Tohle všechno se dá přidat potom — nic z toho není potřeba, aby hra byla hra.

## Kresby, které by se hodily (nic z toho neblokuje start)
Oblouk seknutí · jablko a duše zvlášť, obtažené linerem · bojové pózy Luka a Anabeth

## Jak je vidět, že strom umírá
Ukazatel nahoře je jen číslo. Hlavní je sám strom: jak mu ubývá života,
**vybledne do suchého dřeva, svěsí se, nakloní, a mýtina kolem něj tmavne** —
strom je zdroj světla v té pasece. Při každém kousnutí sebou trhne.
Na konci stojí v tmavé krajině tmavý a ohnutý.
