# Zwischenstände

Speichere wiederverwendbare Kalibrierungen und nachvollziehbare Lösungsstände hier. Die Dateien werden vom Viewer nicht geladen. Keine unbearbeiteten Bildsammlungen und keine Iterationsprotokolle pro Rechenschritt ablegen.

Unter [history/](history/) liegen frühere Beschreibungen von Hello Boys und Peter Pan für das Vorgängermodell sowie die [R1-Beschreibungen der Galerie-Erweiterung](history/gallery-seven-r1.md). Die sieben R1- und R2-Frames sind historische Prüfstände; [R2-Beschreibungen](history/gallery-seven-r2-spec.md) sind eingefroren. R3 gilt für die sieben Korrekturen, Cupid R2. Maßgeblich für neue Durchläufe sind die [aktuellen Beschreibungen](../pose-descriptions.md).

## Gemeinsame Kalibrierung

- `calibration/<rig-id>/surfaces.json` enthält geprüfte Kontaktflächen. Pro Fläche ID, Seite, Kompressionsregion, Meshname, Dreiecke, baryzentrische Gewichte der Messpunkte, Normalen, Längsrichtung, zulässige Nachbarflächen, Prüfansichten und Status.
- `calibration/<rig-id>/grips/<griffart>-<seite>.json` enthält die lokal angepasste Handform, Handgelenkbezug, Achsenpunkt, gerichtete Einheitsachse, Richtung zur Handfläche, Finger- und Daumenflächen, Zylinderradius, Spaltverteilung und Umfangsabdeckung. Bindung an Handform und Unterarmdrehung dokumentieren.
- `calibration/<rig-id>/joints.json` enthält pro Gelenk Referenzrotation, lokale anatomische Achsen und Vorzeichen, Kopplungen, geprüfte Arbeitsbereiche und Nachweise aus einachsigen Testbewegungen.
- `calibration/<rig-id>/templates/<id>.json` enthält geprüfte Teilhaltungen als Startwerte mit Gültigkeitsbereich, kontrollierten Knochen und Qualitätsstatus. Nur geprüfte Stände übernehmen.

## Je Variante und Durchlauf

Pfad `<varianten-id>/<revision>/<lauf-id>/<bare|classic|overknee>/`. Pro Gesamt-Lauf eine gemeinsame `release.json` im Elternverzeichnis mit drei unabhängigen Pfadverweisen; classic und overknee referenzieren denselben Frame und dieselbe Gelenkstellung. Alte R1/R2-Akten bleiben an ihren bisherigen Orten. Die IDs bestehen aus Kleinbuchstaben, Ziffern und Bindestrichen. Bei neuen Eingaben einen neuen Lauf anlegen. Der letzte freigegebene Stand bleibt erhalten.

