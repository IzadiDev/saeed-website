/* Jalali (Shamsi) ⇄ Gregorian conversion — the standard jalaali algorithm
   (Borkowski / jalaali-js). Pure functions, used in the browser and server. */

const div = (a: number, b: number) => ~~(a / b);
const mod = (a: number, b: number) => a - ~~(a / b) * b;
const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

function jalCal(jy: number) {
  const gy = jy + 621;
  let leapJ = -14, jp = BREAKS[0], jump = 0;
  for (let i = 1; i < BREAKS.length; i++) {
    const jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}
function g2d(gy: number, gm: number, gd: number) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}
function d2g(jdn: number) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1, gm = mod(div(i, 153), 12) + 1;
  return { gy: div(j, 1461) - 100100 + div(8 - gm, 6), gm, gd };
}

export function toJalali(gy: number, gm: number, gd: number) {
  const jdn = g2d(gy, gm, gd), g = d2g(jdn).gy;
  let jy = g - 621;
  const r = jalCal(jy), start = g2d(g, 3, r.march);
  let k = jdn - start;
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    k -= 186;
  } else { jy -= 1; k += 179; if (r.leap === 1) k += 1; }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}
export function toGregorian(jy: number, jm: number, jd: number) {
  const r = jalCal(jy);
  return d2g(g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1);
}
export const isLeapJalali = (jy: number) => jalCal(jy).leap === 0;
export const monthLength = (jy: number, jm: number) => (jm <= 6 ? 31 : jm <= 11 ? 30 : isLeapJalali(jy) ? 30 : 29);

export const MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
export const WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"]; // Saturday first

const pad = (n: number) => String(n).padStart(2, "0");
/** "2026-11-19" → { jy, jm, jd } */
export function isoToJalali(day: string) { const [y, m, d] = day.split("-").map(Number); return toJalali(y, m, d); }
/** Jalali → "YYYY-MM-DD" (Gregorian) */
export function jalaliToIso(jy: number, jm: number, jd: number) { const g = toGregorian(jy, jm, jd); return `${g.gy}-${pad(g.gm)}-${pad(g.gd)}`; }
/** Day of week, 0 = Saturday */
export function weekdaySat0(jy: number, jm: number, jd: number) {
  const g = toGregorian(jy, jm, jd);
  return (new Date(Date.UTC(g.gy, g.gm - 1, g.gd)).getUTCDay() + 1) % 7;
}
const faNum = (n: number) => n.toLocaleString("fa-IR", { useGrouping: false });
export const formatJalali = (day: string) => { const j = isoToJalali(day); return `${faNum(j.jd)} ${MONTHS[j.jm - 1]} ${faNum(j.jy)}`; };

/** ISO instant → Tehran wall clock { day: "YYYY-MM-DD", time: "HH:MM" } (Gregorian day, for ShamsiDate defaults). */
export function tehranParts(iso: string | number | Date) {
  const d = new Date(iso);
  const day = d.toLocaleDateString("en-CA", { timeZone: "Asia/Tehran" });
  const time = d.toLocaleTimeString("en-GB", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return { day, time };
}
