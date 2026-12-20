# KI-Workflow für Pole-Posen

**Arbeitsauftrag an die KI.** Erzeuge eine einzelne, benannte Variante aus ihrer [Beschreibung](pose-descriptions.md). Die verbindlichen Merkmale müssen an der geladenen Figur nachvollziehbar sein. Lass bei einem ungelösten Pflichtmerkmal den letzten veröffentlichten Stand unverändert. Lege den besten Versuch, den konkreten Fehler und die nächste notwendige Entscheidung in [work/](work/README.md) ab.

**Drehwinkel vor der Freigabe prüfen.** Für jede Variante zuerst die zulässigen Drehungen relativ zur Neutralstellung und zum jeweiligen Nachbarsegment festlegen. Am Export die gemeinsame Bewegung herausrechnen und den axialen Anteil getrennt von der Gesamtrotation prüfen. Ein erreichter Kontakt kompensiert keine Überschreitung. Bei Konflikten Rumpflage, Griffseite und Reichweite gemeinsam neu lösen. Keine Korrektur durch verdrehte Gelenke.

Für Chopper R4 und Butterfly R3 prüft `node --test data/review-r3.test.mjs` technische Obergrenzen in Grad (axial / gesamt). Becken gegen Brustkorb 30 / 50, Schlüsselbein gegen Brustkorb 35 / 50, Hand gegen distalen Unterarm 40 / 80, zweites gegen erstes Rig-Segment von Oberarm, Unterarm, Ober- und Unterschenkel 45 / 50. Diese Grenzen dienen der Fehlererkennung am Rig. Sie ersetzen weder die Prüfung der Beugeebenen noch die Sichtkontrolle. Jeder fehlgeschlagene Pflichtcheck sperrt die Freigabe.

## Schulter und Arm bei jeder Pose prüfen

1. Nach dem Export `node data/arm-audit.mjs` ausführen. Die Prüfung umfasst beide Seiten aller Galerieposen und getrennte Schuhframes. Sie misst vom Brustkorb über das Schlüsselbein bis zur Hand die relative Drehung der benachbarten Segmente. Winkel in Grad sind aufgerundet. Die Prüfgrenzen in [arm-audit.mjs](arm-audit.mjs) sind technische Warnschwellen des Modells.
2. Die exportierte Haut mit allen aktiven Formkorrekturen prüfen. Bei 65 mm Abstand zur Schulter darf die Querschnittsmitte höchstens 32 mm von der Schulter-Ellenbogen-Achse abweichen, bei 90 mm höchstens 20 mm, bei 120, 145, 170 und 195 mm höchstens 14 mm. Ab mehr als 60° Beugung muss die Ellenbogenspitze mindestens 13 mm über den Gelenkpunkt in Richtung der äußeren Winkelhalbierenden hinausragen. Diese modellbezogenen Grenzen sperren die Freigabe unabhängig von den Kontaktbefunden. Zusätzlich aus der Aufsicht und im Profil kontrollieren, dass die Schulter in den geraden Oberarm übergeht und die Beugung am Gelenk bleibt.
3. `node --test data/*.test.mjs` prüft zusätzlich Beugerichtung, Kontakte und die Trägerbreite von Gigi, Imogen und Nova. Bei Gigi wird auch die hintere Außenkante relativ zum Brustkorb gemessen. In der Nahansicht von vorne, hinten und schräg auf Schulterkappe, Achselfalte, eingeschnürte Armabschnitte, Handgelenk und Träger achten. Bei fast gestrecktem Arm die Ellenbogenebene ausdrücklich kontrollieren.
4. [Offene Befunde](arm-findings.json) dokumentieren den Bestand pro Pose und Seite. Die Felder mit der Endung `Pairs` zählen sich schneidende Dreieckspaare gegenüber der Neutralpose. Kontaktfalten können dabei mitgezählt werden. Die Zahl ist kein Maß für die Eindringtiefe. Ein grüner Regressionstest bedeutet, dass keine zusätzlichen oder größeren Befunde vorliegen. Neue Posen haben keine Ausnahmen. Bei Korrekturen behobene Einträge entfernen und geringere Werte nach Sichtprüfung nachführen. Die Datei nicht automatisch aus einem neuen Export überschreiben.

```mermaid
flowchart TD
    A["Beschreibung und Referenzen klären"] --> S["Schuhvarianten und Kontaktträger festlegen"]
    S --> B["Messbare Ziele und Kontaktflächen festlegen"]
    B --> P{"Vorabgleich: alle Merkmale spezifiziert?"}
    P -->|Nein| A
    P -->|Ja| C["Vorlagen anpassen und Ganzkörper-IK lösen"]
    C --> D{"Mesh, Gelenke und Ansichten bestanden?"}
    D -->|Geometrie korrigieren| C
    D -->|Widerspruch klären| B
    D -->|Ja| V["Alle Schuhvarianten abnehmen"]
    V -->|Offen| C
    V -->|Bestanden| E["Geprüften Export in poses.js übernehmen"]
```

## 1. Messstand und Eingaben sichern

Lies [Rig und Messgrundlage](rig-notes.md) und [Zwischenstände](work/README.md). Führe diese beiden Prüfungen mit Node 24 im Projektstamm aus.

```sh
node data/measure.mjs
node --test
```

Der erste Aufruf vergleicht den aktuellen Export und die Messwerte mit [rig-reference.json](rig-reference.json). Bei Änderungen zunächst Geometrie, Kontakte und Wiedergabe vergleichen, danach mit `node data/measure.mjs --write` die Messreferenz aktualisieren. Die Tests decken unter anderem die Wiedergabe der 16 Posen, Kontaktregionen, Stoffdicke und Schnittbreiten ab.

Die Galerie verwendet das Standard-Rig A mit der überarbeiteten Armhaltung bei Bird of Paradise. Für neue Haltungen die Rigify-Steuerung in [build-gallery.py](../assets/models/blender/build-gallery.py) erweitern und den [Export](../README.md) neu erzeugen. Das Körpernetz und seine Gewichte bleiben für alle Posen gleich. [poses.js](poses.js) ordnet die Namen den Blender-Frames zu. Der Viewer berechnet den Body unabhängig von der Wahl der Pose und behält die Materialauswahl bei.

