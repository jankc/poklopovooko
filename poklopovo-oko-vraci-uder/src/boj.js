// Závěrečný souboj s Krkavčicí na temeni. Tři kola: vyhnout se, odpálit její kouli zpátky, doběhnout a seknout.
// Všechno je v souřadnicích temene a výška se měří od trávy, takže se to hýbe s hlavou.
import { Vector3 } from '../vendor/three.core.js';

export const BOJ = {
  uvod: 2.8, leti: 1.4, kouzli: 1, omracena: 5.5, zasazena: 1.5, // jak dlouho co trvá
  vyska: 3.4,                     // kde se vznáší, mečem se tam nedosáhne
  koule: { rychlost: [7.5, 8.5, 9.5], zpet: 18, zataci: 0.6, odpal: 2.8, zasah: 1 },
  vlna: { rychlost: 10, dosah: 34, sirka: 0.6, vyska: 0.75 },
  sek: 2.8,                       // odkud ji omráčenou meč zasáhne
};
// Útoky chodí po jednom a v každém kole přibude jeden nový. Kouli Krkavčice vrátí kolo - 1 krát.
const UTOKY = [['koule'], ['vlna', 'koule'], ['pest', 'vlna', 'koule']];
const MISTA = [[11, 0], [9, 8], [9, -7], [-2, 10], [-2, -10]]; // zastaví se daleko od hrdiny, ale ne mezi ním a kamerou (ta je na straně -x)

