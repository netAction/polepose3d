# Messgrundlage für das aktuelle Rig

[Messdaten](rig-reference.json) · [Messprogramm](measure.mjs) · [Ablauf](README.md)

## Bezugssystem und Wiedergabe

- Für diese Szene entspricht 1 Einheit 1 m. Millimeterangaben beziehen sich auf die Modellskala. Die Figur ist einschließlich Haaren und Schuhen im Reset rund 2,304 m hoch. Keine Körpermaße aus Fotos ungeprüft in Weltkoordinaten übernehmen.
- Welt-Y zeigt nach oben. In der Grundstellung liegt links aus Sicht der Figur bei +X, vorne bei +Z. Die Stange liegt bei X=Z=0, von Y=0,15 bis 4,15. Radius 0,022 m. Die achteckige Bühne ist 0,15 m hoch. Die Deckfläche hat einen Umkreisradius von 0,794 m, der äußere Rand 0,8 m. Der Montagering reicht bis Radius 0,065 m und liegt 0,5 mm über dem Deck. Den Bühnenrand bei tiefen Positionen berücksichtigen.
- Positionsformel für einen bereits im Modell verformten Punkt `p` vor der Ansichtsrotation ist `pW = globalPosition + c + R_YXZ(globalRotation) · (p − c)` mit `c = (0,1,0)`. Reset-Translation `XYZ = [0, 0.15, 0]`, globale Drehung null. Den Betrachtungswinkel des Viewers nie einbacken.
- Alle Knochenwerte sind **absolute lokale Eulerwinkel in rad**, XYZ-Komponenten in der jeweiligen Reihenfolge aus `bones[name].order`. Der Viewer setzt fehlende Knochen auf GLB-Ruhe. Quaternions für Bewegungen verwenden, für den Editor die stetige Eulerlösung nahe dem letzten gültigen Wert wählen. Äquivalente Eulertripel können unterschiedliche Korrekturen auslösen.
- In der JSON-Datei enthalten `restRad` und `restWorld` die GLB-Ruhe mit Reset-Translation. `resetRad` und `resetWorld` enthalten den Editor-Reset mit Schuhen nach den Korrekturen. `resetShift` ist der Abstand zwischen beiden Gelenkpositionen. `limitsRad` enthält die Editorintervalle in X-, Y-, Z-Reihenfolge. Alle 43 Knochen werden vom GLTFLoader mit den Namen des Viewers geladen.
- Benutze `loadRig()` aus [rig.mjs](rig.mjs) mit Node 24. `reset(heelsActive)` setzt die Figur zurück. `apply(input, 'editor')` startet immer aus der Ruhe, setzt die gelieferten XYZ-Werte und führt die originale `PoseEngine.updateAllCorrectiveBones()` aus. Die Eingabe muss die aktiven Stellwerte bereits begrenzen. `snapshot()` liefert alle korrigierten Winkel. `apply(snapshot, 'viewer')` gibt sie direkt wieder. Danach `position(name)` für Weltpositionen und `vertices(mesh)` für verformte Weltpunkte verwenden. Unsichtbare Schuhe auslassen.
- Der Editor rundet beim Kopieren auf drei Nachkommastellen. Bei direkter Ausgabe möglichst volle Genauigkeit erhalten. Prüfen, was tatsächlich gespeichert wurde. Die Messdatei rundet auf acht Nachkommastellen und ersetzt keine Laufzeitkinematik.

## Ketten und Reichweiten

Knochenursprünge geben die Gelenkzentren an. Links und rechts sind hier auf 0,01 mm gerundet gleich. Die einzelnen Werte stehen unter `chains`. Die Endpunktdistanz setzt einen festgehaltenen Kettenanfang voraus.

| Größe | Arm | Bein |
|---|---:|---:|
| Anfang → Mitte → Ende, S steht für L oder R | upper_armS → forearmS → handS | thighS → shinS → footS |
| Proximales Segment | 337,15 mm | 575,05 mm |
| Distales Segment | 295,19 mm | 450,24 mm |
| Geometrische Distanz ohne Limits | 41,95–632,34 mm | 124,81–1025,29 mm |
| Editor-X der Mitte | 0,02–2,30 rad | 0,18–2,43 rad |
| Räumliche Abweichung von einer Geraden über beide Segmente | 4,17–131,66° | 10,39–139,23° |
| Distanz mit den Editor-Randwerten | 261,75–631,92 mm | 375,84–1021,15 mm |

