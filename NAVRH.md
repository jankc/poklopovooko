# Hora jménem Poklop

Nástupce hry Poklopovo Oko (`../doodle-game`). Celá ve 3D, v prohlížeči,
pro jednoho hráče, pro děti 8–12 let. Kresby z první hry jsou jen předloha.

**Krkavčice nechala Poklopa vyrůst do velikosti hory a poslala ho rozšlápnout
strom života. Musíš na něj za chůze vylézt a zastavit ho.** Poklop je zároveň
boss i celý level.

## Rozhodnuto
- Obr je level a na konci se **zachrání**, nezabíjí.
- Jeden hráč. Vybere si Luka, nebo Anabeth.
- Všechno zadarmo. Postavy se modelují skriptem v Blenderu, hýbe jimi kód.
  Kresby se nenahrávají do žádné služby na 3D modely.
- Kamera se vede sama. Ovládání: pohyb, skok (podržením ve vzduchu plachtíš), sek.
- Pád není smrt, ale něco stojí: duch chytí hrdinu třikrát a vrátí ho na poslední mech.
  Nový mech mu jedno chycení přidá. Když už sílu nemá, udrží ho až o mech níž (návrat na chodidlo byl moc přísný).
- V jednom skoku unese duch hrdinu jen kousek. Celou cestu ho nese jen z dlaně na hlavu.

## Průběh (asi 15 minut)
1. **Hon** — jízda na ohnivém jelenovi mezi dopadajícími chodidly.
2. **Výstup** — po slámě a liánách. Kostrči po Poklopovi skáčou jako blechy
   a při zásahu se rozsypou na kosti.
3. **Ruka** — Poklop si hrdiny všimne a zkouší ho setřást. Pak skok do prázdna.
4. **Oko** — hledá hrdinu kuželem světla. Schovej se, jinak tě zhypnotizuje.
5. **Krkavčice** — souboj na Poklopově hlavě, rozbíjejí se její runy.

**Zvrat:** spirála v oku znamená, že zhypnotizovaný je sám Poklop. Hrdina ho
probudí a Poklop Krkavčici odfoukne.

Zelené fleky z kresby Poklopa jsou **mechové ostrovy**: odpočinek a místo návratu.

## Vzhled
Noční mlha, velký měsíc, zářící mech, runy a oko. Společné světlo a materiály,
ale proporce a barvy z kreseb: Luke černobílý v barevném světě, Anabeth chibi.
Strašidelné, ale milé. Žádná krev.

## Co ukázalo první hraní
Šedá zkouška byla **moc snadná a krátká**, hrdina **procházel římsami** a **strom života
nebyl skoro vidět**. Proto:
- delší trasa s nástrahami: přeskok mezi kráčejícíma nohama, houpačka, kostrči, drolící
  se sláma, plácající ruka, oko s úkryty a runy na temeni,
- na římsu se přelézá zvenku a test hlídá, že se hrdina do obra nezaboří,
- úvodní záběr na strom, rozhled na nových meších a limit: Poklop dojde ke stromu za 10 minut.

Druhé hraní: **duch hru moc zjednodušoval**, **ruce se nedalo uhnout** a **na paži nebylo poznat,
jestli je hrdina schovaný**. Proto má duch omezenou sílu, z ruky je menší pěst se stínem, který
nejdřív sleduje (žlutá) a pak stojí (červená), a oko doopravdy svítí: kde je stín, tam nevidí.

Bot (`test/bot.js`) pozná, jestli se trasa dá vylézt. Obtížnost se ladí podle dětí.

## Postup
1. **Šedá zkouška** — kráčející obr, lezení, skok, plachtění, kamera. *Teď.*
   Otázka, na kterou odpovídá: baví lézt po obrovi i bez grafiky?
2. **Jedna hotová ukázka** — Anabeth na Poklopově noze v noční mlze.
   Otázka: stačí kvalita modelů?
3. Ostatní postavy a celá hra.