## 2. Die Beschreibung in prüfbare Bedingungen übersetzen

1. Wähle genau einen Eintrag. Bestehende Frame-Verweise in `poses.js` gelten ohne Prüfbericht als ungeprüft. Nutzermerkmale haben Vorrang bei der Wahl der Variante. Recherchiere bei Bedarf weitere Ansichten derselben Ausführung, möglichst derselben Bewegungsphase. Trenne Beobachtung, Schlussfolgerung und offene Frage. Keine Tiefenangabe allein aus einer frontalen Projektion ableiten.
2. Benenne jede Seite aus Sicht der Figur. Definiere innen und außen pro Gliedmaße und Abschnitt. Halte die Zuordnung während der Optimierung stabil. Spiegele bei Bedarf das ganze Zielsystem samt Griffen, Beugehinweisen, Kreuzungen und Normalen. Löse anschließend auf dem realen Rig der Gegenseite neu.
3. Erstelle `targets.json`. Jede Pflicht-ID braucht mindestens eine Prüfung. Ersetze unbestimmte Ortsangaben durch Landmarke, Bezugssystem, Richtung und Intervall. Pro Gelenkmitte den gewünschten räumlichen Bereich **und** die Beugeseite festlegen. Pro Kontakt Fläche und Gegenfläche benennen. Zulässige Änderungen der Kontaktposition entlang und um die Stange explizit beschränken.
4. Verwende für absolute Höhe Welt-Y. Für Körperbezüge am Becken den Mittelpunkt beider `thigh`-Ursprünge, am Brustkorb den Mittelpunkt beider `upper_arm`-Ursprünge verwenden. Für eine körperfeste Richtung die Linksachse vom rechten zum linken Gelenk bilden. Die Richtung vom Becken zum Brustkorb orthogonal zur Linksachse projizieren und normieren. Vorne ist Linksachse × Hochachse. Bei starker Krümmung oder Verdrehung die lokale Ausrichtung des betreffenden Segments aus der kalibrierten Ruhelage mitführen. Bei degenerierten Achsen keine Seite erraten.
5. Lege die Stangenkoordinaten als Höhe Y, Radius `hypot(X,Z)` und Azimut `atan2(Z,X)` fest. Winkeldifferenzen auf ±π wickeln. Für die Bedingung „zwischen“ auf mehreren Höhen die **vorab definierte** horizontale Trennrichtung verwenden. Die beteiligten Flächen müssen auf den vereinbarten Seiten liegen. Prüfe zusätzlich, ob die Verbindung der gegenüberliegenden Querschnitte den Stangenquerschnitt einschließt und die Stange nur an den vorgesehenen Flächen innerhalb der jeweiligen Tiefengrenze eindringt. Reihenfolge und Kontakt sind zwei getrennte Anforderungen.

### 2.1 Verbindlicher Vorabgleich (Gate vor der IK)

Der Name der Figur und ein allgemeiner Silhouettenvergleich genügen nicht. Die **Identität der Pose** muss geklärt sein, bevor irgendeine neue Gelenkrotation berechnet wird. Abweichungen zwischen einer fotografischen Variante und einer Nutzervorgabe können selbst bei perfekten Kontaktspalten die falsche Pose ergeben.

1. **Variantenabgleich.** Recherchiere eine passende Bild-/Videoreferenz und mindestens eine weitere informative Ansicht derselben Variante und Bewegungsphase (insbesondere Profil, Rück- oder Schrägansicht für die Tiefenstaffelung; bei Video zwei passende Perspektiven/Beobachtungen). Eine Beschreibung wie „seitlich frei“ darf eine geforderte Streckung, Höhe oder Kontaktstrecke nicht ersetzen. Halte URL, konkrete Ansicht bzw. Videoframe, Beobachtung und zugehörige Anforderungs-ID getrennt fest. Nutze Nutzerbeschreibungen als verbindliche Evidenz; widersprechende Quellen ausschließen oder Widerspruch klären. Ist eine Tiefenrelation nicht sichtbar oder widersprechen Referenzen einander, markiere sie `unknown`; keine stillschweigende Annahme. Bilder anderer Varianten derselben Pose können die betreffende Variante nicht belegen.
2. **Posekarte anlegen.** Vor der IK ein räumliches, grobes Skelett- und Kontaktbild in Front-/Rücken- und Profilprojektion planen. Die Pole ist dabei eine feste Achse mit Radius. Definiere die Trennrichtung der Vorder-/Rückseite der Pole als horizontalen Einheitsvektor `n` im Referenzsystem; signed distance eines Punkts ist `dot(n, (X,0,Z))`. Positive Seite ist „vor“, negative „hinter“. Dieses System einschließlich Vorzeichen vor der Lösung fixieren; nicht nach Kamera oder Ergebnis wählen. Die lokale anatomische Vorderachse des Rumpfs, des Kopfes oder eines Segments ist davon zu unterscheiden. Unter „innen“/„außen“ nicht die vermeintlich nähere Hand nach der Optimierung verstehen: je Arm und Bein L/R zuordnen und verlangte Gleich-/Gegenseitigkeit angeben. Bei Spiegelung alle Beziehungen, Trennvektoren, Beugehinweise und Griffpolaritäten gemeinsam abbilden.
3. **Vollständigkeitsmatrix ausfüllen.** Erfasse jede Zeile der nachstehenden Tabelle unabhängig von der auffälligsten Hauptfigur. Für jede Seite explizit festlegen, was Kontakt, frei, gestreckt, gebeugt, parallel, gekreuzt, vor/hinter/seitlich oder auf gleicher Höhe ist. Wo es Freiheitsgrade gibt, einen begrenzten Spielraum oder ausdrücklich eine gestalterisch freie Variable angeben. `unknown` bei P0/P1 blockiert den IK-Start; Nicht vorhandene Untermerkmale (z. B. Griff bei freier Hand oder Klemmung bei reinem Handgriff) ausdrücklich und mit Begründung als nicht erforderlich notieren; keine ganze Matrixzeile überspringen. Keine globale Annahme, dass alle Posen dieselben Winkel, Griffe oder Kniehaken haben.
4. **Prüfplan und grobe Machbarkeit.** Jedes Merkmal als eindeutige ID mit Bezugssystem, Landmarken, Soll/Intervall, Toleranz, Prüfmethode und Quellenbezug in `targets.json` übersetzen. Schon anhand der neutralen Rig-Daten, Segmentlängen, kalibrierten Handrahmen, Kontaktstreifen und Zielpunkte die Reichweiten und gegenseitige Anordnung prüfen. Für gestreckte Ketten muss der Abstand von Ansatz zu Ende der Strecklänge entsprechen; für gekoppelte Ketten alle Ziele gemeinsam vergleichen. Für längliche Kontakte besonders prüfen, ob Segmentlänge, Biegung, Mantelrichtung und übrige Haltepunkte überhaupt zusammenpassen. Eine grobe Projektion des Zielgerüsts ist hilfreich und dokumentiert **beabsichtigte** Positionen; sie beweist noch nicht die spätere Mesh-Kollision oder den echten Kontakt. Erst nach dieser Prüfung dürfen Startvorlagen und IK erzeugt werden. Bei nicht erreichbaren Zielintervallen vor der Lösung die zulässigen Variablen oder Referenzvariante klären.