| Datei | Mindestinhalt |
|---|---|
| `manifest.json` | Formatversion, IDs, SHA-256 des Beschreibungsabschnitts, der Rig-Referenz, von `pole-contacts.mjs` und aller genutzten Kalibrierungen, Solver-Version, Zufallsstartwert falls benutzt, Einheiten, Status und Begründung |
| `preflight.json` | Vorabgleich nach Abschnitt 2.1–2.4, Format 2, Schuhvariante und exakte Equipment-Geometrie. Aktueller Beschreibungsabschnitt samt Hash/Revision, Bildbelege, feste L/R-Rollen, Stangen-Trennrichtung, vollständige Matrix für beide Körperseiten, Anforderungs- und Ziel-IDs, Konflikte, grobe Reichweitenprüfung, einzelne Kontaktpläne mit Ausdehnung und Gegenkontaktpaare. Vor IK mit `node data/preflight.mjs <preflight.json> <targets.json>` validieren. |
| `targets.json` | Pro Merkmal ID, Priorität, Messgröße, Bezugssystem, Zielintervall, Toleranz, Herkunft, veränderliche Achsen. `poleContacts` mit ID, Mesh, Region, Rolle und Dreiecksliste pro Teilfläche. Kontaktpaare, Flächen-IDs, Richtungen und Beugehinweise. Offene Widersprüche. Neuer Prüfplan: jede Ziel-ID eindeutig, `requirementIds`, `sourceIds`, `priority`, `metric`, `frame`, `checkType`, `side`, `interval` (alternativ `expected`), `tolerance` (mit Einheit bzw. qualitativem Kriterium), `method`, `views`. |
| `ik.json` | Startvorlage, globale Transformation, Ziele und erreichte Positionen der vier Ketten, Gelenkhinweise, Beugeebenen, lokaler Twist, Reichweiten, Rigify-Stellwerte und Nummer des Blender-Frames, Fehler je Ziel und Abbruchgrund |
| `candidate.json` | Frame-Verweis/`pose` im Format eines Eintrags von `fullPoses` zusammen mit `modelSha256`, `footwear`, `equipmentGeometryId`. Bei mehreren Lösungen die Auswahl im Bericht begründen |
| `checks.json` | Hashes des Vorabplans, Ziele, Kandidaten und Modell; je Ziel-ID unabhängiges `results[]` mit Soll/Ist, Einheit, Methode, Fundstelle, Ansichten und Status. `depthCheckPassed`, `contacts` und `violations` aus der Stangenprüfung sichern. Auch übrige Durchdringungen, ungetestete Bereiche, Exportvergleich und Ansichtsurteile erfassen |
| `views/` | Ansichten des erneut geladenen Kandidaten. Kameraposition, Ziel, Projektion, Bildausschnitt und Zuordnung der Detailbilder in `checks.json` festhalten |

`rig-id` ist der SHA-256 der generierten `rig-reference.json`. Textdateien vor dem Hashen auf LF vereinheitlichen. Vektoren als XYZ, Quaternionen als XYZW, Längen in Szeneneinheiten und Winkel in rad speichern. Abweichende Berichtseinheiten explizit kennzeichnen. Bezugsrahmen je Vektor angeben. Zahlen in Zwischenständen ohne Export-Rundung speichern.

Für neue Läufe zunächst `node data/preflight.mjs --init <varianten-id> <laufverzeichnis>/preflight.json <bare|classic|overknee>` ausführen. Die Datei enthält einen Entwurf mit allen aktuellen IDs; kein Überschreiben bereits vorhandener Entwürfe. Der Code prüft die Vollständigkeit des Plans, nicht die fachliche Wahrheit der Bildbelege. Der Hash ist SHA-256 des auf LF normierten und an den Rändern getrimmten Abschnitts. Beim Aktualisieren von `targets.json` die Anforderungs- und Quellenverknüpfungen beibehalten; eine ID darf mehrere Ziel-IDs umfassen, um jede atomare Bedingung zu prüfen. Für neue Varianten niemals die Prüfberichte einer anderen Revision als Freigabe behandeln.

Die Statusfolge lautet `draft` → `specified` → `solved` → `checked` → `approved`. Bei Konflikt `blocked` mit Grund und betroffenen IDs. `specified` erfordert einen inhaltlich nachvollziehbaren und strukturell bestandenen Vorabgleich. `solved` bedeutet nur, dass ein Kandidat vorliegt. Für `checked` müssen alle Prüfungen ausgeführt und für `approved` alle Pflichtprüfungen einschließlich der Sichtprüfung bestanden sein. Jeder neue Kandidat entwertet den alten Prüfbericht. Bei geänderten Abhängigkeiten ab dem ersten betroffenen Schritt neu rechnen. Frühere IK-Werte dürfen dann nur als Startwerte dienen.

Aktueller R2-Prüfstand der sieben Galerie-Erweiterungen: [gallery-seven-r2.md](gallery-seven-r2.md). Die gesonderten R2-Frames sind im gemeinsamen Rigify-Export enthalten; der Viewer zeigt sie ausdrücklich über `?review=r2`. Die R1-Prüfberichte bleiben historisch. Die R2-Statuswerte sind wegen offener Pflichtprüfungen keine Freigabe.

Die Freigabe neuer Läufe erfolgt nach `--accept` je Schuhvariante und `--release` für die drei Varianten gemeinsam. R2-Viewer ist ein historischer Prüfstand, kein aktueller R3-Stand.
