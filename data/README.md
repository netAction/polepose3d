# Posen ergänzen und prüfen

## Ziel festlegen

In [pose-descriptions.md](pose-descriptions.md) je Variante eine Überschrift mit eindeutiger ID anlegen. Jedes Pflichtmerkmal braucht eine eigene messbare Bedingung. Links und rechts beziehen sich auf die Figur. Innenseite, Außenseite und die horizontale Vorderachse der Pole für die Variante festlegen. Bei invertierten Posen bleibt Welt-Y oben.

Griffseite, Daumenrichtung, Beugeebenen, Blick, Fußstaffelung, Kontaktflächen und freie Bereiche anhand der Vorgaben und mehrerer Ansichten festlegen. Widersprüche vor der inversen Kinematik klären. P0 umfasst technische Grenzen, P1 die Identität der Pose. Beide müssen vollständig erfüllt sein. P2 und P3 dienen der Auswahl unter zulässigen Lösungen.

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

Die [Armtests](../tests/arm-audit.test.mjs) begrenzen zusätzlich die Zahl sich schneidender Dreieckspaare. Bei Bird of Paradise, Peter Pan, Cupid und Chopper sind lokale Überschneidungen dokumentiert. Bei Peter Pan und Bird of Paradise kann der Stoff die Pole am Rücken um bis zu 7,6 bzw. 3,5 mm schneiden. Die Tests erkennen Verschlechterungen. Sie belegen keine physische Tragfähigkeit.

In Vorder-, Rück-, Seiten- und Schrägansicht Schulterkontur, Ellenbogen, Handgelenke, Knie, freie Bereiche und Kleidung kontrollieren. Bei langen Kontakten die Verteilung entlang des gesamten Abschnitts prüfen. Bei einer Klemme müssen die beiden Flächen auf gegenüberliegenden Seiten in denselben Höhenquerschnitten anliegen. Für Schuhe zählen die sichtbaren Kontaktflächen. Zusätzlich auf gedehnte Träger, Hüftbänder und Schrittbreiten achten.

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