| Prüfbereich (Schlüssel in preflight.json) | Was vor dem Lösen feststehen muss |
|---|---|
| `variant` | Genaue Variante, Bewegungsphase, Referenzmerkmale, Nutzerabweichungen, feste vs. freie Ziele |
| `sides` | Anatomische L/R-Zuordnung für innere/äußere Arme und Beine, Gleich-/Gegenseitigkeit, Spiegelung |
| `torso` | Position/Ausrichtung von Becken, Brustkorb, Schultern, Rücken und Taille relativ zur Pole; vorhandene Haltepunkte |
| `head` | Kopf-/Gesichtsausrichtung einschließlich Blick zur/weg von der Pole unabhängig von Kamera, Freiraum zu Armen und Boden |
| `leftArm`, `rightArm` | Schulterposition und -richtung, Ellenbogenlage relativ zu Bauch/Brust/Rücken und Hüfte, Beugeebene, Beugung/Streckung, Richtung Ober-/Unterarm, Unterarmfläche als Kontakt oder frei |
| `leftHand`, `rightHand` | Handposition, Griffhöhe relativ zu Kopf/Schulter/Hüfte/Knie und anderer Hand, Griffart/Polarität, Umschluss oder freie Hand |
| `leftLeg`, `rightLeg` | Hüfte/Oberschenkelrotation und -richtung, Knieposition, -beugung und -beugeebene, Unterschenkelrichtung, Kontaktseite von Bein und Knie, free leg |
| `feet` | Beide Fuß-/Schuhseiten vor/hinter/seitlich der Pole, relative Höhen, Kreuzung/Abstände, Sohle/Ferse/Absatz als Kontakt oder frei |
| `relations` | Alle paarweisen Höhen (Hände/Knie/Füße), räumlichen Winkel und Abstände, vor/hinter- bzw. Kreuzungsreihenfolge, Kopplung von Arm- und Beinseite; jede Relation eigenständig prüfen |
| `contacts` | Vollständige Liste von Hand-, Arm-, Rumpf-, Bein-, Fuß-, Schuh-, Boden- und ggf. Klemmkontakten mit Seite, Flächen-ID, Rolle, Gegenfläche, Richtung und Ausdehnung; ebenso Bereiche ohne Kontakt |
| `freeSpace` | Kopf/Arme/Rumpf/Beine/Schuhe zueinander und zur Pole/Bühne, alle zwingend freien Bereiche, keine unerwünschten Haltepunkte |
| `equipment` | Barfuß, Heels, Overknees und Outfit; welche Flächen je Ausstattung tatsächlich tragen, identische Sohlen-/Skelettlage soweit verlangt |
| `reachability` | Vier Kettenlängen, vorbereitete Endpunkt-/Gelenkziele, erreichbare Höhe/Richtung/Beugung und mögliche Konflikte der Kontaktpaare; keine Modellskalierung |
| `leftShoulder`, `rightShoulder` | Jeweils Elevation/Rotation des Schultergürtels, anatomische Oberarm-Twist-Achse, Ellenbogenbeugeachse und vollständige Achsel-/Schulterhautkontur; unabhängige P0-Ziele für Twist, Gelenkausrichtung, Oberfläche |
| `leftGripPolarity`, `rightGripPolarity` | Je Hand Griff von vorn/hinten/seitlich, Daumen oben/unten, Fingerfolge, Handfläche und Zugrichtung. Freie Hand ausdrücklich als solche prüfen |
| `leftThighDirection`, `rightThighDirection` | Gerichteter Hüfte→Knie-Vektor, Steigung und seitliche Ausrichtung je Seite, nicht aus Knielage, Fußhöhe oder Gesamtbeinlinie ableiten |
| `leftFootDirection`, `rightFootDirection` | Jeweils gerichtete Fußlängsachse, Zehenrichtung, Sohle und Drehung relativ zu anderem Fuß und Pole; sichtbare Schuhachse zusätzlich prüfen |
| `headDirection` | Gerichtete lokale Gesichtsvorderachse relativ zur Pole (zur/weg/seitlich), nicht Körperrichtung oder Kamera übernehmen |
| `pelvisPoleRelation` | Abstand der benannten Becken-/Schrittsoberfläche zur Pole, von Haltepunkten getrennt; Knie-Linie ggf. relativ zur Kopfseite in festem Projektionssystem |
| `armTorsoRelation` | Armführung vor/hinter/am/abseits des Rumpfs, Ober- und Unterarm einzeln; Kontakt, Nähe und unerlaubte Durchdringung separat |

