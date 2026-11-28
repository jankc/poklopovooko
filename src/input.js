// Ovládání klávesnicí: z událostí udělá to, co čeká krok() z rules.js —
// jeden záznam { smer, utok } na hráče. Žádný import, jen window.

export const MAPY = [
  { vlevo: ['KeyA'], vpravo: ['KeyD'], utok: ['Space'] },
  { vlevo: ['ArrowLeft'], vpravo: ['ArrowRight'], utok: ['Enter'] },
];

// Podle event.code (fyzická klávesa), ne event.key — na české klávesnici
// by se jinak rozjelo všechno, co není ASCII.
export function ovladani(mapy = MAPY) {
  const drzene = new Map();                       // kód -> pořadí stisku
  let poradi = 0;
  const utoky = mapy.map(() => false);            // čeká na přečtení
  const mapovane = new Set(mapy.flatMap(m => [...m.vlevo, ...m.vpravo, ...m.utok]));

  const dolu = (e) => {
    if (!mapovane.has(e.code)) return;
    e.preventDefault();                           // i u repeat, ať mezerník dál nerolí
    if (e.repeat) return;
    drzene.set(e.code, ++poradi);
    mapy.forEach((m, i) => { if (m.utok.includes(e.code)) utoky[i] = true; });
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
        const utok = utoky[i];
        utoky[i] = false;                         // spotřebováno
        // Později stisknutá strana vyhrává; obě nulové = 0.
        return { smer: Math.sign(posledni(m.vpravo) - posledni(m.vlevo)), utok };
      });
    },
    zrus() {
      window.removeEventListener('keydown', dolu);
      window.removeEventListener('keyup', nahoru);
      window.removeEventListener('blur', ztrata);
    },
  };
}
