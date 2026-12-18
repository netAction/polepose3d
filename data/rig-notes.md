# Messgrundlage für Realistic Female · Rigify A

[Messdaten](rig-reference.json) · [Messprogramm](measure.mjs) · [Ablauf](README.md)

## Bezugssystem und Wiedergabe

- In der Galerie sind +Y oben und +Z nach vorn. Die linke Seite der Figur liegt in der Ruhe bei +X. Blender verwendet (X, −Z, Y). Die Bühne endet bei Y = 0,15 m, die Pole hat 22 mm Radius und reicht bis Y = 4,15 m.
- `await loadRig()` aus [rig.mjs](rig.mjs) lädt dieselbe Datei und dieselbe Wiedergabe wie die Galerie. `rig.reset()` wählt Frame 1. `rig.apply({frame}, 'wine')` zeigt den Body, `'sport'` intern die Materialgruppen des Grundmodells ohne Galerie-Outfit. Die Zeitwerte aus dem Clip verwenden. Die Nummern beginnen bei 1. Es handelt sich um einzelne Haltungen.
- `rig.position('DEF-handL')` liefert die Weltposition des linken Handgelenks. `rig.vertices(mesh)` liefert die verformten Weltpunkte. Alle drei Materialteile in `rig.torso` gehören zum Körper. Das eigenständige Kleidungsnetz ist nach der ersten Auswahl als `rig.suit` verfügbar und wird pro Frame zwischengespeichert.

## Ketten und Griffe

In [rig-reference.json](rig-reference.json) stehen die 73 Gelenkpositionen der Ruhe, die Längen der vier Ketten zwischen den Gelenkzentren und die Zuordnung der Körpermeshes. Die Unterteilung durch zusätzliche Deformationsknochen berücksichtigen. Hüften und Oberarme hängen im Export teilweise direkt am Rig. Bewegungen in Blender über die Rigify-Controller lösen.

[build-gallery.py](../assets/models/blender/build-gallery.py) übernimmt den linken Griff aus Peter Pan einschließlich der Finger. Für die andere Seite wird die Stellung gespiegelt. Handrahmen um die Stangenachse ausrichten, Reichweite von der bewegten Schulter neu berechnen und den Arm anhand eines Ellenbogenhinweises lösen. Die Griffstellung ist ein Ausgangspunkt. Die Funktion der Hand und die Verteilung der Kontakte für jede Variante prüfen.

## Nachgiebigkeit an der Stange

Die Figur hat keine simulierten Weichteile. Eine kleine örtliche Überschneidung mit dem unveränderten 44-mm-Zylinder stellt visuell Druck dar. Die [Kontaktprüfung](pole-contacts.mjs) enthält die verbindlichen Startwerte. Sie sind gestalterische Annahmen und müssen am Modell beurteilt werden.

| Region | Schlüssel | Ziel beim Tragen oder Klemmen | Harte Grenze |
|---|---|---:|---:|
| Oberschenkelinnenseite | `thighMedial` | 4–8 mm | 12 mm |
| Gesäß | `buttock` | 3–6 mm | 10 mm |
| Kniekehle | `kneeBack` | 2–5 mm | 8 mm |
| Wade | `calf` | 2–4 mm | 6 mm |
| Bauch und Taille | `abdomen` | 2–5 mm | 8 mm |
| Achselhöhle | `armpit` | 2–5 mm | 8 mm |
| Handfläche | `palm` | 1–3 mm | 4 mm |
| Finger einschließlich Spitzen | `fingers` | 1–2 mm | 3 mm |
| Daumen | `thumb` | 1–2 mm | 3 mm |
| Schienbein | `shinFront` | 0–1 mm | 2 mm |
| Knöchel | `ankle` | 0–1 mm | 2 mm |
| Schambeinregion, Kopf, sonstige feste Fläche | `pubic`, `head`, `rigid` | 0 mm | 0 mm |

**Rollen.** `load` und `clamp` verwenden die Tabelle. Für `guide` beginnt das Ziel bei null, oberes Ziel und Maximum halbieren sich. Für `touch` ist das Ziel null und das Maximum der kleinere Wert aus 1 mm und halber Grenze. `free` fordert 5 mm Abstand. Jede nicht zugeordnete Fläche erlaubt 0 mm Eindringen und muss keinen Kontakt herstellen. Schutzbereiche brauchen also keine Berührung. Nur bei ausdrücklich gefordertem Kontakt sind bis zu 2 mm positiver Spalt zulässig.