Die genauen Datei- und Felddefinitionen stehen in [preflight-format.md](preflight-format.md). Für die Prüfakte verwende `node data/preflight.mjs --init <varianten-id> <laufverzeichnis>/preflight.json <bare|classic|overknee>`. Es erzeugt einen **Entwurf**, übernimmt alle Anforderungs-IDs des aktuellen Beschreibungsabschnitts und verankert dessen Hash. Ergänze die Beobachtungen, die Posekarte, alle Matrixzeilen, die Kontakte und die Machbarkeitsnachweise. Dann erzeuge `targets.json` mit den zugeordneten Prüf-IDs und führe aus:

```sh
node data/preflight.mjs <laufverzeichnis>/preflight.json <laufverzeichnis>/targets.json
```

Der Validator verweigert den IK-Start bei fehlenden Matrixzeilen, nicht aufgelösten Widersprüchen, fehlenden Referenzansichten, ungeprüften Machbarkeitsannahmen, unvollständiger Anforderungsabdeckung, fehlenden Kontaktplänen und veralteter Beschreibungsrevision. Er prüft die Struktur und Verknüpfungen der Angaben; **er ersetzt weder die tatsächliche Referenzrecherche noch die geometrische Überprüfung der Aussagen**. Die ausführende KI muss Inhalt und Eignung der Referenzen prüfen. Ein bestandener Vorabcheck bedeutet `specified`, nicht `solved` oder `approved`. Bis zur Abnahme Pose und Kriterien nicht rückwirkend an ein optimiertes Ergebnis anpassen.

### 2.2 Kontaktart, Ausdehnung und Reihenfolge separat spezifizieren

- Ein Punktkontakt, ein Griffumschluss, eine flächige Auflage und ein längs der Pole anliegender Klemmkontakt sind unterschiedliche Bedingungen. Nicht nur das Berühren des Mantels prüfen.
- Long-/Flächenkontakte: Für **jede** betroffene Teilfläche in `preflight.json.contactPlan` den anatomischen Abschnitt, die Gegenfläche (Pole/Boden/Körper), Richtung, die konkrete Lage auf der Mantelseite und Rollen-ID festlegen. Bei `extent: "long"` bereits **vor** der IK eine Teilstrecke auf der Segmentachse zwischen zwei Landmarken (`regionRange` in [0,1]), Mindestlänge in mm und Mindestabdeckung dieses vereinbarten Bereichs angeben. Startvorschlag für eindeutig verlangten langen Kontakt: mindestens 60 % der im Referenzabgleich benannten Teilstrecke (nicht pauschal des ganzen Beins/Arms), in einer zusammenhängenden Kontaktstrecke. Mindestens alle 5 mm entlang der Segmentstrecke prüfen; höchstens 10 mm zusammenhängende Lücke als anfängliches Kriterium. Eine andere Länge/Abdeckung vor der Lösung begründen. Bei großer/flächiger Auflage zusätzlich Mindestquerbreite und Mindestfläche festlegen; nicht aus dem tiefsten Punkt oder bloßer Anzahl von Abtastpunkten ableiten.
- Kontaktmessung: aus dem verformten, sichtbar getragenen Mesh Punkte/Dreiecke im zulässigen Spaltband ermitteln, auf die vorab definierte Strecke projizieren. Nur Abschnitte mit Kontakt auf der richtigen Mantelseite zählen, die Querschnitte tatsächlich berühren. Länge der längsten zusammenhängenden belegten Strecke, gesamte belegte Länge, maximale Lücke, Querausdehnung/Fläche, Normalen und Tiefenverteilung protokollieren. Einzelne isolierte Kontakte zu einer gemeinsamen großen Strecke zu verrechnen ist unzulässig. Mehr Messpunkte im selben kleinen Dreieck machen daraus keinen langen Halt.
- Für zwei Klemmflächen die jeweilige Seite und den gemeinsamen Höhenbereich festlegen. In `pairChecks` Trennebene, beide Kontakt-IDs, Mindestüberlappung der Kontaktstrecken in Welt-Y und Abtastweite (Start: ≤10 mm) definieren. Je Querschnitt prüfen, dass die Gegenflächen den Mantel von den vorgesehenen Gegenseiten umfassen, ohne dass die Pole durch Gewebe hindurchgeht. Sind Kontakte absichtlich höhenversetzt, stattdessen die definierte Reihenfolge und getrennte Kontaktstrecken prüfen; kein erfundener gemeinsamer Querschnitt. Gleich-/Gegenseitigkeit von Griff und Fuß zusätzlich als eigene Regel.
- Bei `extent: "point"` gilt weiterhin die Punkt-/Tiefenprüfung mit räumlich verschiedenen Messpunkten; bei `extent: "patch"` die definierte Breite und Fläche und sichtbare Auflage mitprüfen. Ein Griff braucht Handballen, Fingerfolge, Daumenseite und Umschluss; ein langer Unterarmkontakt braucht seine eigene Region, auch wenn dieselbe Hand zusätzlich greift.
- Für „fast aneinander“ tatsächlichen minimalen Oberflächenspalt zwischen den genannten Teilen messen (bei Schuhen auch Plateau und Absatz). Das darf kein Abstand zwischen Gelenkzentren oder ein Mittelwert sein. Gleich hohe Gelenke über Welt-Y vergleichen; waagerechte/senkrechte Segmente je Segment als Winkel zur Welt-Horizontalen/-Vertikalen. Bei „Ellenbogen vor dem Bauch“ relativ zur lokalen Rumpfvorderachse und Bauchoberfläche am betroffenen Höhenbereich messen, nicht nur Schulter–Ellenbogen-Delta oder Kameraprojektion. Gesichtsausrichtung über die lokale Kopf-Vorderachse relativ zur Richtung zum Pole-Mantel messen. Für eine geforderte Streckung immer jede Kette einzeln prüfen, nur anhand der **kalibrierten** Streckgrenze und Beugeebene.



### 2.3 Schuhvarianten sind Kontaktgeometrie, nicht bloß Styling

