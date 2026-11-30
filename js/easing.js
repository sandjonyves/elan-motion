/* Courbes d'accélération (easing).
 * Chaque famille a une version "in" (démarre lentement) et "out" (finit lentement).
 * Une entrée utilise la version "out", une sortie la version "in".
 */
(function (global) {
  const PI = Math.PI;
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const c4 = (2 * PI) / 3;

  function outBounce(x) {
    const n1 = 7.5625, d1 = 2.75;
    if (x < 1 / d1) return n1 * x * x;
    if (x < 2 / d1) { x -= 1.5 / d1; return n1 * x * x + 0.75; }
    if (x < 2.5 / d1) { x -= 2.25 / d1; return n1 * x * x + 0.9375; }
    x -= 2.625 / d1;
    return n1 * x * x + 0.984375;
  }

  const families = {
    linear:  { label: "Linéaire",     in: x => x,                         out: x => x },
    sine:    { label: "Douce",        in: x => 1 - Math.cos((x * PI) / 2), out: x => Math.sin((x * PI) / 2) },
    quad:    { label: "Quad",         in: x => x * x,                      out: x => 1 - (1 - x) * (1 - x) },
    cubic:   { label: "Cubique",      in: x => x * x * x,                  out: x => 1 - Math.pow(1 - x, 3) },
    quart:   { label: "Quartique",    in: x => Math.pow(x, 4),             out: x => 1 - Math.pow(1 - x, 4) },
    expo:    { label: "Expo (punchy)",
               in:  x => (x === 0 ? 0 : Math.pow(2, 10 * x - 10)),
               out: x => (x === 1 ? 1 : 1 - Math.pow(2, -10 * x)) },
    back:    { label: "Dépassement",
               in:  x => c3 * x * x * x - c1 * x * x,
               out: x => 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2) },
    elastic: { label: "Élastique",
               in:  x => (x === 0 ? 0 : x === 1 ? 1 : -Math.pow(2, 10 * x - 10) * Math.sin((x * 10 - 10.75) * c4)),
               out: x => (x === 0 ? 0 : x === 1 ? 1 : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1) },
    bounce:  { label: "Rebond",       in: x => 1 - outBounce(1 - x),      out: outBounce }
  };

  global.ElanEase = {
    families,
    /** mode "in" (entrée) -> courbe out ; mode "out" (sortie) -> courbe in */
    forMode(family, mode) {
      const f = families[family] || families.cubic;
      return mode === "in" ? f.out : f.in;
    }
  };
})(window);
