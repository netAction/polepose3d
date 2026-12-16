# Zwischenstände

Speichere wiederverwendbare Kalibrierungen und nachvollziehbare Lösungsstände hier. Die Dateien werden vom Viewer nicht geladen. Keine unbearbeiteten Bildsammlungen und keine Iterationsprotokolle pro Rechenschritt ablegen.

Unter [history/](history/) liegen frühere Beschreibungen von Hello Boys und Peter Pan für das Vorgängermodell. Maßgeblich für neue Durchläufe sind die [aktuellen Beschreibungen](../pose-descriptions.md).

## Gemeinsame Kalibrierung

- `calibration/<rig-id>/surfaces.json` enthält geprüfte Kontaktflächen. Pro Fläche ID, Seite, Kompressionsregion, Meshname, Dreiecke, baryzentrische Gewichte der Messpunkte, Normalen, Längsrichtung, zulässige Nachbarflächen, Prüfansichten und Status.
- `calibration/<rig-id>/grips/<griffart>-<seite>.json` enthält die lokal angepasste Handform, Handgelenkbezug, Achsenpunkt, gerichtete Einheitsachse, Richtung zur Handfläche, Finger- und Daumenflächen, Zylinderradius, Spaltverteilung und Umfangsabdeckung. Bindung an Handform und Unterarmdrehung dokumentieren.
- `calibration/<rig-id>/joints.json` enthält pro Gelenk Referenzrotation, lokale anatomische Achsen und Vorzeichen, Kopplungen, geprüfte Arbeitsbereiche und Nachweise aus einachsigen Testbewegungen.
- `calibration/<rig-id>/templates/<id>.json` enthält geprüfte Teilhaltungen als Startwerte mit Gültigkeitsbereich, kontrollierten Knochen und Qualitätsstatus. Nur geprüfte Stände übernehmen.

## Je Variante und Durchlauf

Pfad `<varianten-id>/<revision>/<lauf-id>/`. Die IDs bestehen aus Kleinbuchstaben, Ziffern und Bindestrichen. Bei neuen Eingaben einen neuen Lauf anlegen. Der letzte freigegebene Stand bleibt erhalten.

| Datei | Mindestinhalt |
|---|---|
| `manifest.json` | Formatversion, IDs, SHA-256 des Beschreibungsabschnitts, der Rig-Referenz, von `pole-contacts.mjs` und aller genutzten Kalibrierungen, Solver-Version, Zufallsstartwert falls benutzt, Einheiten, Status und Begründung |
| `targets.json` | Pro Merkmal ID, Priorität, Messgröße, Bezugssystem, Zielintervall, Toleranz, Herkunft, veränderliche Achsen. `poleContacts` mit ID, Mesh, Region, Rolle und Dreiecksliste pro Teilfläche. Kontaktpaare, Flächen-IDs, Richtungen und Beugehinweise. Offene Widersprüche |
| `ik.json` | Startvorlage, globale Transformation, Ziele und erreichte Positionen der vier Ketten, Gelenkhinweise, Beugeebenen, lokaler Twist, Reichweiten, Rigify-Stellwerte und Nummer des Blender-Frames, Fehler je Ziel und Abbruchgrund |
| `candidate.json` | Frame-Verweis im Format eines Eintrags von `fullPoses` zusammen mit dem Hash des zugehörigen GLB-Exports. Bei mehreren Lösungen die Auswahl im Bericht begründen |
| `checks.json` | Hash des Kandidaten, je Anforderungs-ID Soll, Ist, Einheit, Methode, Fundstelle und Ergebnis. `depthCheckPassed`, `contacts` und `violations` aus der Stangenprüfung sichern. Auch übrige Durchdringungen, ungetestete Bereiche, Exportvergleich und Ansichtsurteile erfassen |
| `views/` | Ansichten des erneut geladenen Kandidaten. Kameraposition, Ziel, Projektion, Bildausschnitt und Zuordnung der Detailbilder in `checks.json` festhalten |

`rig-id` ist der SHA-256 der generierten `rig-reference.json`. Textdateien vor dem Hashen auf LF vereinheitlichen. Vektoren als XYZ, Quaternionen als XYZW, Längen in Szeneneinheiten und Winkel in rad speichern. Abweichende Berichtseinheiten explizit kennzeichnen. Bezugsrahmen je Vektor angeben. Zahlen in Zwischenständen ohne Export-Rundung speichern.

Die Statusfolge lautet `draft` → `specified` → `solved` → `checked` → `approved`. Bei Konflikt `blocked` mit Grund und betroffenen IDs. `solved` bedeutet nur, dass ein Kandidat vorliegt. Für `checked` müssen alle Prüfungen ausgeführt und für `approved` alle Pflichtprüfungen einschließlich der Sichtprüfung bestanden sein. Jeder neue Kandidat entwertet den alten Prüfbericht. Bei geänderten Abhängigkeiten ab dem ersten betroffenen Schritt neu rechnen. Frühere IK-Werte dürfen dann nur als Startwerte dienen.