Jede Pose wird für **bare (barfuß), classic (Pole-Heels), overknee (Lack-Overknees)** vorab spezifiziert und am jeweiligen sichtbaren Mesh geprüft. Nur bei Posen ohne Einfluss der Schuhe darf dieselbe Skelettstellung direkt wiederverwendet werden; die unabhängige Kollisions-/Kontaktprüfung bleibt Pflicht. Bei Fuß- oder Knöchelhaltepunkten wird bereits die IK mit der tatsächlichen gewählten Schuhgeometrie berechnet. Nicht erst nach einer gelungenen Barfuß-Pose die Knie beliebig spreizen oder den Fuß kippen, nur um Plateau/Absatz freizubekommen. Alle ursprünglichen Kontaktfunktionen gleichzeitig erhalten.

| Ausführung | Kontaktträger | Geometrische Vorgabe |
|---|---|---|
| bare | Sichtbare Fußhaut, Vorfuß/Sohle, gegebenenfalls Spann/Knöchel | Tatsächliche anatomische Fläche nach Referenz; benachbarte starre Knochen schützen. |
| classic | Lackoberteil/Sohle/Plateauseite; freie Haut wie bei bare | Schuh als Körper mit Dicke und Achsen behandeln. Plateau und Absatz sind starr; keine Durchdringung. Pflichtkontakt nicht an der verdeckten Barfuß-Sohle messen. |
| overknee | Gleiche Schuhflächen wie classic, zusätzlich sichtbarer Schaft anstelle der bedeckten Haut | **Dieselbe Pose und Heel-Geometrie wie classic**; Schaft hat als Projektannahme exakt dieselbe Griffigkeit wie nacktes Bein, nicht mehr und nicht weniger. Nur die geänderte Außengeometrie und zulässige Nachgiebigkeit der konkreten Kontaktstelle separat prüfen. |

- Erfasse je Ausführung die exakte Ausstattungs-/Geometrie-ID, sichtbare Mesh-ID, Kontaktfläche, Seite, Kontaktrolle und Härte. Allen Varianten gemeinsame funktionelle Kontakt-IDs aus der Beschreibung beibehalten, nur die physische Fläche austauschen (z. B. Vorfußhaut → Plateauseite). Je Fußkontakte eigene IDs, Kontakt und Fußlage nicht vermischen. Bei Fireman und beiden Crucifix-Varianten sind beide Fußkontakte **zusätzlich** zu den langen Beinflächen obligatorisch, für alle drei Ausführungen. Cupid hat einen tragenden Gegenkontakt am unteren Fuß/Schuh. Ein frei schwebender Schuh bei Pflichtkontakt ist falsch, auch wenn Wadenkontakt passt.
- Berechne die Schuhhülle vor der IK aus dem tatsächlichen Schuhmodell, mit Sohle, Plateau, Absatz, Bündchen und Stiefelschaft. An Kontaktzielen den Versatz des Schuhmantels zur FK-/IK-Gelenkmitte einrechnen. Alle Haltepunkte mit gemeinsamer Ganzkörperlösung, einschließlich vorgegebener Fußorientierung, Gegenkontakt und Restfreiheit. Eine leichte Änderung zwischen bare und classic ist möglich, wenn sie alle P0/P1- und Variantenziele erfüllt. classic und overknee verwenden dieselben Rigify-Werte; wenn Schaftgeometrie nicht passt, gemeinsame Lösung oder Ausstattungsgeometrie prüfen, nicht stillschweigend Pose oder Griffigkeit ändern.
- Verwende `preparePoleCheck(rig, patches, equipmentMeshes)` mit stabilen Equipment-IDs (siehe [Messgrundlage](rig-notes.md)). Register enthält **alle** sichtbaren Schuhteile, auch freie; kalibrierte Schaftbereiche und harte Bauteile getrennt kennzeichnen. Separat Schuh/Schuh, Schuh/Körper und Schuh/Kleidung auf unerlaubte Überschneidungen prüfen. Die Haut unter Schuh/Schaft zählt nicht als Kontaktträger. Reibungsannahme ist keine gemessene Tragfähigkeit.
- Erst wenn der gültige Vorabgleich jeder Ausführung geschlossen ist, jeweils Lösung erzeugen; danach pro Ausführung getrennte Messung und Ansichten. Bei klassisch und Overknee dieselbe Pose als Kandidat verwenden, beide Exporte mit jeweiliger sichtbarer Geometrie bestätigen. Wenn eine Variante trotz dokumentierter Versuche ungelöst bleibt, `blocked` belassen und erst nach ausdrücklicher Entscheidung deaktivieren; kein stiller Rückfall auf Barfuß oder eine fehlerhafte Schuhhaltung. Der spätere Viewer soll beim Schuhwechsel den geprüften Frame dieser Variante wählen; bestehende Auswahl und übrige Styles erhalten.

### 2.4 Gerichtete Posemerkmale vor und nach IK prüfen

Für jedes folgende Merkmal eine unabhängige Messung festlegen. Pro Seitenrolle eigene Ziel-ID, auch wenn der numerische Sollbereich gleich ist. Verwende [direction-metrics.mjs](direction-metrics.mjs) auf vorgeschlagenen Landmarken vor der IK und auf demselben Bezugsrahmen im neu geladenen Export. Nicht allein Endpunkte/Kontakte prüfen. Zielfenster aus Referenzen **vor** der IK festlegen; positive/negative Vorzeichen dürfen beim Fit nicht umgedreht werden.

