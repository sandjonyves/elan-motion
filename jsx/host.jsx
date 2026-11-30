/*
 * Élan — script hôte Premiere Pro (ExtendScript, ES3).
 * Pose des keyframes sur Trajectoire (Position / Échelle / Rotation) et Opacité
 * des clips vidéo sélectionnés dans la timeline.
 *
 * Le panneau calcule les courbes (une valeur par image) et les envoie ici.
 * Réponses : "OK|message" ou "ERR|message".
 */
var Elan = (function () {
    var TICKS_PER_SECOND = 254016000000;

    function getSeq() {
        return (app.project && app.project.activeSequence) ? app.project.activeSequence : null;
    }

    function frameDuration(seq) {
        return Number(seq.timebase) / TICKS_PER_SECOND;
    }

    function mkTime(sec) {
        var t = new Time();
        t.seconds = sec;
        return t;
    }

    function selectedVideoClips(seq) {
        var sel = seq.getSelection();
        var out = [];
        if (!sel) return out;
        for (var i = 0; i < sel.length; i++) {
            var it = sel[i];
            if (it && it.mediaType === "Video" && it.components) out.push(it);
        }
        return out;
    }

    // Trouve un composant par matchName, ou à défaut par nom affiché (EN/FR).
    function findComp(item, matchName, names) {
        var comps = item.components;
        for (var i = 0; i < comps.numItems; i++) {
            var c = comps[i];
            if (c.matchName === matchName) return c;
        }
        for (var k = 0; k < comps.numItems; k++) {
            var c2 = comps[k];
            for (var j = 0; j < names.length; j++) {
                if (c2.displayName === names[j]) return c2;
            }
        }
        return null;
    }

    function getMotion(item) {
        return findComp(item, "AE.ADBE Motion", ["Motion", "Trajectoire", "Mouvement"]);
    }

    function getOpacity(item) {
        return findComp(item, "AE.ADBE Opacity", ["Opacity", "Opacité"]);
    }

    // Ordre des paramètres de Trajectoire :
    // 0 Position, 1 Échelle (ou Hauteur), 2 Largeur, 3 Échelle uniforme, 4 Rotation, 5 Point d'ancrage
    var P_POS = 0, P_SCALE = 1, P_SCALE_W = 2, P_UNIFORM = 3, P_ROT = 4;

    function baseValue(param, midTime) {
        try {
            if (param.isTimeVarying()) return param.getValueAtTime(midTime);
        } catch (e) {}
        return param.getValue();
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    // Construit la liste des pistes à animer pour un clip.
    function collectTracks(item, st) {
        var tracks = [];
        var motion = getMotion(item);
        var opac = getOpacity(item);

        if (motion) {
            if (st.slide) tracks.push({ p: motion.properties[P_POS], kind: "pos" });
            if (st.scale !== 1) {
                tracks.push({ p: motion.properties[P_SCALE], kind: "scale" });
                var uniform = true;
                try {
                    var u = motion.properties[P_UNIFORM].getValue();
                    uniform = !(u === false || u === 0);
                } catch (e) {}
                if (!uniform) tracks.push({ p: motion.properties[P_SCALE_W], kind: "scale" });
            }
            if (st.rot) tracks.push({ p: motion.properties[P_ROT], kind: "rot" });
        }
        if (opac && st.opacity !== 1) {
            tracks.push({ p: opac.properties[0], kind: "opacity" });
        }
        return tracks;
    }

    // Valeur de l'état "extrême" (début d'une entrée / fin d'une sortie).
    function stateValue(kind, base, st, dir) {
        if (kind === "pos") return [base[0] + dir[0] * st.slide, base[1] + dir[1] * st.slide];
        if (kind === "scale") return base * st.scale;
        if (kind === "rot") return base + st.rot;
        if (kind === "opacity") return base * st.opacity;
        return base;
    }

    function mix(kind, a, b, t) {
        if (kind === "pos") return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
        return lerp(a, b, t);
    }

    /*
     * part = {
     *   mode: "in" | "out",
     *   state: { slide, scale, rot, opacity },
     *   dir: [dx, dy],
     *   dur: secondes (timeline),
     *   maxFrac: part max de la durée du clip,
     *   samples: [[fraction, valeurEase], ...]
     * }
     */
    function animateClip(item, part, fd) {
        var inP = item.inPoint.seconds;
        var outP = item.outPoint.seconds;
        var len = item.end.seconds - item.start.seconds;
        if (len <= 0 || outP <= inP) return false;

        // Les keyframes sont en temps "source" : on compense un éventuel changement de vitesse.
        var ratio = (outP - inP) / len;
        var dur = Math.min(part.dur, len * part.maxFrac) * ratio;
        var lastFrame = fd * ratio;

        var t0;
        if (part.mode === "in") {
            t0 = inP;
        } else {
            t0 = outP - lastFrame - dur;
            if (t0 < inP) t0 = inP;
        }
        var midSec = inP + (outP - inP) / 2;
        var mid = mkTime(midSec);

        // Zone nettoyée avant de poser les nouvelles keyframes :
        // entrée = première moitié du clip, sortie = seconde moitié.
        // Ainsi, réappliquer avec une durée plus courte ne laisse pas de vieilles keyframes traîner.
        var clearFrom, clearTo;
        if (part.mode === "in") {
            clearFrom = inP - fd;
            clearTo = Math.max(t0 + dur, midSec - fd * 0.5);
        } else {
            clearFrom = Math.min(t0, midSec + fd * 0.5);
            clearTo = outP + fd;
        }

        var tracks = collectTracks(item, part.state);
        if (!tracks.length) return false;

        for (var i = 0; i < tracks.length; i++) {
            var tr = tracks[i];
            var p = tr.p;
            var base = baseValue(p, mid);
            var extreme = stateValue(tr.kind, base, part.state, part.dir);

            if (p.isTimeVarying()) {
                // Efface les anciennes keyframes dans la zone pour éviter d'empiler les animations.
                try { p.removeKeyRange(mkTime(clearFrom), mkTime(clearTo), false); } catch (e) {}
            } else {
                p.setTimeVarying(true);
            }

            var n = part.samples.length;
            for (var s = 0; s < n; s++) {
                var f = part.samples[s][0];
                var e = part.samples[s][1];
                var tm = mkTime(t0 + f * dur);
                var v = (part.mode === "in") ? mix(tr.kind, extreme, base, e)
                                             : mix(tr.kind, base, extreme, e);
                p.addKey(tm);
                p.setValueAtKey(tm, v, (s === n - 1));
            }
        }
        return true;
    }

    function wrap(fn) {
        try {
            return fn();
        } catch (e) {
            return "ERR|" + e.toString() + (e.line ? " (ligne " + e.line + ")" : "");
        }
    }

    function info() {
        return wrap(function () {
            var seq = getSeq();
            if (!seq) return "ERR|Aucune séquence active";
            return "OK|" + (1 / frameDuration(seq));
        });
    }

    /*
     * payload = { kind: "in"|"out", part: {...} }
     *        ou { kind: "transition", a: {...}, b: {...} }
     */
    function apply(payload) {
        return wrap(function () {
            var seq = getSeq();
            if (!seq) return "ERR|Ouvre une séquence dans la timeline.";
            var fd = frameDuration(seq);
            var clips = selectedVideoClips(seq);
            if (!clips.length) return "ERR|Sélectionne au moins un clip vidéo dans la timeline.";

            var done = 0;
            if (payload.kind === "transition") {
                if (clips.length < 2) return "ERR|Sélectionne au moins 2 clips qui se suivent.";
                clips.sort(function (x, y) { return x.start.seconds - y.start.seconds; });
                for (var i = 0; i < clips.length - 1; i++) {
                    var okA = animateClip(clips[i], payload.a, fd);
                    var okB = animateClip(clips[i + 1], payload.b, fd);
                    if (okA || okB) done++;
                }
                return "OK|" + done + " transition(s) appliquée(s)";
            }

            for (var k = 0; k < clips.length; k++) {
                if (animateClip(clips[k], payload.part, fd)) done++;
            }
            return "OK|Animation appliquée sur " + done + " clip(s)";
        });
    }

    // Supprime les keyframes de Trajectoire / Opacité en gardant la valeur du milieu du clip.
    function reset() {
        return wrap(function () {
            var seq = getSeq();
            if (!seq) return "ERR|Ouvre une séquence dans la timeline.";
            var clips = selectedVideoClips(seq);
            if (!clips.length) return "ERR|Sélectionne au moins un clip vidéo.";
            var count = 0;
            for (var i = 0; i < clips.length; i++) {
                var item = clips[i];
                var mid = mkTime(item.inPoint.seconds + (item.outPoint.seconds - item.inPoint.seconds) / 2);
                var params = [];
                var motion = getMotion(item);
                var opac = getOpacity(item);
                if (motion) {
                    params.push(motion.properties[P_POS], motion.properties[P_SCALE],
                                motion.properties[P_SCALE_W], motion.properties[P_ROT]);
                }
                if (opac) params.push(opac.properties[0]);
                for (var j = 0; j < params.length; j++) {
                    var p = params[j];
                    if (p && p.isTimeVarying()) {
                        var v = p.getValueAtTime(mid);
                        p.setTimeVarying(false);
                        p.setValue(v, true);
                    }
                }
                count++;
            }
            return "OK|Animations supprimées sur " + count + " clip(s)";
        });
    }

    return { info: info, apply: apply, reset: reset, version: "1.0.0" };
})();
