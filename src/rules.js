// Pravidla hry: jen čísla. Žádný three.js, žádné DOM.
// Proto jdou spustit testem `node --test` bez prohlížeče — a když se rozbije
// boj, pozná se to dřív, než to uvidí děti.

export const NASTAVENI = {
  draha: 4.3,                 // meze pohybu doleva a doprava
  prichod: 6.2,               // odkud nepřátelé přicházejí (mimo obrazovku)
  rychlostHrace: 3.4,
  rychlostNepritele: 1.15,
  dosahSeknuti: 1.35,
  trvaniSeknuti: 0.22,
  prodlevaSeknuti: 0.42,
  dosahDotyku: 0.72,
  nesmrtelnostPoZasahu: 1.2,
  dosahSberu: 0.95,
  prodlevaSberu: 0.4,         // než jde duše sebrat — jinak zanikne dřív, než ji je vidět
  zivotDuse: 9,               // po jaké době duše zmizí
  spawnKazdych: 2.6,
  srdceNaStart: 3,
};

let dalsiId = 1;
const id = () => dalsiId++;

export function novaHra() {
  return {
    cas: 0,
    konec: false,
    skore: 0,
    hraci: [{
      id: id(), x: -1.2, smer: 1,
      srdce: NASTAVENI.srdceNaStart,
      sekalOd: -99,            // kdy začalo poslední seknutí
      nezranitelnyDo: 0,
    }],
    neprately: [],
    duse: [],
    dalsiSpawn: 1.2,
    spawnu: 0,
  };
}

/** Postup právě probíhajícího seknutí: 0 až 1, jinak null. */
export function seknuti(hrac, cas) {
  const t = (cas - hrac.sekalOd) / NASTAVENI.trvaniSeknuti;
  return t >= 0 && t <= 1 ? t : null;
}

const vzdalenost = (a, b) => Math.abs(a - b);

/**
 * Jeden krok hry.
 * @param stav   stav z novaHra(), mění se na místě
 * @param dt     uplynulý čas v sekundách
 * @param vstupy pole na hráče: { smer: -1|0|1, utok: boolean }
 *
 * `utok` znamená "stiskl právě teď", ne "drží". Ovládání ho pošle jednou
 * za stisk. Prodleva mezi seknutími to jistí i tak, ale držená klávesa
 * nemá sekat donekonečna.
 */
export function krok(stav, dt, vstupy) {
  if (stav.konec) return stav;
  const N = NASTAVENI;
  stav.cas += dt;

  // --- hráči: pohyb a seknutí ---
  stav.hraci.forEach((h, i) => {
    const v = vstupy[i] ?? { smer: 0, utok: false };

    if (v.smer !== 0) {
      h.smer = v.smer;
      h.x += v.smer * N.rychlostHrace * dt;
      h.x = Math.max(-N.draha, Math.min(N.draha, h.x));
    }

    if (v.utok && stav.cas - h.sekalOd >= N.prodlevaSeknuti) {
      h.sekalOd = stav.cas;
      // Seknutí zasáhne hned, v okamžiku výpadu — ne až na konci animace.
      for (const n of stav.neprately) {
        const rozdil = (n.x - h.x) * h.smer;         // kladné = před hrdinou
        // Jen dopředu. Nepřátelé se zastaví 0,65 od hrdiny, takže se nestane,
        // že by stáli přesně na něm a seknutí je minulo.
        if (rozdil > 0 && rozdil < N.dosahSeknuti) {
          n.zivot -= 1;
          n.odhozDo = stav.cas + 0.18;
          n.odhozSmer = h.smer;
        }
      }
    }
  });

  // --- nepřátelé: příchod ---
  if (stav.cas >= stav.dalsiSpawn) {
    const zleva = stav.spawnu % 2 === 0;             // střídavě, ať je to předvídatelné
    stav.neprately.push({
      id: id(),
      x: zleva ? -N.prichod : N.prichod,
      smer: zleva ? 1 : -1,
      zivot: 1,
      odhozDo: 0,
      odhozSmer: 0,
    });
    stav.spawnu += 1;
    stav.dalsiSpawn = stav.cas + N.spawnKazdych;
  }

  // --- nepřátelé: pohyb, zásah hráče, smrt ---
  for (const n of stav.neprately) {
    if (n.zivot <= 0) continue;

    if (stav.cas < n.odhozDo) {
      n.x += n.odhozSmer * 3.2 * dt;                 // odlétá po zásahu
    } else {
      const cil = nejblizsiHrac(stav, n.x);
      if (cil) {
        n.smer = Math.sign(cil.x - n.x) || n.smer;
        if (vzdalenost(n.x, cil.x) > N.dosahDotyku * 0.9) {
          n.x += n.smer * N.rychlostNepritele * dt;
        } else if (stav.cas >= cil.nezranitelnyDo) {
          cil.srdce -= 1;
          cil.nezranitelnyDo = stav.cas + N.nesmrtelnostPoZasahu;
          n.odhozDo = stav.cas + 0.25;               // odskočí, ať neubírá pořád
          n.odhozSmer = -n.smer;
        }
      }
    }
  }

  for (const n of stav.neprately) {
    if (n.zivot <= 0) stav.duse.push({ id: id(), x: n.x, vzniklo: stav.cas });
  }
  stav.neprately = stav.neprately.filter(n => n.zivot > 0);

  // --- duše: sběr a zánik ---
  stav.duse = stav.duse.filter(d => {
    const stari = stav.cas - d.vzniklo;
    if (stari > N.zivotDuse) return false;
    if (stari < N.prodlevaSberu) return true;        // chvíli ji musí být vidět
    const sberac = stav.hraci.find(h => vzdalenost(h.x, d.x) < N.dosahSberu);
    if (sberac) { stav.skore += 1; return false; }
    return true;
  });

  // Prohra v M2 je ztráta všech srdcí. Od M3 se prohrává až pádem stromu
  // a tohle se změní na sražení k zemi, po kterém se hrdina zvedne.
  if (stav.hraci.every(h => h.srdce <= 0)) stav.konec = true;

  return stav;
}

function nejblizsiHrac(stav, x) {
  let nej = null, nejd = Infinity;
  for (const h of stav.hraci) {
    if (h.srdce <= 0) continue;
    const d = vzdalenost(h.x, x);
    if (d < nejd) { nejd = d; nej = h; }
  }
  return nej;
}
