/*
 * Bibliothèque de presets Élan.
 *
 * Un "état" décrit la position extrême de l'animation par rapport au clip normal :
 *   slide   : décalage en largeurs d'image (1 = complètement hors-champ), dans la direction choisie
 *   scale   : multiplicateur d'échelle (0 = invisible, 1 = inchangé, 2 = deux fois plus grand)
 *   rot     : rotation ajoutée en degrés
 *   opacity : multiplicateur d'opacité (0 = transparent, 1 = inchangé)
 *
 * cat "in"         -> l'état "from" est le point de départ, le clip arrive vers sa position normale
 * cat "out"        -> l'état "to" est le point d'arrivée, le clip part de sa position normale
 * cat "transition" -> "a" = sortie du clip A, "b" = entrée du clip B (flip: direction inversée)
 *
 * ease : linear, sine, quad, cubic, quart, expo, back, elastic, bounce
 * directional : true si la direction choisie dans le panneau s'applique
 *
 * Pour ajouter un preset : copie une ligne, change l'id et les valeurs, recharge le panneau.
 */
window.ELAN_PRESETS = [
  // ---------- ENTRÉES ----------
  { id: "in-fade",       cat: "in", name: "Fondu",            ease: "quad",    from: { opacity: 0 } },
  { id: "in-slide",      cat: "in", name: "Glissement",       ease: "expo",    from: { slide: 1 }, directional: true },
  { id: "in-drift",      cat: "in", name: "Glissement doux",  ease: "cubic",   from: { slide: 0.12, opacity: 0 }, directional: true },
  { id: "in-pop",        cat: "in", name: "Pop",              ease: "back",    from: { scale: 0 } },
  { id: "in-punch",      cat: "in", name: "Zoom punch",       ease: "expo",    from: { scale: 1.35, opacity: 0 } },
  { id: "in-grow",       cat: "in", name: "Dézoom",           ease: "cubic",   from: { scale: 0.7, opacity: 0 } },
  { id: "in-bounce",     cat: "in", name: "Chute rebond",     ease: "bounce",  from: { slide: 1 }, directional: true },
  { id: "in-elastic",    cat: "in", name: "Élastique",        ease: "elastic", from: { scale: 0 } },
  { id: "in-spin",       cat: "in", name: "Tourbillon",       ease: "back",    from: { scale: 0, rot: -180 } },
  { id: "in-swing",      cat: "in", name: "Bascule",          ease: "cubic",   from: { slide: 0.1, rot: 12, opacity: 0 }, directional: true },
  { id: "in-whip",       cat: "in", name: "Whip",             ease: "expo",    from: { slide: 1.2, opacity: 0.2 }, directional: true },
  { id: "in-reveal",     cat: "in", name: "Révélation lente", ease: "sine",    from: { scale: 1.15, opacity: 0 } },

  // ---------- SORTIES ----------
  { id: "out-fade",      cat: "out", name: "Fondu",           ease: "quad",    to: { opacity: 0 } },
  { id: "out-slide",     cat: "out", name: "Glissement",      ease: "expo",    to: { slide: 1 }, directional: true },
  { id: "out-drift",     cat: "out", name: "Glissement doux", ease: "cubic",   to: { slide: 0.12, opacity: 0 }, directional: true },
  { id: "out-shrink",    cat: "out", name: "Rétrécir",        ease: "back",    to: { scale: 0 } },
  { id: "out-punch",     cat: "out", name: "Zoom punch",      ease: "expo",    to: { scale: 1.5, opacity: 0 } },
  { id: "out-recede",    cat: "out", name: "Éloigner",        ease: "cubic",   to: { scale: 0.7, opacity: 0 } },
  { id: "out-spin",      cat: "out", name: "Tourbillon",      ease: "back",    to: { scale: 0, rot: 180 } },
  { id: "out-swing",     cat: "out", name: "Bascule",         ease: "cubic",   to: { slide: 0.1, rot: -12, opacity: 0 }, directional: true },
  { id: "out-whip",      cat: "out", name: "Whip",            ease: "expo",    to: { slide: 1.2, opacity: 0.2 }, directional: true },

  // ---------- TRANSITIONS (entre 2 clips qui se suivent) ----------
  { id: "tr-dip",        cat: "transition", name: "Fondu par le noir", ease: "quad",
    a: { to: { opacity: 0 } }, b: { from: { opacity: 0 } } },
  { id: "tr-whip",       cat: "transition", name: "Whip pan",          ease: "expo", directional: true,
    a: { to: { slide: 1 } }, b: { from: { slide: 1 }, flip: true } },
  { id: "tr-push",       cat: "transition", name: "Poussée",           ease: "cubic", directional: true,
    a: { to: { slide: 1 } }, b: { from: { slide: 1 }, flip: true } },
  { id: "tr-zoom-in",    cat: "transition", name: "Zoom traversant",   ease: "expo",
    a: { to: { scale: 2.5 } }, b: { from: { scale: 2.5 } } },
  { id: "tr-zoom-out",   cat: "transition", name: "Zoom arrière",      ease: "cubic",
    a: { to: { scale: 0.5, opacity: 0 } }, b: { from: { scale: 1.6, opacity: 0 } } },
  { id: "tr-spin",       cat: "transition", name: "Spin",              ease: "expo",
    a: { to: { scale: 2, rot: 180 } }, b: { from: { scale: 2, rot: -180 } } },
  { id: "tr-flash-zoom", cat: "transition", name: "Punch fondu",       ease: "expo",
    a: { to: { scale: 1.3, opacity: 0 } }, b: { from: { scale: 0.8, opacity: 0 } } }
];
