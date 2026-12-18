# Historischer Prüfstand: Galerie-Erweiterung auf 16 Posen (R1)

**Überholt durch Nutzerkorrekturen (R2).** Diese Daten prüfen ausschließlich die frühere, teilweise falsche Variante. Die R2-Anforderungen in [pose-descriptions.md](../pose-descriptions.md) haben Vorrang. Die Frames 15–21 sind unverändert; für eine neue Lösung zuerst den Vorabgleich durchführen. Positive R1-Tests sind kein Nachweis der R2-Merkmale.

Die neuen Frames 15–21 sind in `poses.js` abrufbar. Die alten Frames 1–14 wurden am erneut geladenen GLB mit weniger als 0,002 mm maximaler Verschiebung verglichen. Kein neues Körpernetz oder neues Rig; keine poseabhängigen Körperverformungskorrekturen.

| Pose | Kontakt | Noch offen |
| --- | --- | --- |
| Chair Spin | beide Handflächen, Finger und Daumen | lokale Falten/Überschneidungen an Schulter, Ellenbogen, Handgelenk und Hüfte/Knie |
| Front Hook Spin | beide Griffe, linker Beinhaken | lokale Falten, endgültige Sichtprüfung aller Seiten nach letzter Armkorrektur |
| Fireman Spin | beide Griffe, beide Knöchel; klassische Riemen 0,91 / 0,71 mm | Overknee-Schaft links 2,82 mm / rechts 3,53 mm Abstand (Ziel +2 mm); lokale Schulterfalten |
| Crucifix | mediale Oberschenkel und obere Waden | Ellenbogen ca. 2°, kein neuer gemessener Schnitt des Hautnetzes |
| Inverted Crucifix | mediale Oberschenkel und obere Waden | Ellenbogen ca. 2°, kein neuer gemessener Schnitt des Hautnetzes |
| Chopper R4 | beide Griffe, rechte Taille und rechter Unterarm | [Fotovergleich](chopper/r4/index.html) |
| Butterfly | beide Griffe, linker Beinhaken | lokale Falten an Knie und Schulter |

Die Kontakt-Tiefenprüfung, Kettenlängen, die numerisch definierten Posemerkmale, Boden- und Schuhdurchdringungen wurden im exportierten Modell geprüft. Die zusätzliche Dreiecksschnittprüfung in `body-check.mjs` filtert gemeinsame topologische Eckpunkte und identische Schnitte in der Neutralpose. Sie ist kein vollständiger Nachweis gegen eingeschlossene Körperteile oder koplanare Schnitte. Verbleibende Überlappungen sind in den einzelnen `checks.json` mit Dreiecksnummern dokumentiert. Keine Aussage über die Tragfähigkeit in der Realität. Die anfänglichen sechs Prüfansichten und weitere Korrekturansichten wurden im Browser begutachtet; die abschließende vollständige Sichtserie und Bilddateien konnten nicht gesichert werden. Die neuen Einträge sind daher ein Prüfstand, keine vollständige anatomische Freigabe.

`node data/review-seven.mjs` wiederholt die numerischen Prüfungen; `--write` aktualisiert die Protokolle. Diese Prüfung ist auch in `node --test` enthalten. Die einzelnen Ziele, IK-Stände und Ergebnisse befinden sich in den Verzeichnissen `data/work/<varianten-id>/r1/rigify-a/`.