**Länglicher Unterarmkontakt.** Ein Unterarm als tragende Fläche (z. B. Fireman Spin) darf weder allein als Handgriff noch pauschal als weiche Zone behandelt werden. Vor der IK die referenzgemäß zugewandte Seite und den anatomischen Kontaktstreifen kalibrieren. Der aktuelle Tiefenvalidator hat noch keine eigene Weichteilklasse für Unterarme: bis zu einer belegten Flächenkalibrierung gelten dort `rigid` (0 mm Eindringen, bis +2 mm Kontaktspalt); am Knochen, Handgelenk und Ellenbogen nie pauschal Nachgiebigkeit erlauben. Wenn eine weichere Teilfläche erforderlich ist, eigene Region und konservative Grenzen vor dem Lösen versionieren, mit Regressionstests absichern und die Messreferenz aktualisieren. Mindestkontaktlänge, Abdeckung und Richtung gemäß [Vorabgleich](README.md#22-kontaktart-ausdehnung-und-reihenfolge-separat-spezifizieren) separat prüfen.

**Messung.** Der Spalt ist positiv bei Abstand und negativ bei Eindringen. Pro benannter Teilfläche wird der kleinste Spalt ausgewertet. Das Ziel bezieht sich auf die tiefste Stelle, die harte Grenze gilt für jedes Dreieck. Bei zwei gegenüberliegenden Flächen mit je 8 mm Kompression können die Meshoberflächen in der Kontaktlinie 28 mm auseinanderliegen. Jede Seite muss einzeln bestehen. Weder den Stangenradius verändern noch das gesamte Bein pauschal als weich einstufen.

**Schutzmaske.** Die Prüfung sperrt Dreiecke ab Y = 1,39 m sowie im vorderen mittleren Beckenbereich X = ±0,06 m, Y = 0,76–0,90 m, Z = 0–0,20 m anhand der unverformten Positionen. Bei Modellwechsel neu prüfen. Das separat berechnete Kleidungsstück wird auf Überschneidungen geprüft.

**Grenzen der Prüfung.** Die Tiefenprüfung schützt vor zu großer radialer Überschneidung. Prüfe zusätzlich, ob die Stange auf der vorgesehenen Oberflächenseite bleibt. Sie darf weder die Rückseite einer dünnen Gewebefalte noch die gegenüberliegende Seite eines Körperteils durchstoßen. Dafür Außenflächen, Normalen, Querschnitte und Nahansichten prüfen. Kontaktflächen von Kleidung separat und höchstens mit dem Profil der darunterliegenden Fläche zuordnen. Kleidung allein belegt keinen Körperkontakt. Für Körperteile untereinander gelten die bisherigen Kollisionsregeln.

## Anatomische Orientierung

Als Größenordnung für **einzelne** Bewegungen dienen die [Messdefinitionen und Tafeln I und II aus 38 CFR § 4.71](https://www.govinfo.gov/content/pkg/CFR-2023-title38-vol1/pdf/CFR-2023-title38-vol1-sec4-71.pdf) und zum Vergleich die [CDC-Referenzdaten nach Altersgruppe und Geschlecht](https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index_1704899060.html). Die folgenden gerundeten Prüfwerte stammen aus den Tafeln.

| Bewegung | Orientierung in Grad |
|---|---|
| Armhebung nach vorn oder seitlich einschließlich Schultergürtel | 180 |
| Schulter-Innen- / Außenrotation in der definierten Messstellung | 90 / 90 |
| Ellenbogenbeugung, Unterarm-Pronation / Supination | 145, 80 / 85 |
| Handgelenk Beugung / Streckung, radial / ulnar | 80 / 70, 20 / 45 |
| Hüftbeugung / Abduktion, Kniebeugung | 125 / 45, 140 |
| Fußhebung / Fußsenkung | 20 / 45 |

Diese Vergleichswerte sind weder kombinierbare Maxima noch direkte Eulergrenzen. Prüfe bei Abweichungen die Referenz, die anatomische Nullstellung, das Zusammenspiel der Segmente und die sichtbare Verformung. Vor allem bei Wirbelsäule, Hüftrotation, Hand und Daumen erst die Achsen am Rig testen. Ungeklärte Extremstellungen verhindern die Freigabe.


## Ausstattung als Kontaktgeometrie

Heels und Overknees haben im Projekt dieselbe Heel-Form, Fuß-/Gelenkstellung und dieselben Fußkontaktfunktionen. Der Lackstiefelschaft ersetzt die bedeckte Haut; seine Griffigkeit entspricht nach Nutzervorgabe genau dem nackten Bein. Dies ist eine Projektannahme, keine physikalisch gemessene Reibzahl und keine pauschale Kompressionsfreigabe. Die tatsächlich sichtbare Außengeometrie der Schäfte/Sohle/Plateau/Absatz muss separat geprüft werden. Harte Bauteile `rigid` mit 0 mm Eindringen. Für eine kalibrierte weiche Schaftkontaktfläche die passende darunterliegende anatomische Grenze nutzen; nicht den Schaft als gesamten weichen Körper freigeben.

`preparePoleCheck(rig, patches, equipmentMeshes)` nimmt als dritten Parameter `{id, mesh, compressionRegions:[]}` je sichtbarem Equipmentmesh. `id` ist stabil und stimmt mit `poleContacts.mesh` überein, auch wenn der prozedurale Meshname leer ist. Standard ist starr. Nur explizit kalibrierte Schaftflächen können ihre relevante anatomische Kompressionsklasse freigeben (z. B. `calf`). Für bedeckte Beine keine Hautpatches als Ersatzkontakt und keine zusätzliche Reibung anrechnen. Alle freien Schuhteile ebenfalls registrieren; separat Schuh/Schuh, Schuh/Körper und Schuh/Kleidung kontrollieren. Die Stangenprüfung alleine misst weder die Kontinuität aller Haltepunkte noch die Lasttragfähigkeit.
