// Ovládání klávesnicí: z událostí udělá to, co čeká krok() z rules.js —
// jeden záznam { smer, utok } na hráče. Žádný import, jen window.

export const MAPY = [
  { vlevo: ['KeyA'], vpravo: ['KeyD'], utok: ['Space'], skok: ['KeyW'] },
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

  const dolu = (e) => {
    // Když je zaostřené tlačítko (výběr postav, konec hry), patří mezerník
    // a Enter jemu. Bez téhle výjimky je `preventDefault` níž sebere a postava
    // se nedá vybrat klávesnicí — což dítě, které nesáhne po myši, zasekne.
    if (e.target instanceof Element &&
        e.target.closest('button, a, input, select, textarea')) return;
    if (!mapovane.has(e.code)) return;
    e.preventDefault();                           // i u repeat, ať mezerník dál nerolí
    if (e.repeat) return;
    drzene.set(e.code, ++poradi);
    mapy.forEach((m, i) => {
      for (const k of JEDNORAZ) if ((m[k] ?? []).includes(e.code)) cekajici[i][k] = true;
    });
  };
  const nahoru = (e) => { drzene.delete(e.code); };
  // Po přepnutí okna se keyup nedoručí a postava by běžela dál.
  const ztrata = () => drzene.clear();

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
    },
  };
}
