// Konec po výhře: hodiny, podle kterých se všechno řídí, a co při tom dělá Poklopovo tělo. Nekreslí, jde testovat v node.
// Všechno je jen funkce času, takže jde konec zastavit i přeskočit rovnou na poslední obraz.
const hladce = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

/** Kdy která část začíná, ve vteřinách. */
export const CASTI = { zlom: 0, probuzeni: 1.6, odfuk: 5.6, bazina: 10.4, dlan: 12.6, skok: 14.6, dotek: 19.4, rozkvet: 20.8, sed: 26.2, oslava: 30, tecka: 37, mrk: 41, konec: 44 };
export const CEKA = 5; // tak dlouho Poklop drží dlaň u stromu, než hrdinu vezme duch sám
const C = CASTI;
const ZVUKY = [[C.probuzeni + 1.5, 'probuzeni'], [C.odfuk, 'nadech'], [C.odfuk + 2.1, 'vydech'], [C.bazina + 0.9, 'zblunk'], [C.skok + 0.01, 'odlet'], [C.dotek, 'dotek'],
  [C.rozkvet, 'rozkvet'], [C.sed + 2.6, 'placnuti'], [C.oslava, 'oslava'], ...[1.6, 2.1, 2.6].map(t => [C.tecka + t, 'zlost']), [C.mrk + 1.4, 'mrk']];

export function vytvorFinale(hra) {
  const { obr } = hra;
  let otoceni = 0, ruka = 0;
  const f = {
    cas: 0, ceka: 0, bezi: false, hotovo: false,
    /** Jak daleko je děj mezi okamžiky `a` a `b`, plynule od 0 do 1. */
    mezi: (a, b) => hladce((f.cas - a) / (b - a)),
    get cekaNaSkok() { return f.bezi && f.cas >= C.dlan + 0.8 && f.cas <= C.skok; },
    preskoc() { if (f.bezi) f.cas = C.konec; },
    krok(dt, skok) {
      if (!f.bezi) { f.bezi = true; ({ otoceni } = obr); ruka = obr.ruka.mira; }
      const pred = f.cas;
      if (skok && f.cekaNaSkok) f.cas = C.skok + 0.001;
      else if (pred < C.skok && pred + dt >= C.skok && (f.ceka += dt) < CEKA) f.cas = Math.max(pred, C.skok - 0.001);
      else f.cas = Math.min(C.konec, pred + dt);
      for (const [t, u] of ZVUKY) if (pred < t && f.cas >= t) hra.udalosti.push(u);
      if (f.cas >= C.konec && !f.hotovo) { f.hotovo = true; hra.udalosti.push('hotovo'); }

      obr.klid = f.mezi(0, 1.5);
      obr.stani += dt * obr.klid;
      obr.sed = f.mezi(C.sed, C.sed + 2.8);
      obr.ruka.mira = ruka * (1 - f.mezi(0, 1.2));
      obr.tras = 0;
      obr.zdvih = f.mezi(C.bazina, C.dlan + 0.6) * (1 - f.mezi(C.rozkvet, C.sed + 2));
      // Napřed se podívá před sebe, pak na hrdinu na dlani, na oslavu a nakonec na hráče.
      const naDlan = f.mezi(C.bazina, C.dlan) * (1 - f.mezi(C.rozkvet + 1, C.sed)) + 0.85 * f.mezi(C.sed + 2, C.oslava + 0.5) * (1 - f.mezi(C.tecka, C.mrk));
      obr.otoceni = f.cas < C.odfuk ? otoceni * (1 - f.mezi(C.probuzeni, C.probuzeni + 1.6)) : naDlan;
    },
  };
  return f;
}