export function vytvorBoj(hra, { sily, odhod, spadl }) {
  const { h, obr, kostrci, runy } = hra, p = obr.temeno, hrdina = new Vector3(), v = new Vector3();
  const koule = { zije: false, zpet: false, odrazy: 0, minula: 0, poz: new Vector3(), rych: new Vector3() };
  const vlna = { zije: false, trefila: false, r: 0, poz: new Vector3() };
  // ceka | uvod | leti | kouzli | koule | vlna | pest | omracena | zasazena
  const k = { stav: 'ceka', cas: 0, kolo: 1, poradi: 0, utok: '', znovu: false, poz: new Vector3(MISTA[0][0], BOJ.vyska, MISTA[0][1]), od: new Vector3(), kam: new Vector3(), koule, vlna };
  const jdi = (stav, udalost) => { k.stav = stav; k.cas = 0; k.od.copy(k.poz); if (udalost) hra.udalosti.push(udalost); };

  function odlet() {
    let nej = -Infinity;
    for (const [x, z] of MISTA) {
      const d = Math.hypot(x - hrdina.x, z - hrdina.z) - Math.max(0, hrdina.x - x);
      if (d > nej && Math.hypot(x - k.poz.x, z - k.poz.z) > 1) { nej = d; k.kam.set(x, BOJ.vyska, z); }
    }
    jdi('leti');
  }
  function zacniKolo() {
    k.poradi = 0; k.znovu = false;
    // Čerstvě vyčarovaný kostrč chvíli jen roste a neublíží, i kdyby hrdina stál přímo na něm.
    for (const q of kostrci) if (q.kolo && q.kolo <= k.kolo) { q.zije = true; q.omracen = 1.2; q.poz.set(q.kde, p.pul.y, 0); }
    if (k.kolo > 1) hra.udalosti.push('kostrci');
    odlet();
  }
  /** Kouzlo stojí jednu sílu ducha. Kdo už žádnou nemá, toho duch odnese a kolo začne znovu. */
  function zasah(x, z) {
    if (h.omracen > 0 || (h.stav !== 'zem' && h.stav !== 'vzduch')) return false;
    if (hra.sily === 0) { hra.udalosti.push('rana'); spadl(); return true; }
    hra.sily--;
    // Odhodí ho od kouzla, ale u kraje spíš dovnitř, dolů ho shodit nemá.
    v.set(x, 0, z).normalize().add(new Vector3(-1.6 * hrdina.x / p.pul.x, 0, -1.6 * hrdina.z / p.pul.z)).normalize().transformDirection(p.m);
    odhod(v.x * 6, 6, v.z * 6, 0.45);
    return true;
  }

  function kouleKrok(dt) {
    const K = BOJ.koule;
    v.copy(koule.zpet ? k.poz : hrdina); v.y += koule.zpet ? 2.2 : 1;
    v.sub(koule.poz);
    const d = v.length(), rychlost = koule.zpet ? K.zpet : K.rychlost[k.kolo - 1];
    // Za hrdinou jen líně zatáčí, a kdo jí jednou uhnul, k tomu už se nevrátí.
    if (koule.minula || (!koule.zpet && d > 1.5 && v.dot(koule.rych) < 0)) koule.minula += dt;
    else koule.rych.lerp(v.setLength(rychlost), koule.zpet ? 1 : 1 - Math.exp(-K.zataci * dt)).setLength(rychlost);
    koule.poz.addScaledVector(koule.rych, dt);
    if (koule.minula > 1) koule.zije = false;
    else if (koule.zpet) {
      if (d > 1.3) return;
      if (koule.odrazy-- > 0) { koule.zpet = false; koule.rych.set(hrdina.x, hrdina.y + 1, hrdina.z).sub(koule.poz); hra.udalosti.push('vratila'); return; }
      koule.zije = false;
      k.kam.set(k.poz.x, 0, k.poz.z);
      jdi('omracena', 'omracena');
    } else if (h.sek > 0 && h.omracen <= 0 && d < K.odpal) { koule.zpet = true; koule.minula = 0; hra.udalosti.push('odpal'); }
    else if (d < K.zasah && zasah(koule.rych.x, koule.rych.z)) koule.zije = false;
  }
  function vlnaKrok(dt) {
    const V = BOJ.vlna, x = hrdina.x - vlna.poz.x, z = hrdina.z - vlna.poz.z;
    vlna.r += V.rychlost * dt;
    if (!vlna.trefila && Math.abs(Math.hypot(x, z) - vlna.r) < V.sirka && hrdina.y < V.vyska) vlna.trefila = zasah(x, z);
    if (vlna.r > V.dosah) vlna.zije = false;
  }

  k.krok = dt => {
    if (hra.konec) return;
    hrdina.copy(h.poz).applyMatrix4(p.inv); hrdina.y -= p.pul.y;
    if (k.stav === 'ceka') { if (h.na !== p) return; hra.sily = sily; jdi('uvod', 'krkavcice'); }
    if (h.stav === 'duch') { koule.zije = vlna.zije = false; k.znovu = true; if (k.stav !== 'leti') odlet(); k.cas = 0; k.od.copy(k.poz); return; }
    if (k.znovu) { if (h.na !== p) return; return zacniKolo(); }
    k.cas += dt;
    if (koule.zije) kouleKrok(dt);
    if (vlna.zije) vlnaKrok(dt);
    if (h.stav === 'duch') return; // právě ho odnesl
    const t = q => { const s = Math.min(1, k.cas / q); return s * s * (3 - 2 * s); };
    if (k.stav === 'uvod' && k.cas > BOJ.uvod) zacniKolo();
    else if (k.stav === 'leti') {
      k.poz.lerpVectors(k.od, k.kam, t(BOJ.leti));
      if (k.cas > BOJ.leti && hrdina.y > -1) { const u = UTOKY[k.kolo - 1]; k.utok = u[k.poradi++ % u.length]; jdi('kouzli', 'kouzli'); }
    } else if (k.stav === 'kouzli') {
      if (k.utok === 'vlna') k.poz.y = BOJ.vyska * (1 - 0.8 * t(BOJ.kouzli)); // na vlnu se snese k zemi
      if (k.cas <= BOJ.kouzli) return;
      if (k.utok === 'koule') {
        koule.poz.copy(k.poz); koule.poz.y += 5;
        koule.rych.copy(hrdina).sub(koule.poz);
        Object.assign(koule, { zije: true, zpet: false, minula: 0, odrazy: k.kolo - 1 });
      } else if (k.utok === 'vlna') { vlna.poz.copy(k.poz); Object.assign(vlna, { zije: true, trefila: false, r: 0 }); }
      jdi(k.utok, k.utok);
    } else if (k.stav === 'koule' ? !koule.zije : k.stav === 'vlna' ? !vlna.zije : k.stav === 'pest' && (hra.ruka.stav === 'lezi' || k.cas > 8)) odlet();
    else if (k.stav === 'omracena') {
      k.poz.lerpVectors(k.od, k.kam, t(0.5));
      if (h.sek > 0 && Math.hypot(hrdina.x - k.poz.x, hrdina.z - k.poz.z) < BOJ.sek && hrdina.y < 3) {
        runy[k.kolo - 1].zije = false;
        jdi('zasazena', 'runa');
        for (const q of kostrci) if (q.kolo) q.zije = false; // bez runy se rozpadnou
        if (!runy.some(r => r.zije)) { hra.konec = true; hra.udalosti.push('cil'); }
      } else if (k.cas > BOJ.omracena) { hra.udalosti.push('smich'); odlet(); }
    } else if (k.stav === 'zasazena') {
      k.poz.y = BOJ.vyska * t(BOJ.zasazena);
      if (k.cas > BOJ.zasazena) { k.kolo++; hra.udalosti.push('smich'); zacniKolo(); }
    }
  };
  return k;
}
