// Gemeinsame Geometrie für IK-Start und Messungen. Längen in Szeneneinheiten.

// Räumlicher Anfangswert. Der Hinweis ist ein Punkt auf der gewünschten Beugeseite.
// Keine Manipulation der Knochen. Gelenklimits und Oberflächen separat prüfen.
export function twoBoneSeed(start, end, hint, a, b) {
    const axis = end.clone().sub(start);
    const d = axis.length();
    if (![a, b, d].every(n => Number.isFinite(n) && n > 0) ||
        d > a + b + 1e-9 || d < Math.abs(a - b) - 1e-9) {
        throw new RangeError('Ziel außerhalb der geometrischen Reichweite oder Richtung undefiniert');
    }
    axis.normalize();
    const along = (a * a - b * b + d * d) / (2 * d);
    const radius = Math.sqrt(Math.max(0, a * a - along * along));
    const joint = start.clone().addScaledVector(axis, along);
    if (radius < 1e-8) return { joint, singular: true };
    const bend = hint.clone().sub(start);
    bend.addScaledVector(axis, -bend.dot(axis));
    if (!(bend.length() > 1e-8)) throw new RangeError('Beugehinweis liegt auf der Kettenachse');
    return { joint: joint.addScaledVector(bend.normalize(), radius), singular: false };
}

function clipY(points, height, sign) {
    const out = [];
    for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        const inside = (a.y - height) * sign >= 0;
        if (inside) out.push(a);
        if (inside !== ((b.y - height) * sign >= 0)) {
            out.push(a.clone().lerp(b, (height - a.y) / (b.y - a.y)));
        }
    }
    return out;
}

// Kleinster radialer Abstand zum Mantel im Höhenintervall. Auch Kanten und
// Dreiecksinneres prüfen. Kein euklidischer Abstand zu Deckel oder Boden.
export function radialGap(triangle, { bottom, top, radius }) {
    const points = clipY(clipY(triangle, bottom, 1), top, -1);
    if (!points.length) return Infinity;
    let min2 = Infinity, positive = false, negative = false;
    for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        const cross = a.x * b.z - a.z * b.x;
        positive ||= cross > 0;
        negative ||= cross < 0;
        const x = b.x - a.x, z = b.z - a.z;
        const t = Math.max(0, Math.min(1, -(a.x * x + a.z * z) / (x * x + z * z || 1)));
        min2 = Math.min(min2, (a.x + t * x) ** 2 + (a.z + t * z) ** 2);
    }
    if (positive !== negative) return -radius; // Achse im konvexen Polygon
    return Math.sqrt(min2) - radius;
}

export function triangleGaps(mesh, points, cylinder) {
    const index = mesh.geometry.index.array;
    return Array.from({ length: index.length / 3 }, (_, t) => {
        const i = t * 3;
        return radialGap([points[index[i]], points[index[i + 1]], points[index[i + 2]]], cylinder);
    });
}

// Verdrehung um die lokale Längsachse, vom GLB-Ruhezustand aus.
// Liefert keine klinisch gemessene Innen-/Außenrotation.
export function axialTwistRad(rest, current, localAxis) {
    if (!(localAxis.lengthSq() > 0)) throw new RangeError('Längsachse fehlt');
    const axis = localAxis.clone().normalize();
    const d = rest.clone().invert().multiply(current).normalize();
    const s = axis.x * d.x + axis.y * d.y + axis.z * d.z;
    if (Math.hypot(s, d.w) < 1e-6) throw new RangeError('Twist bei 180 Grad Swing unbestimmt');
    return Math.atan2(2 * s * d.w, d.w * d.w - s * s);
}
