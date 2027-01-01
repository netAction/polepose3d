# Posen ergänzen und prüfen

## Ziel festlegen

In [pose-descriptions.md](pose-descriptions.md) je Variante eine Überschrift mit eindeutiger ID anlegen. Jedes Pflichtmerkmal braucht eine eigene messbare Bedingung. Links und rechts beziehen sich auf die Figur. Innenseite, Außenseite und die horizontale Vorderachse der Pole für die Variante festlegen. Bei invertierten Posen bleibt Welt-Y oben.

Griffseite, Daumenrichtung, Beugeebenen, Blick, Fußstaffelung, Kontaktflächen und freie Bereiche anhand der Vorgaben und mehrerer Ansichten festlegen. Widersprüche vor der inversen Kinematik klären. P0 umfasst technische Grenzen, P1 die Identität der Pose. Beide müssen vollständig erfüllt sein. P2 und P3 dienen der Auswahl unter zulässigen Lösungen.

## Rückfragen vor der Umsetzung

1. Kontaktfolge, Körperseite, Vorder- oder Rückseite des Beins, Gelenkbewegung und Blickrichtung getrennt festhalten. Bei einem möglicherweise gespiegelten Foto Bildseite und anatomische Seite ausdrücklich unterscheiden.
2. Wenn eine Gelenkstellung unplausibel wirkt, eine Vorgabe mehrere mechanisch unterschiedliche Lösungen zulässt oder Referenzen einander widersprechen, die betroffenen Schritte anhalten. Die konkrete Unklarheit mit den betroffenen IDs als Rückfrage in der Posenbeschreibung markieren und dem Nutzer die Alternativen erklären. Auch bei einer erst während der Prüfung erkannten Unstimmigkeit zurück zu diesem Schritt.
3. Antwort abwarten. Die bestätigte Lösung in der Posenbeschreibung festhalten, die Rückfrage entfernen und alle drei Prüfpläne erneuern. Die Antwort als Nutzerquelle mit den betroffenen Merkmalen und Messzielen verknüpfen. Nur den gültigen Stand aufbewahren.
4. Vor Export und Abnahme kontrollieren, dass die Kontaktfläche tatsächlich auf der benannten anatomischen Seite liegt. Dazu jeden Abschnitt entlang der Pole prüfen. Ein geringer Abstand, eine plausible Silhouette oder ein kleiner Oberflächendrall allein reichen nicht. Bei Konflikten keine Grenzwerte lockern oder durch zusätzliche Hautverformung eine unpassende Gelenkstellung kaschieren.

## Form vor Kontakt

Eine Pose zuerst über Gelenke und Beckenlage lösen. Keine Hautpunkte zur Pole ziehen, keine Rinnen für die Stange formen und keine Kontaktlücken durch lokale Beulen überbrücken. Bei sichtbaren Knicken die gleiche Gelenkstellung ohne Formkorrekturen prüfen. Fehler in der Bindung am Rig beheben. Oberschenkelachse, Profil des Schienbeins und Gesäßfalte auch von hinten und schräg unten kontrollieren. Bei unvereinbaren Kontakt- und Formzielen nachfragen.

## Prüfplan

Für `bare`, `classic` und `overknee` je einen eigenen Plan in einem lokalen Arbeitsverzeichnis anlegen. Das [Dateiformat](preflight-format.md) beschreibt die Felder, Messmethoden und Abnahme. Beispiel für eine Ausführung aus dem Projektstamm in PowerShell, mit einer bereits beschriebenen Pose.

```powershell
New-Item -ItemType Directory -Force .scratch/cupid/bare
node tools/preflight.mjs --init cupid .scratch/cupid/bare/preflight.json bare
```

Plan ausfüllen und die Messziele in `targets.json` festlegen. Die Prüfung bindet den Plan über den Hash an die Beschreibung. Beim Ändern der Beschreibung den Plan neu prüfen.

```powershell
node tools/preflight.mjs .scratch/cupid/bare/preflight.json .scratch/cupid/bare/targets.json
```

## Rig und Export

