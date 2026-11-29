// Ovládání klávesnicí: z událostí udělá to, co čeká krok() z rules.js —
// jeden záznam { smer, utok } na hráče. Žádný import, jen window.

// Prvky ovládání prstem mají svůj vlastní "kód" a sedí v mapě prvního hráče
// vedle kláves. Tím pro ně platí úplně všechno ostatní — jednorázový útok,
// později stisknutá strana vyhrává — bez jediné zvláštní větve.
// Na tabletu hraje jeden hráč, takže druhá mapa dotyk nemá.
export const MAPY = [
  { vlevo: ['KeyA', 'Dotyk:vlevo'], vpravo: ['KeyD', 'Dotyk:vpravo'],
    utok: ['Space', 'Dotyk:utok'], skok: ['KeyW', 'Dotyk:skok'] },
  { vlevo: ['ArrowLeft'], vpravo: ['ArrowRight'], utok: ['Enter'], skok: ['ArrowUp'] },
];

// Klávesy, které se čtou jednou za stisk, ne po celou dobu držení.
const JEDNORAZ = ['utok', 'skok'];

// Podle event.code (fyzická klávesa), ne event.key — na české klávesnici
// by se jinak rozjelo všechno, co není ASCII.
export function ovladani(mapy = MAPY) {
  const drzene = new Map();                       // kód -> pořadí stisku
  let poradi = 0;
  // na každou mapu jeden záznam { utok: bool, skok: bool } čekající na přečtení
  const cekajici = mapy.map(() => Object.fromEntries(JEDNORAZ.map(k => [k, false])));
  const mapovane = new Set(mapy.flatMap(m =>
    [...m.vlevo, ...m.vpravo, ...JEDNORAZ.flatMap(k => m[k] ?? [])]));

  // Stisk a puštění jednoho "kódu" — je jedno, jestli přišel z klávesy nebo z prstu.
  const stiskni = (kod) => {
    drzene.set(kod, ++poradi);
    mapy.forEach((m, i) => {
      for (const k of JEDNORAZ) if ((m[k] ?? []).includes(kod)) cekajici[i][k] = true;
    });
  };
  const pust = (kod) => { drzene.delete(kod); };

  const dolu = (e) => {
    // Když je zaostřené tlačítko (výběr postav, konec hry), patří mezerník
    // a Enter jemu. Bez téhle výjimky je `preventDefault` níž sebere a postava
    // se nedá vybrat klávesnicí — což dítě, které nesáhne po myši, zasekne.
    if (e.target instanceof Element &&
        e.target.closest('button, a, input, select, textarea')) return;
    if (!mapovane.has(e.code)) return;
    e.preventDefault();                           // i u repeat, ať mezerník dál nerolí
    if (e.repeat) return;
    stiskni(e.code);
  };
  const nahoru = (e) => pust(e.code);
  // Po přepnutí okna se keyup nedoručí a postava by běžela dál.
  const ztrata = () => {
    drzene.clear();
    for (const p of prvky) p.classList.remove('drzeno');
  };

  // --- prst ---
  const prvky = [...document.querySelectorAll('[data-ovladani]')];
  const kodPrvku = (prvek) => 'Dotyk:' + prvek.dataset.ovladani;

  const prstDolu = (e) => {
    e.preventDefault();                           // ať se z držení nestane výběr textu
    const prvek = e.currentTarget;
    // Zachycení ukazatele: když palec sjede z tlačítka, puštění přijde pořád
    // sem. Bez toho by postava běžela dál i po zvednutí prstu. Když zachycení
    // neprojde, ovládání musí fungovat dál — proto try.
    try { prvek.setPointerCapture?.(e.pointerId); } catch { /* nevadí */ }
    prvek.classList.add('drzeno');
    stiskni(kodPrvku(prvek));
  };
  const prstNahoru = (e) => {
    const prvek = e.currentTarget;
    prvek.classList.remove('drzeno');
    pust(kodPrvku(prvek));
  };
  for (const p of prvky) {
    p.addEventListener('pointerdown', prstDolu);
    p.addEventListener('pointerup', prstNahoru);
    p.addEventListener('pointercancel', prstNahoru);
  }

  // Ovládání se ukáže, až se někdo displeje opravdu dotkne. Samotné
  // @media (pointer: coarse) nestačí: hybridy s myší i dotykem se hlásí jako myš.
  const poznejDotyk = (e) => {
    if (e.pointerType === 'touch') document.body.classList.add('dotyk');
  };
  window.addEventListener('pointerdown', poznejDotyk);

  // Pořadí posledního stisku ze skupiny kláves, 0 = žádná není držená.
  const posledni = (kody) => Math.max(0, ...kody.map(k => drzene.get(k) ?? 0));

  window.addEventListener('keydown', dolu);
  window.addEventListener('keyup', nahoru);
  window.addEventListener('blur', ztrata);

  return {
    precti() {
      return mapy.map((m, i) => {
        const jednoraz = {};
        for (const k of JEDNORAZ) { jednoraz[k] = cekajici[i][k]; cekajici[i][k] = false; }
        // Později stisknutá strana vyhrává; obě nulové = 0.
        return { smer: Math.sign(posledni(m.vpravo) - posledni(m.vlevo)), ...jednoraz };
      });
    },
    zrus() {
      window.removeEventListener('keydown', dolu);
      window.removeEventListener('keyup', nahoru);
      window.removeEventListener('blur', ztrata);
      window.removeEventListener('pointerdown', poznejDotyk);
      for (const p of prvky) {
        p.removeEventListener('pointerdown', prstDolu);
        p.removeEventListener('pointerup', prstNahoru);
        p.removeEventListener('pointercancel', prstNahoru);
      }
    },
  };
}
