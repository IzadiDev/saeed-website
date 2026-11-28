/* Small line-icon set for order states (stroke = currentColor). */
const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
export const Icon = {
  receipt: <svg viewBox="0 0 24 24"><path {...P} d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path {...P} d="M9 8h6M9 12h6M9 16h3" /></svg>,
  check: <svg viewBox="0 0 24 24"><path {...P} d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /><path {...P} d="M8.5 12l2.5 2.5 4.5-5" /></svg>,
  box: <svg viewBox="0 0 24 24"><path {...P} d="M3 7.5L12 3l9 4.5v9L12 21l-9-4.5z" /><path {...P} d="M3 7.5l9 4.5 9-4.5M12 12v9M7.5 5.2l9 4.6" /></svg>,
  truck: <svg viewBox="0 0 24 24"><path {...P} d="M2 6h11v10H2zM13 9h4l4 4v3h-8z" /><circle {...P} cx="6" cy="18" r="2" /><circle {...P} cx="17" cy="18" r="2" /></svg>,
  home: <svg viewBox="0 0 24 24"><path {...P} d="M3 11l9-7 9 7" /><path {...P} d="M5 10v10h14V10" /><path {...P} d="M10 20v-5h4v5" /></svg>,
  undo: <svg viewBox="0 0 24 24"><path {...P} d="M9 14L4 9l5-5" /><path {...P} d="M4 9h10a6 6 0 010 12h-3" /></svg>,
  x: <svg viewBox="0 0 24 24"><circle {...P} cx="12" cy="12" r="9" /><path {...P} d="M9 9l6 6M15 9l-6 6" /></svg>,
  clock: <svg viewBox="0 0 24 24"><circle {...P} cx="12" cy="12" r="9" /><path {...P} d="M12 7v5l3 2" /></svg>,
  pin: <svg viewBox="0 0 24 24"><path {...P} d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z" /><circle {...P} cx="12" cy="10" r="2.5" /></svg>,
  copy: <svg viewBox="0 0 24 24"><rect {...P} x="8" y="8" width="12" height="12" rx="2" /><path {...P} d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3" /></svg>,
  doc: <svg viewBox="0 0 24 24"><path {...P} d="M7 3h7l5 5v13H7z" /><path {...P} d="M14 3v5h5M10 13h6M10 17h6" /></svg>,
  bag: <svg viewBox="0 0 24 24"><path {...P} d="M5 8h14l-1 13H6z" /><path {...P} d="M9 8a3 3 0 016 0" /></svg>,
  spark: <svg viewBox="0 0 24 24"><path {...P} d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6" /></svg>,
};