| Prüftyp | Reproduzierbare Messung |
|---|---|
| `thighElevation` | Gerichteter Hüfte→Knie-Vektor: `atan2(ΔY,hypot(ΔX,ΔZ))` in Grad; aufwärts positiv. Für schräg aufwärts ein Intervall strikt zwischen 0° und 90°; je Bein. |
| `headFacing` | Winkel zwischen aus lokaler Kopfkalibrierung rotierter Gesichtsvorderachse und horizontaler Richtung vom Kopf zur Pole, 0° zur Pole, >90° von ihr weg. |
| `kneeLineHeadward` | Referenz-Projektionsebene mit Normalenvektor fixieren. Von Schritt zum Kopf projizierte Einheitsrichtung; Projektionen beider Knie relativ zum Schritt, Mittelpunkt und Minimum in mm. Positive Werte auf Kopfseite; die gesamte geforderte Knie-Linie und nicht nur den Mittelwert kontrollieren. |
| `kneeOutward`, `kneeBendPlane` | Hüfte→Knie auf die lokale anatomische Außenachse projizieren (mm, nach außen positiv); Kniebeugeebene und Schienbeinachse separat. |
| `footOrientation`, `footConvergenceLeft`, `footConvergenceRight` | Fußlängsachse Ferse→Zehen bzw. Schuhspitze kalibrieren. Für zueinander zeigende Füße je einen Kosinus mit der Richtung von eigenem zum anderen Fußzentrum messen (beide >0); Sollwinkel und Toleranz aus Referenz. Zusätzlich echten Oberflächenspalt messen. |
| `pelvisPoleProximity`, `torsoPoleDepth` | Radialer Spalt der benannten Schritt-/Beckenfläche oder gerichtete Rumpftiefe zur eingefrorenen Stangenseite. Nähe ≠ Kontakt; bei Schritt nie Kompression erzwingen. |
| `armTorsoRelation`, `armClearance`, `elbowPosition` | Gerichtete Lage zur lokalen Brust-/Bauchoberfläche an mehreren Höhen, Ober- und Unterarm getrennt. Bei „am Körper anliegend“ Sollnähe/Tangentialverlauf statt freiem Abstand; Hautkontakt erlaubt, Durchdringung nicht. Bei „vor der Brust“ positive freie Vorderseitenlage; Profil und Front prüfen. |
| `gripApproach`, `gripPolarity` | Einfalls-/Kontaktseite der Hand zur vorab festgelegten Stangen-Trennebene, kalibrierte lokale Daumenseitenachse nach Welt-Y transformieren (thumb-up / thumb-down). Freie Hände explizit als frei; Handgelenk und Fingerspitzen allein genügen nicht. |
| `shoulderTwist`, `shoulderAlignment`, `shoulderSurface` | Kalibrierte parent-lokale Swing-/Twist-Zerlegung von Oberarm, Schultergürtel und Unterarm; Restachse, Winkelgrenzen, Beugeebene und Bewegungsaufteilung separat. Sichtbarer Schulter-/Achselübergang in Front, Rücken, Profil und Nahaufnahme; keine Verdrehung durch Handziel kaschieren. |
| `footContact`, `equipmentClearance`, `equipmentIntegrity` | Pflichtkontakt an tatsächlicher Oberfläche, Tiefe/Spalt und Gegenkontakt; Abstände aller sichtbaren Teile und Formtreue unveränderter harter Geometrie. |

`preflight.mjs` erzwingt im Format 2 die zusätzlichen Matrixfelder und getrennten `checkType`-Ziele. Beschreibungen können feste Vorzeichen, Seiten und erwartete Griffpolung erzwingen. Für gerichtete Landmarkenmetriken berechnet der Validator aus `proposal.landmarks` bereits vor IK den Richtungswert; im Abnahmebericht aus den exportierten Landmarken erneut. Der Griffrahmen muss vorab zur geforderten Polung passen. Die anderen typisierten Merkmale verlangen begründete Machbarkeitsnachweise und später echte Oberflächen-/Gelenkprüfungen. Ein beschriftetes Feld allein ist kein fachlicher Nachweis.

## 3. Prioritäten und Toleranzen festlegen

| Rang | Umgang | Inhalt |
|---|---|---|
| P0 | Zwingende Gültigkeit | Gültige Transformationen, konstante Knochenlängen, richtige Gelenkrichtung, brauchbare anatomische Stellung, keine unzulässigen Durchdringungen, identische Wiedergabe |
| P1 | Zwingende Identität | Richtige Variante und Seite, alle Pflichtkontakte und Freiräume, Griffumschluss, Höhen, Beugeebenen, Kreuzungen, Ausrichtung und geforderte Streckung |
| P2 | Erst danach optimieren | Abweichung von Referenzen, natürliche Verteilung der Drehung, Abstand von Grenzstellungen und plausible Lastverteilung |
| P3 | Zuletzt verfeinern | Freie Linien, Blick, Finger- und Fußdetails, soweit nicht ausdrücklich Pflicht |

P0 und P1 müssen **gleichzeitig** bestehen. Kein gewichteter Mittelwert darf einen einzelnen Fehler verstecken. Verwende für jede quantitative Bedingung die Distanz zum erlaubten Intervall, geteilt durch ihre Toleranz. Bei einseitigen Grenzen nur die verletzte Seite zählen. Pro Rang zuerst die größte Verletzung, danach die Summe der Quadrate minimieren. Diskrete Fehler wie falsche Seite oder fehlende Fläche separat ausschließen. Bei Konflikten den kleinsten nachgewiesenen Widerspruch mit Soll und Ist melden.

### Numerische Startwerte für dieses Projekt

Diese Werte sind vorgeschlagene Prüftoleranzen. Sie sind von den gemessenen Rig-Daten getrennt. Nur für die angegebene Messart einsetzen. Engere explizite Vorgaben gehen vor. Abweichungen vor der Lösung begründen und versionieren.