Die letzte Zeile wurde bei festen Nebenachsen wie nach Gizmo-Betätigung gemessen. Sie sagt nichts über die Erreichbarkeit einer beliebigen Orientierung aus. Die räumliche Abweichung ist der Winkel zwischen den beiden **jeweils nach distal** gerichteten Segmenten. Darin steckt auch der seitliche Achsversatz. Bei geforderter Streckung den kleinsten erreichbaren Winkel und die Silhouette bewerten. Die Richtung der Beugung muss separat stimmen.

Im Reset liegen die Schultergelenke 317,97 mm und die Hüftgelenke 256,84 mm auseinander. Die Schulterhöhe von 1940,32 mm liegt 525,67 mm über der Hüfthöhe von 1414,65 mm. Der Ursprung `spine` liegt 50,65 mm unter den Hüftgelenken. Höhen daher am ausdrücklich benannten Gelenk messen. Für eine Höhenvorgabe an der Kettenmitte ist bereits `|ΔY| ≤ Länge des ersten Segments` notwendig.

## Kopplungen und bekannte Konflikte

1. `spine` bleibt in GLB-Ruhe. Der Editor bewegt die Figur über die globale Gruppe. `spine003.x` wirkt zusätzlich auf zwei weitere Wirbel, `spine006.x` ebenfalls. Rumpf- und Kopfbewegung über die ganze Kette auswerten. Hüftkorrekturen L und R folgen teils verschiedenen Zielachsen.
2. `upper_arm` treibt Schulterblatt und Brust. Das Schultergelenk wandert bei geänderter Armrotation. `shoulder` ist kein freies zweites Kugelgelenk. Obere Arm- und Beinketten zeigen lokal fast exakt entlang +Y. Die direkte Kindposition ist die genauere Längsachse.
3. `forearmL/R.z` steht in der GLB-Ruhe bei +0,074737 bzw. −0,074737 rad. Die Handkopplung löst im Reset die Begrenzung **beider** Seiten auf +0,07 aus. Rechts verschiebt sich das Handgelenk dadurch gegenüber der GLB-Ruhe um 42,69 mm im Gesamt-Reset. Nie eine Seite durch blindes Negieren der lokalen Winkel erzeugen.
4. `hand.y` treibt `forearm.y` mit der Hälfte der gewickelten Änderung. Die parallele Handwurzel `handS001` folgt per Quaternion und trägt den Daumen. Finger sind im Modell gruppiert. Die Fingerketten werden im Editor über Vorlagen gesetzt. Einzeldrehungen aller Finger sind mit diesem Rig nicht darstellbar. Der rechte Daumenansatz hat in Ruhe Y=+0,564338 rad, während die Konfiguration −0,53 festschreibt. Auch gesperrte Knie-Nebenachsen weichen geringfügig von der Ruhe ab. Unveränderte Originalwerte getrennt von aktiv editierten Achsen bewerten und Konflikte protokollieren.
5. Mit Schuhen fixiert der Editor die Zehen auf (2,163, 0, −3,14) rad. Ohne Schuhe bleibt die Fußstellung zunächst erhalten. Die tiefste Stelle des Body-Meshs liegt dann 76,15 mm über der Bühne. Für Bodenkontakt die Fußform und die globale Höhe neu bestimmen.

## Oberflächen und Griffe

`surfaceSeeds` enthält pro Seite 15 geometrische Startpunkte auf dem barfüßigen Body-Mesh. Strahlen beginnen bei 25, 50 und 75 Prozent der jeweiligen Segmentlänge. Sie laufen medial zur Körpermitte, für `shinFront` nach +Z und für `calfBack` nach −Z. Einzelstrahlen beginnen am Knie nach hinten, am Knöchel nach medial und auf halbem Weg vom Knöchel zum Zehenursprung nach vorne. `offset` ist die erste Trefferentfernung im Reset. Sie ändert sich mit der Verformung.

Die Nummer `triangle` zählt ab null. Für Indexbuffer `I`, Weltpunkte `V` und Gewichte `bary` ist der bewegte Punkt `Σᵢ bary[i] · V[I[3·triangle+i]]` für i=0,1,2. Die Normale aus den verformten Kanten bilden. Die Gewebeseite im Detailbild bestätigen und die zusammenhängende Fläche vor Nutzung markieren. Die Dreiecksnummern gelten nur für das geprüfte GLB.

`gripDiagnostic` untersucht die bestehende Editor-Griffvorlage an der lokalen Hilfsachse beider Hände. Die Griffhilfe hat 23 mm Radius. Gemessen wird mit **22 mm** Radius auf derselben Achse. Die enthaltenen Body-Dreiecke sind Suchbereiche für Handfläche, Finger, Spitzen und Daumen. Links beträgt der kleinste radiale Spalt im Fingerbereich −12,57 mm. Rechts erreicht die Achse sogar ein Handflächendreieck. Die Hilfsachse ist damit als fertiger IK-Anker unbrauchbar.

