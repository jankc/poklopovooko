# Jak kreslit a fotit, aby to šlo vystřihnout

Počítač vystřihuje kresbu z papíru tak, že najde papír okolo a udělá ho průhledným.
Aby to fungovalo, potřebuje poznat, kde kresba končí. Dvě podmínky, nic víc.

## 1. Obrys musí být uzavřený a tmavý
- Obtáhni **vnější obrys černým linerem nebo fixou**. Tenkou, ale sytou.
- Čára nesmí mít **ani jednu mezeru** — musí jít kolem dokola a napojit se na sebe.
  Mezera i půl centimetru stačí, aby průhlednost vtekla dovnitř a kresbu vyžrala.
- Tužka na obrys nestačí. Je moc světlá a místy se ztrácí.

**Uvnitř obrysu si vybarvuj čímkoliv.** Pastelkou, fixou, vodovkou, klidně
jen částečně. Na vybarvení vůbec nezáleží — záleží jen na tom obrysu.

## 2. Fotit na rovném světle
Tohle byla u stromu života větší potíž než ty mezery:
na fotce byl **papír v rohu tmavší (jas 166) než pastelka uprostřed (jas 233)**.
Počítač pak nemá podle čeho poznat, co je kresba.

- Fotit **u okna za denního světla**, ne pod lampou.
- **Nestát nad papírem tak, abys na něj vrhal stín.** To je nejčastější chyba.
- Papír naplocho, fotit kolmo shora.
- Ještě lepší než fotka je **sken** nebo režim „dokument" v mobilu.

## 3. Drobnosti
- Na jeden list se vejde víc kreseb, ale **nesmí se navzájem dotýkat**.
  Co se dotýká, to počítač vezme jako jednu věc. (Poklop s kostlivcem a duch
  s náhrobkem se dotýkali — dalo se to rozdělit, ale nemuselo.)
- Kolem každé kresby nech aspoň dva centimetry volného papíru.
- Poznámky a podpisy klidně piš — ty se dají odříznout.

## Jak to ověřit
```
node tools/cutout.mjs sources/OBRAZEK.jpeg assets/neco
```
Skript si sám najde každou kresbu na listu a uloží ji zvlášť, oříznutou natěsno.
Když je výsledek celistvý, je hotovo. Když je děravý, je někde mezera v obrysu.
