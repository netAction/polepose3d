# R2 – korrigierte Galerie-Prüfstände

**Historischer Stand:** Die R3-Nutzervorgaben (einschließlich Fußkontaktvarianten, Oberschenkelrichtung, Blick, Schulterrotation und Griffpolung) sind nicht durch diesen Bericht freigegeben.

Die sechs Standbilder sind als Rigify-Frames 22–26 und 28 im gleichen Modell enthalten. Die letzte Galerie `fullPoses` bleibt unverändert. `fullPosesR2` ist über [R2-Prüfstand](http://127.0.0.1:8080/poses/index.html?review=r2&pose=Chair%20Spin) aufrufbar. Die zehn anderen Figuren bleiben unverändert. Kein poseabhängiges Verformen des Körpernetzes; die Winkel werden am Original-Rig eingestellt. Für Fireman und Crucifix wird mit Schuhen eine geringe Spreizung am Knie angewandt, um feste Schuhteile freizuhalten.

## Ergebnisse und offene Punkte

Messungen aus dem erneut geladenen GLB ohne die Schuhkorrektur, sofern nicht anders angegeben. Kontaktspannen sind die Längsausdehnungen der Dreiecke mit höchstens 2 mm Mindestspalt zur Pole, **keine nachgewiesenen durchgehend tragenden Flächen**. Die Winkel sind Beugung ab vollständiger Streckung.

| Pose | Korrigierte Merkmale | Noch offen |
|---|---|---|
| Chair Spin | Linker Arm 13,8° gegen Weltvertikale nach oben; rechter Ellenbogen 149 mm vor dem lokalen Bauchzentrum. Beide Hände greifen. | Überschneidungen an Brust/Arm und lokalen Gelenkfalten; vollständige Oberflächenfreigabe. |
| Front Hook Spin | Innerer Arm 2,4° gebeugt, 2,0° von der Vertikalen; Knie exakt gleich hoch, beide Schienbeine waagerecht. Hakenkontakt an beiden Segmenten. Abstand der nächsten Schuh-Mesh-Eckpunkte 19,7 mm. | Oberschenkel-/Unterarmüberschneidungen, genaue Schuh-zu-Schuh-Dreiecksprüfung. |
| Fireman Spin | Linker Arm 2,4°; rechter Unterarm 121 mm Kontaktspanne; beide Unterschenkel lange Gegenkontakte (320/416 mm); linker Fuß hinten, rechter vorn. | Mit Schuhen linke Schienbein-Spanne nur 105 mm (Ziel 120 mm), Hautüberschneidungen vor allem an Schultern und Oberschenkeln; Kontinuität der Klemmung prüfen. |
| Crucifix | Gesicht zur Pole, Fußstaffelung, Kontaktspannen an beiden Oberschenkeln 157/209 mm und beiden Unterschenkeln 395/339 mm. Keine vom Neutralzustand abweichenden Haut-Dreieckskreuzungen. | Mit Schuhen rechte Schienbein-Spanne nur 81 mm. Untere Kontaktzone, lange Gegenkontakte und sichtbare Stiefelflächen gesondert absichern. |
| Inverted Crucifix | Dieselbe neu gelöste Kontaktkonfiguration kontrolliert invertiert; Gesicht zur Pole, beide Knie 25,3°/28,0° gebeugt. Keine neuen Haut-Dreieckskreuzungen. | Knie über dem anfänglichen 5–25°-Vorschlag; mit Schuhen dieselbe verkürzte rechte Kontaktspanne wie beim aufrechten Crucifix; eigene Referenzvariante statt bloßer Übernahme verifizieren. |
| Butterfly | Linker Fuß 314 mm über dem Knie und 104 mm hinter der Trennebene; linkes Handgelenk 44 mm über dem Knie, Ellenbogen 2,4°, Wadenkontakt −1,5 mm. Kein tiefer Poleschnitt durch den Oberschenkel. | Unterarm/Rumpfüberschneidungen und Gelenkfalten; Referenzvariante verifizieren. |

Die sechs Einzelakten `<varianten-id>/r2/rigify-a/` enthalten Kandidat, Gelenkstellungen, Entwurf des Vorabgleichs und Messungen. Der Status bleibt **blocked**: Der vollständige Vorabgleich (insbesondere zwei sicher übereinstimmende Referenzansichten) wurde nicht geschlossen. Die Prüfungen der sichtbaren Outfit-Oberflächen, der zusammenhängenden Kontaktzonen und Gelenk-Twist-Grenzen sind noch nicht vollständig. Die Zwischenstände sind deshalb keine Freigaben.

Numerische Kernprüfungen: `node data/review-r2.mjs --assert-core`. Vollständige Messberichte erneut erzeugen: `node data/review-r2.mjs --write`. Alle vorhandenen und zwei neuen automatischen Regressionstests: `node --test data/*.test.mjs`.



### Nachmessung der neuen R3-Richtungsvorgaben am historischen R2

- Butterfly (Frame 28): linker Hüfte→Knie-Vektor −43,09°, rechter +39,44° gegen die Welt-Horizontale. Die neue Pflicht „beide nach oben“ besteht nicht.

- Die übrigen neuen R3-Ziele brauchen ihren eigenen Vorabgleich und Export-Prüfbericht. Die historischen R2-Tests haben diese Richtungen nicht geprüft.