Für jede Griffart und Seite die Fingerform und eine lokale Zylinderachse gemeinsam anpassen. Fixiere den Bezugspunkt auf der Achse als Lotfuß des Handgelenks. Speichere dazu Achsenrichtung und die radiale Richtung zur Handfläche. Das ergibt einen vollständigen Griffrahmen. Ist `H` dessen Transformation von Griff- nach Handkoordinaten und `G` der gewünschte Griffrahmen in der Welt, gilt `W_hand = G · H⁻¹`. Erst die Translation von `W_hand` liefert das Handgelenkziel. Die Kopplung mit dem Unterarm und die tatsächlich verformte Hand danach erneut messen.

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

**Messung.** Der Spalt ist positiv bei Abstand und negativ bei Eindringen. Pro benannter Teilfläche wird der kleinste Spalt ausgewertet. Das Ziel bezieht sich auf die tiefste Stelle, die harte Grenze gilt für jedes Dreieck. Bei zwei gegenüberliegenden Flächen mit je 8 mm Kompression können die Meshoberflächen in der Kontaktlinie 28 mm auseinanderliegen. Jede Seite muss einzeln bestehen. Weder den Stangenradius verändern noch das gesamte Bein pauschal als weich einstufen.

**Lackschuhe und Overknees.** Im Projekt gilt Lack als griffige Kontaktfläche. Bei einem Kniehaken darf der Schaft die Kontaktfläche der Wade oder der Kniekehle übernehmen. Die sichtbaren Texel über `_BODYINDEX` den benannten Körperdreiecken zuordnen und gegen dieselben regionalen Tiefengrenzen prüfen. Plateau und Absatz bleiben starr. Die Materialwahl im Viewer ändert die Pose nicht. Die Annahme beschreibt die Darstellung, eine Reibungssimulation findet nicht statt.

**Schutzmaske.** Zusätzlich zu den Angaben der KI sperrt die Prüfung bei diesem GLB konservativ ganze Dreiecke anhand der unverformten POSITION-Daten. Geschützt sind Dreiecke ab Y=1,86 m und solche, die den vorderen mittleren Beckenbereich X=±0,06 m, Y=1,145–1,27 m, Z=0–0,2 m schneiden. Das sind Näherungen für das aktuelle Mesh. Bei Modellwechsel erneut prüfen. Eine weiche Zuordnung in diesem Bereich bricht die Vorbereitung ab. Die Kontaktfläche dann am Rig nachprüfen und gegebenenfalls in getrennte Teilflächen aufteilen.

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

Diese Vergleichswerte sind weder kombinierbare Maxima noch direkte Eulergrenzen. Prüfe bei Abweichungen die Referenz, die anatomische Nullstellung, das Zusammenspiel der Segmente und die sichtbare Verformung. Vor allem bei Wirbelsäule, Hüftrotation, Hand und Daumen erst die Achsen am Rig testen. Grenzen von ±4 rad im Editor liefern dafür keine belastbare Aussage. Ungeklärte Extremstellungen verhindern die Freigabe.

## Formkorrektur für statische Posen

Das optionale Feld `meta.shape` verweist auf eine Korrektur in [pose-shapes.js](../assets/models/pose-shapes.js). Der Viewer und die Messroutine wenden sie vor dem Skinning auf Körper und Kleidung an. Ohne dieses Feld bleibt die Geometrie des Ausgangsmodells erhalten.

`bird-of-paradise-v1` gehört zur Gelenkstellung von [Lauf 2](work/bird-of-paradise/1/run-2/manifest.json). Bei Änderungen an der Gelenkstellung zuerst ohne Formkorrektur lösen. Anschließend die Oberfläche und beide Outfits erneut prüfen. Die Indizes sind an die Meshes der verwendeten GLB-Dateien gebunden. Der Editor allein stellt diese Korrektur nicht dar.

Beim [Forearm Stand](work/forearm-stand/1/run-1/manifest.json) zieht `forearm-stand-v1` nur die seitlichen Haarsträhnen zwischen die Oberarme. Die Gelenkstellung und die Auflageflächen auf der Bühne bleiben davon unabhängig. Die Zielkoordinaten in diesem Lauf beziehen sich auf die Figur vor ihrer Drehung um Y. Der Winkel `yawRad` steht in den Zieldaten.