- [Koordinaten, Griffe und Kontaktgrenzen](rig-notes.md) beachten. `node tools/measure.mjs` liefert die aktuellen Gelenke, Segmentlängen, Meshdaten und Mindestabstände als JSON. Die Messung verwendet die Grundframes mit Heartbreak ohne Schuhe.
- [RigifyBase.blend](../assets/models/blender/RigifyBase.blend) enthält Neutralstellung, Peter Pan und Bird of Paradise. Der Griff wird aus der linken Hand von Peter Pan abgeleitet. Gelenke über die Rigify-Steuerung lösen. [twoBoneSeed](../tools/geometry.mjs) benötigt einen Punkt auf der gewünschten Beugeseite. Reichweite, Rumpflage und Griff gemeinsam lösen. Bei fast gestrecktem Arm die Ellenbogenebene und den axialen Drall separat kontrollieren.
- Neue Pose in [build-gallery.py](../assets/models/blender/build-gallery.py) an `gallery` anhängen und in [poses.js](poses.js) zuordnen. `heelFrame` bezeichnet eine separate Schuhhaltung. Bei einer Umnummerierung auch die Formkorrekturen, die Normalen in `character.js` und die Stoffanpassung in `wine.js` prüfen. Benachbarte Frames mit derselben Formkorrektur gemeinsam keyen.
- [Export erzeugen](../README.md#modell-erzeugen-und-prüfen) und die geladenen Körperpunkte unveränderter Posen vergleichen. Bei Änderungen an Topologie oder Gewichten die Kontaktflächen in [tests/fixtures](../tests/fixtures/) neu zuordnen.

## Abnahme

```powershell
node tools/arm-audit.mjs
node --test
```

Die exportierte Haut mit allen aktiven Formkorrekturen prüfen. Bei 65 mm Abstand zur Schulter darf die Querschnittsmitte höchstens 32 mm von der Schulter-Ellenbogen-Achse abweichen, bei 90 mm höchstens 20 mm, bei 120, 145, 170 und 195 mm höchstens 14 mm. Ab mehr als 60° Beugung muss die Ellenbogenspitze mindestens 13 mm über den Gelenkpunkt in Richtung der äußeren Winkelhalbierenden hinausragen. Diese modellbezogenen Grenzen sperren die Freigabe unabhängig von den Kontaktbefunden. Zusätzlich aus der Aufsicht und im Profil kontrollieren, dass die Schulter in den geraden Oberarm übergeht und die Beugung am Gelenk bleibt.

Für jede Pose und jeden Schuhframe prüft `tests/pose-geometry.test.mjs` die Querachsen von Becken, Knie und Fuß relativ zur Neutralstellung. Für den Längsdrall wird die Kniebeugung vor dem Vergleich herausgerechnet. Bei gebeugtem Knie die Beugeebene gegen die quer zum Oberschenkel projizierte Beckenachse prüfen. Bei fast gestrecktem Bein die Querachse aus der Neutralstellung mit dem Oberschenkel mitführen. Zusätzlich die Verdrehung der verformten Haut in sechs Querschnitten je Oberschenkel messen. Die größte Winkelabweichung zwischen zwei Querschnitten darf 40° betragen (Martini 25°, Butterfly links 56°). Diese Winkel dienen als Prüfgrenzen des Rigs. Für lange Kontakte die Innen- oder Außenseite und Vorder- oder Rückseite an jedem Querschnitt relativ zum Bein prüfen. Bei gestrecktem Bein die Knierichtung aus dem Becken ableiten und die Fußrichtung separat prüfen. Auffällige Drehungen vor der Freigabe am Rig korrigieren. Für Back Hook Spin links, Butterfly links, Peter Pan rechts und Bird of Paradise rechts gelten eigene Obergrenzen für bestehende Abweichungen.

Die [Armtests](../tests/arm-audit.test.mjs) begrenzen zusätzlich die Zahl sich schneidender Dreieckspaare. Bei Bird of Paradise, Peter Pan, Cupid und Chopper sind lokale Überschneidungen dokumentiert. Bei Peter Pan und Bird of Paradise kann der Stoff die Pole am Rücken um bis zu 7,6 bzw. 3,5 mm schneiden. Die Tests erkennen Verschlechterungen. Sie belegen keine physische Tragfähigkeit.

In Vorder-, Rück-, Seiten- und Schrägansicht Schulterkontur, Ellenbogen, Handgelenke, Knie, freie Bereiche und Kleidung kontrollieren. Bei langen Kontakten die Verteilung entlang des gesamten Abschnitts prüfen. Bei einer Klemme müssen die beiden Flächen auf gegenüberliegenden Seiten in denselben Höhenquerschnitten anliegen. Für Schuhe zählen die sichtbaren Kontaktflächen. Zusätzlich auf gedehnte Träger, Hüftbänder und Schrittbreiten achten.

### Beugefalten und Körperkollisionen

Vor dem Anwenden der Pose einmal `const review = prepareBodyReview(rig)` aus [body-check.mjs](../tools/body-check.mjs) vorbereiten. Dabei wird die Neutralstellung geladen. Erst danach die Pose anwenden und `const {violations, folds, hipFolds} = review()` ausführen. Die Rohprüfung `prepareBodyCheck` meldet weiterhin alle neuen Schnittpaare.

- `violations` separat auswerten. Kontakte mit Pole, Kleidung und Schuhen haben eigene Prüfungen. Keine Toleranz aus der Kniekehle darauf übertragen.
- `folds.L` und `folds.R` sind Prüfhinweise. Nur bei 100–140° Beugung kommen lokale Schnitte auf der Innenseite der Beugung zwischen knienahen Flächen desselben Beins infrage. Jeder gemessene Schnittpunkt muss innerhalb der räumlichen Grenzen liegen und mindestens 30 mm Abstand zu beiden Knochenachsen halten. Das sind Orientierungswerte für dieses Mesh.
- `hipFolds.L` und `hipFolds.R` erfassen nur die vordere Beugefalte zwischen Becken und Oberschenkel derselben Seite. Die Schnittpunkte müssen mindestens 55 mm von Oberschenkel- und Rumpfachse entfernt bleiben. Treffer am Gesäß bleiben Fehler. Beide Seiten einzeln sichten und protokollieren.
- Bei kantigen Schatten zuerst die Hautpositionen mit der reinen Knochenbindung vergleichen. Danach die Summe aller aktiven Normalenkorrekturen gegen die Dreiecke der fertigen Pose prüfen, auch an Materialgrenzen.
- Vor der Freigabe beide Seiten im Profil und schräg mit der reinen Skelettbindung bei identischen Gelenkwinkeln vergleichen. Peter Pan dient als Vergleich für die Kniekehle. Volumen, Kniescheibe und Übergang zur Wade erhalten. Bei einer Delle, einem Knick oder einem sichtbaren Durchstoß die Pose zurückstellen. Auch null Schnittpaare garantieren keine natürliche Form.
- Im Prüfbericht Seite, Anzahl der Schnittpaare und Sichtbefund festhalten. Nur verdeckte lokale Beugefalten akzeptieren. Keine Hautglättung zum Erreichen einer Nullzahl. Bei unklarer Zuordnung nachfragen.

### Toleranzen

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

Prüfergebnisse je Schuhvariante mit dem Plan und dem geprüften Export abgleichen. Nur die gültigen Ziele und dauerhaft hilfreichen Prüfungen ins Repo übernehmen.

```sh
node tools/preflight.mjs --accept <preflight.json> <targets.json> <candidate.json> <checks.json>
node tools/preflight.mjs --release <release.json>
```

## Gemeinsames Rig

Vor der Anpassung von Griffen und Kleidung im Projektstamm ausführen. Jeder Blender-Aufruf beginnt mit der unveränderten Rigify-Vorlage.

```powershell
blender -b --factory-startup --disable-autoexec --python-exit-code 1 assets/models/blender/RigifyBase.blend -P assets/models/blender/audit_rig.py
blender -b --factory-startup --disable-autoexec --python-exit-code 1 assets/models/blender/RigifyBase.blend -P assets/models/blender/build-gallery.py -- --rig-audit
node tools/motion-audit.mjs --strict
```

1. [Steuerung](../assets/models/blender/rig_controls.py) und [Grenzwerte](../assets/models/blender/limits.json) sind gemeinsam. Bei frei wählbarer Ellenbogenebene `free_reach` mit der Richtung im Brustkorb verwenden. Mit `shoulder_rotation` das Schlüsselbein vor dem Oberarm stellen. Bei festen Griffen zuerst die Schulter ausrichten, dann die Reichweite und Beugeebene neu lösen. `distribute_turn` verteilt die Drehung zwischen Hüfte und Brustkorb. Bestehende Griffposen behalten ihre expliziten Steuerwinkel und durchlaufen dieselben Prüfungen.
2. [Stützknochen](../assets/models/blender/rig_supports.py) folgen der halben Relativdrehung an Knie, Ellenbogen, Schulter und Hüfte. Die Gewichte am Gelenk, Schultergürtel und Becken werden einmal in Ruhe verteilt. Für sämtliche Frames gilt dieselbe Bindung. Keine Korrektur pro Pose, keine Verschiebung von Hautpunkten zur Pole. Neue Bewegungsfälle gehören in `motion_cases`.
3. Der erste Lauf prüft isolierte Bewegungen ohne Kontakte, Formschlüssel oder Kleidung. Der zweite exportiert alle Galeriestellungen samt vorhandenen Steuerungen ohne Formschlüssel mit und ohne Stützknochen. Der Vergleich prüft auch die Transformationen der ursprünglichen Knochen. Die Galerieauswertung umfasst alle drei Schuhvarianten.
4. `.scratch/motions/report.md` fasst die Ergebnisse zusammen. `report.json` enthält die isolierten Fälle in Blender, mit Volumenerhalt und im Webexport. `gallery.json` enthält die Galeriebefunde. Nach Änderungen beide Blender-Läufe wiederholen. Ohne `--strict` gelten die grundlegenden Regressionstests. Mit `--strict` sperrt jeder Gelenk- oder Hautbefund im gemeinsamen Web-Rig die Freigabe. Die zusätzliche Kollisionsprüfung zählt neue Dreiecksschnitte gegenüber der Neutralstellung, gruppiert nach Knochenpaar. Sie umfasst auch tiefe Beugefalten und Kontakte zwischen verschiedenen Gliedmaßen. Ein unauffälliger Kantenverlauf allein genügt nicht. Bei freien Vorwärtsbewegungen richtet `free_reach` die Ellenbogenebene zur Sagittalebene aus. Die Tests prüfen, ob Hände oder Unterarme einander schneiden. Auffälligkeiten am Original und beim Export getrennt untersuchen. Rücken-, Seiten- und Draufsicht einschließlich der Silhouette prüfen.
5. Erst nach bestandener Prüfung den zweiten Blender-Aufruf mit `--shared-rig` anstelle von `--rig-audit` ausführen. Dieser Export prüft alle Varianten ohne Bestandsausnahme vor dem Ersetzen der Webdatei. Anschließend Kontakte, Kleidung und Schuhe prüfen. Der bisherige Export ohne Zusatzoption dient der Reproduktion der bestehenden Galerie.

## Bewegungsgrenzen und Hautbindung

Für freie seitliche Armbewegungen in Blender `free_arm` verwenden. Die Hebung folgt der Oberarmrichtung relativ zum Brustkorb. Bei festen Griffen das Schlüsselbein vor der Lösung für den Ellenbogen ausrichten, damit der Griff erhalten bleibt. Die Haut über dem Deltamuskel wird für seitliche freie Armhaltungen mit einem breiteren Gewichtsübergang berechnet. Die GLB speichert die Differenz zur gemeinsamen Bindung als Formschlüssel.

- Vor dem Stellen der Gliedmaßen lehnt `limb` fehlende Beugeebenen sowie Beugungen über 145° am Knie und 155° am Ellenbogen ab.
- [Gelenkprüfung](../tools/anatomy.mjs) misst relativ zur Neutralstellung und getrennt nach Körperseite. Die gespeicherten Drehungen der Steuerknochen rekonstruieren die Beugeebene unabhängig von der Rollverteilung der Hautknochen. Knierotation hängt von der Beugung ab, Schulterhebung von der Armhöhe. Winkel sind technische Grenzen des Rigs. Auffälligkeiten an stark gebeugten oder gespreizten Gelenken im Steuerrig nachprüfen.
- Hautprüfung auf gültige Knochengewichte, lokale Stauchung und Dehnung, Flächenverlust sowie neu entstandene scharfe Falten. Sie erfasst die Körperregionen der großen Gelenke. Kanten unter 6 mm und Dreiecke unter 4 mm² bleiben bei der Formmessung außen vor. Die separate Kollisionsprüfung bleibt erforderlich. Ein Befund in einer Beugefalte muss am Mesh beurteilt werden.
- Die Konturprüfung misst vom Gelenkzentrum zur Haut. Ab 30° Beugung prüft sie die Breite und den äußeren Bogen von Knie und Ellenbogen. Am Schultergelenk prüft sie zusätzlich fünf Richtungen im äußeren Bogen zwischen Schlüsselbein und Oberarm. Die Faltenprüfung schließt den Übergang von der Achsel zur Brust ein. Am Oberarm misst sie den schmalsten von vier Querschnitten auf Höhe des Deltamuskels. Die Grenzwerte in Millimetern gelten für dieses Modell. Bei Änderungen die Silhouette auch von oben, seitlich und von hinten vergleichen.
- `node tools/anatomy.mjs` prüft die Galerie barfuß, mit Heels und mit Overknees. `--json` liefert Messwert, Grenzen und bei Dreiecks- und Kantenbefunden Mesh und Vertexindizes. Exitcode 1 sperrt die Freigabe. Bei Konflikten Gelenkstellung und Bindung getrennt prüfen, bei unklarer Zielhaltung nachfragen.
- Der lokale Blender-Build vergleicht problematische Bestandsframes mit der vorhandenen GLB. Nur unveränderte Bestandsgeometrie darf mit Befunden weitergeführt werden. Neue und geänderte Frames mit Befunden blockieren das Ersetzen der GLB. Die Freigabe über `preflight.mjs --release` prüft alle drei Varianten der einzureichenden Pose ohne Bestandsausnahme.