| Messung | Startkriterium |
|---|---|
| Änderung einer Segmentlänge | höchstens 0,01 mm |
| Pflichtkontakt am idealen Stangenmantel | Spalt von −Maximum der Kontaktrolle bis +2 mm. [Regionale Ziele und Grenzen](rig-notes.md#nachgiebigkeit-an-der-stange) je Teilfläche anwenden |
| Ausdrücklich freier Abstand zur Stange | mindestens 5 mm für die Rolle `free` |
| Griffachse in der Kontaktzone | höchstens 1 mm Achsversatz an beiden Enden und höchstens 3° Richtungsfehler, richtige Polarität |
| Benannte Kontaktfläche | mindestens drei räumlich verschiedene Messpunkte im Kontaktband je geforderter Teilfläche, Abstand untereinander mindestens 2 mm. Ausdehnung und Richtung zusätzlich prüfen |
| Körperhöhe relativ zu einer benannten Landmarke | ±15 mm bei geforderter gleicher Höhe, sonst Intervall der Beschreibung |
| Richtungsziel, annähernde Streckung | ±5° für eine vorgegebene Richtung, bei Streckung höchstens 3° über dem gemessenen Minimalwinkel der Kette |
| Export gegenüber geprüftem Kandidaten | höchstens 1 mm maximale Verschiebung sichtbarer Meshpunkte, alle Pflichtprüfungen erneut bestanden |

Die 64 Segmente der gerenderten Stange weichen um bis zu `22 · (1 − cos(π/64)) ≈ 0,027 mm` vom idealen Kreis ab. Bei Grenzfällen das echte Stangenmesh zusätzlich prüfen. Die Kompressionswerte gelten ausschließlich für die Stange. Ungeklärte Schnittbefunde bleiben offen.

### Kontaktflächen an die Tiefenprüfung übergeben

Trage in `targets.json` unter `poleContacts` für jede zusammenhängende Teilfläche einen eigenen Eintrag ein. Er enthält `id`, `mesh`, `region`, `role` und `triangles` mit eindeutigen Dreiecksnummern ab null aus der geprüften Flächenkalibrierung. Für die gegenüberliegende Seite, Handfläche, Finger und Daumen jeweils getrennte IDs verwenden. Keine pauschale Erlaubnis für ganze Gliedmaßen. Unklare Flächen bleiben starr.

```js
import { preparePoleCheck } from './pole-contacts.mjs';

const check = preparePoleCheck(rig, targets.poleContacts);
// Nach jedem rig.apply(...) erneut auswerten, auch nach dem Export
const { depthCheckPassed, contacts, violations } = check();
```

- **P0** gilt für jedes Dreieck aller sichtbaren Meshes. Jede Überschreitung in `violations` sperrt den Kandidaten. Falsche Zuordnungen, doppelte Dreiecke oder geschützte Flächen vor dem Lösen klären.
- **P1** verlangt pro Kontakt `status === 'ok'`. Fehlende oder ausgeblendete Flächen sowie zu geringe Freiräume sperren die Freigabe. Ausdehnung, Normalen, Griffumschluss und Verlauf zusätzlich prüfen.
- **P2** minimiert `targetErrorMm` je Kontakt. So wird glaubwürdiger Druck gegenüber schwebenden Händen bevorzugt. Eine geringere Tiefe darf bei besserer Silhouette bleiben, solange P0 und P1 erfüllt sind. Kein Druckziel erzwingt die Annäherung eines freien Körperteils.

## 4. Kalibrieren und gemeinsam lösen

**Startbedingung.** Der Vorabgleich in Abschnitt 2.1, der Kontaktplan in 2.2, der Schuhvariantenplan in 2.3 und die gerichteten Merkmale in 2.4 müssen für die konkrete Ausführung vollständig und schlüssig sein; `preflight.mjs` muss bestanden sein. Ein fehlgeschlagener Vorabcheck sperrt diesen Schritt.

1. **Kalibrierung prüfen.** Nutze nur freigegebene Teilhaltungen und Griffrahmen mit passendem Rig-Stand. Fehlen sie, beginne mit Frame 1 und isoliere die betroffene Kette. Ändere jede freie Achse einzeln um zunächst ±0,05 rad innerhalb der Grenzen. Protokolliere Bewegung, Vorzeichen und mitbewegte Knochen. Prüfe danach den benötigten Arbeitsbereich schrittweise in mehreren Ansichten. Speichere die bestätigten Achsen, Flächen und Teilhaltungen für spätere Läufe. Für Griffe zuerst die lokale Hand am 44-mm-Zylinder kalibrieren.
2. **Machbarkeit prüfen.** Platziere Becken und Rumpf nach den tragenden Flächen. Ermittle die Hand- und Fußgelenkziele aus den Kontaktflächen. Prüfe für jede Kette Anfang, Ende, Länge, Höhenunterschied zur Gelenkmitte und die Reichweite aus `chains`. Ein Kontaktpunkt auf der Haut ist kein Gelenkzentrum. Bei Konflikten zuerst erlaubte globale Position, Rumpfneigung, Beckendrehung oder Griffhöhe verändern.
3. **IK initialisieren.** Übergebe `twoBoneSeed(start, end, hint, a, b)` drei Weltpunkte als Three.js-Vector3 und die beiden Segmentlängen. `hint` bezeichnet einen Punkt auf der gewünschten Beugeseite. Die Funktion wählt auf dem Lösungskreis die dem Hinweis zugewandte Gelenkmitte. Bei fast gerader Kette den letzten stabilen Ebenenhinweis aus der Vorlage behalten. Ein mathematisch unerreichbares Ziel nie unbemerkt auf die Reichweite kürzen.
4. **Rotationen bestimmen.** Richte die lokale Längsachse aus der GLB-Ruhe mit der kürzesten passenden Quaternion-Drehung aus. Führe die Beugeachse mit und ergänze nur die erforderliche Längsdrehung. Prüfe `axialTwistRad(restQuat, currentQuat, localAxis)` im Elternraum. Bei gegenläufigen Achsen die Referenzebene zur Auflösung verwenden. Ein fast halber Umlauf um den Oberarm ist ein Sperrsignal. Ein hoher Arm kann dagegen überwiegend durch Anheben entstehen. Prüfe zusätzlich Achsel, Schulterkontur, Ellbogenrichtung, Unterarmdrehung und Handorientierung.
5. **Ganzkörper-IK verfeinern.** Optimiere globale Translation und Drehung, Rumpf, die unabhängigen Gelenkachsen aller vier Ketten und zugelassene Kontaktparameter in einem gemeinsamen Zustand. Keine freien Korrekturknochen. Nach jedem Versuch alle Kopplungen und Weltmatrizen neu berechnen. Geeignet ist gedämpfte nichtlineare Ausgleichsrechnung mit Grenzen und mehreren Startwerten für Beugeebenen und Rumpflage. Bei einem neuen Kontakt oder einer Korrektur immer alle anderen Ketten erneut bewerten. Speichere in `ik.json` den besten Gesamtstand samt verbleibenden Fehlern.
6. **Konflikte behandeln.** Ist P0 oder P1 verletzt, zuerst die Ursache lokalisieren. Bei falscher Gelenkseite den Beugehinweis und die Achsen prüfen, bei falschem Griff den lokalen Griffrahmen, bei fehlender Reichweite die übergeordnete Lage. Bei stagnierender Optimierung mit anderer zulässiger Initialisierung wiederholen. Keine stillen Lockerungen, keine Skalierung von Knochen. Eine fehlgeschlagene Suche belegt noch keine prinzipielle Unmöglichkeit.

## 5. Kandidaten abnehmen

- **Stange.** Führe die Tiefenprüfung am geladenen Export aus und verlange `depthCheckPassed`. Sie verwendet `triangleGaps` auf jedem sichtbaren Mesh im Höhenintervall der Stange. Auch Dreiecksinneres und Kanten zählen. Boden und Endkappen separat prüfen. Pro Teilfläche den tiefsten Punkt mit Mesh, Dreieck, Soll und Ist sowie sämtliche Grenzverletzungen dokumentieren. Eine vollständige Durchdringung bleibt auch bei geringer Tiefe gesperrt. Für Flächenkontakte zusätzlich die vereinbarte Fläche dicht abtasten, Normalen und Verteilung kontrollieren. Ein einzelnes Minimum kann keinen Halt nachweisen. Für alle geplanten länglichen/flächigen Kontakte und Klemm-/Reihenfolgeregeln die zusätzlichen Kriterien aus Abschnitt 2.2 und den vorab fixierten Zielintervallen auswerten. Mindeststrecke, Abdeckung, Lücken und Querausdehnung als eigene P1-Prüfungen speichern.
- **Griff.** Handfläche, Finger und je nach Griffart Daumen getrennt prüfen. Azimut der Kontaktpunkte und der Fingerfolge um die Achse verfolgen. Der Verlauf muss die in der Kalibrierung geforderten Umfangsseiten erreichen. Handrücken, Handgelenk und Unterarm dürfen keinen Pflichtkontakt ersetzen. Jeweils entlang der Achse und von der Seite ansehen.
- **Körper.** Nach der Grobsuche mit Hüllkörpern am verformten Mesh Dreiecksschnitte prüfen, einschließlich Übergangsflächen mit gemischten Knochengewichten. Nur echte topologische Nachbarschaft und dokumentierte konstruktive Überlappungen ausnehmen. Bei geschlossenen Teilen auch vollständiges Eindringen ohne Oberflächenschnitt berücksichtigen. Kopf, Haare, Oberarme, Ellenbogen, Unterarme, Hände, Rumpf, beide Beine, Füße und Kleidung einbeziehen. Zulässige Berührung separat von Durchdringung behandeln. Die Reset-Figur dient zur Erkennung von Modellnähten, ihre Lage zur Stange ist keine gültige Kontaktvorlage.
- **Gelenke.** Alle unabhängigen und mitbewegten Gelenke gegen Ruhe, Kopplung, Beugeseite und kalibrierten Arbeitsbereich prüfen. Auf verdrehte Oberarme und Oberschenkel, kollabierte Schultern, überstreckte Gelenke, Knicke und unplausible Übergänge achten. Einen möglichen Lastpfad von den tragenden Flächen zum Rumpf beschreiben. Ohne Kräfte, Reibung und Bewegungsdaten lässt sich aus einem Einzelbild keine physische Tragfähigkeit nachweisen.
- **Ansichten.** Den vollständigen Export erneut im Viewer-Modus laden. Von vorn, hinten und beiden Seiten relativ zum Rumpf kontrollieren, zusätzlich schräg von oben und unten sowie Nahaufnahmen aller verdeckten Kontaktstellen. Im Viewer ziehen und zoomen. Doppelklick stellt die Ausgangsansicht wieder her. Offene Ansichten als ungeprüft kennzeichnen.
- **Entscheidung.** Vergleiche die Prüfliste mit sämtlichen Anforderungs-IDs der gültigen Beschreibungsrevision und der im Vorabgleich gesperrten `targets.json`. Eine geänderte Beschreibung entwertet den bisherigen Abnahmebericht. In `checks.json` pro ID `pass`, `fail` oder `unknown` mit Nachweis festhalten. `unknown` bei P0 oder P1 blockiert die Übernahme. Erst nach Freigabe den einzelnen vollständigen Eintrag im Export `fullPoses` in [poses.js](poses.js) ergänzen oder ersetzen. Die tatsächlich ausgelieferte Datei kontrollieren und den gespeicherten Eintrag mit dem geprüften Kandidaten vergleichen.


### 5.1 Verbindliches Abnahme-Gate je Schuhvariante

Nach der IK und dem erneuten Laden des Exports die eingefrorenen Sollwerte mit den tatsächlichen Istwerten vergleichen. `checks.json.results` enthält pro Ziel-ID eine unabhängige Messung, Status, Evidenz und benötigte Ansichten. Stangen-, Körper-, Gelenk-, Equipment- und Exportprüfung jeweils ausdrücklich nachweisen. `documentHash` aus `preflight.mjs` bindet Bericht an den unveränderten Vorabplan, die Zielakte und den konkreten Kandidaten.

```sh
node data/preflight.mjs --accept <preflight.json> <targets.json> <candidate.json> <checks.json>
node data/preflight.mjs --release <release.json>
```

Das zweite Gate verlangt die drei unabhängig geprüften Schuhvarianten mit gemeinsamem GLB und identischer classic-/overknee-Pose. Vor dem Eintrag in `poses.js` alle Evidenzen kontrollieren; das Gate kontrolliert keine Bildpixel oder physische Tragfähigkeit. Vorläufige Prüfstände dürfen nicht als approved bezeichnet oder als regulärer Ersatz veröffentlicht werden. Frühere R2-Tests prüfen lediglich ihren historischen Umfang; sie können R3 nicht freigeben.
