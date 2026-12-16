# KI-Workflow für Pole-Posen

**Arbeitsauftrag an die KI.** Erzeuge eine einzelne, benannte Variante aus ihrer [Beschreibung](pose-descriptions.md). Die verbindlichen Merkmale müssen an der geladenen Figur nachvollziehbar sein. Lass bei einem ungelösten Pflichtmerkmal den letzten veröffentlichten Stand unverändert. Lege den besten Versuch, den konkreten Fehler und die nächste notwendige Entscheidung in [work/](work/README.md) ab.

```mermaid
flowchart TD
    A["Beschreibung und Referenzen klären"] --> B["Messbare Ziele und Kontaktflächen festlegen"]
    B --> C["Vorlagen anpassen und Ganzkörper-IK lösen"]
    C --> D{"Mesh, Gelenke und Ansichten bestanden?"}
    D -->|Geometrie korrigieren| C
    D -->|Widerspruch klären| B
    D -->|Ja| E["Geprüften Export in poses.js übernehmen"]
```

## 1. Messstand und Eingaben sichern

Lies [Rig und Messgrundlage](rig-notes.md) und [Zwischenstände](work/README.md). Führe diese beiden Prüfungen mit Node 24 im Projektstamm aus.

```sh
node data/measure.mjs
node --test data/workflow.test.mjs assets/models/outfits/outfit.test.mjs
```

Die Messreferenz beschreibt weiterhin das Originalmodell mit Top und Bottom. Der zusätzliche [Outfit-Test](../assets/models/outfits/outfit.test.mjs) prüft den Abstand des Bodysuits zur Haut und zur Pole in den exportierten Posen. Die Ansicht startet mit dem Bodysuit. Für die Sichtprüfung das gewünschte Outfit in der Seitenleiste wählen. Der Viewer behält diese Auswahl beim Posenwechsel unabhängig von `meta.outfit` bei.

Der erste Aufruf vergleicht die Referenz mit dem aktuellen Modell und den Quelldateien. Bei einer Abweichung zuerst die Änderungen untersuchen. Stangenmaße, Drehpunkt, Griffhilfe, Achsen und Meshzuordnungen sind teilweise manuell aus dem Projekt übernommen. Erst nach ihrem Abgleich mit Editor und Viewer mit `node data/measure.mjs --write` neu messen und abhängige Kalibrierungen prüfen.

**Verfügbar** sind der originale GLTFLoader, Editor-Korrekturen und Viewer-Wiedergabe in [rig.mjs](rig.mjs), die [Messwerte](rig-reference.json) sowie analytische Zweiglied-IK, Twist- und Stangenmessung in [geometry.mjs](geometry.mjs). Die Tests prüfen diese Bausteine. Die gemeinsame Optimierung des Körpers, vollständige Selbstkollisionstests und die visuelle Abnahme sind Arbeitsschritte für die ausführende KI. Kein Testlauf allein gibt eine Pose frei.

## 2. Die Beschreibung in prüfbare Bedingungen übersetzen

1. Wähle genau einen Eintrag. Bestehende Winkel in `poses.js` gelten ohne Prüfbericht als ungeprüft. Nutzermerkmale haben Vorrang bei der Wahl der Variante. Recherchiere bei Bedarf weitere Ansichten derselben Ausführung, möglichst derselben Bewegungsphase. Trenne Beobachtung, Schlussfolgerung und offene Frage. Keine Tiefenangabe allein aus einer frontalen Projektion ableiten.
2. Benenne jede Seite aus Sicht der Figur. Definiere innen und außen pro Gliedmaße und Abschnitt. Halte die Zuordnung während der Optimierung stabil. Spiegele bei Bedarf das ganze Zielsystem samt Griffen, Beugehinweisen, Kreuzungen und Normalen. Löse anschließend auf dem realen Rig der Gegenseite neu.
3. Erstelle `targets.json`. Jede Pflicht-ID braucht mindestens eine Prüfung. Ersetze unbestimmte Ortsangaben durch Landmarke, Bezugssystem, Richtung und Intervall. Pro Gelenkmitte den gewünschten räumlichen Bereich **und** die Beugeseite festlegen. Pro Kontakt Fläche und Gegenfläche benennen. Zulässige Änderungen der Kontaktposition entlang und um die Stange explizit beschränken.
4. Verwende für absolute Höhe Welt-Y. Für Körperbezüge am Becken den Mittelpunkt beider `thigh`-Ursprünge, am Brustkorb den Mittelpunkt beider `upper_arm`-Ursprünge verwenden. Für eine körperfeste Richtung die Linksachse vom rechten zum linken Gelenk bilden. Die Richtung vom Becken zum Brustkorb orthogonal zur Linksachse projizieren und normieren. Vorne ist Linksachse × Hochachse. Bei starker Krümmung oder Verdrehung die lokale Ausrichtung des betreffenden Segments aus der kalibrierten Ruhelage mitführen. Bei degenerierten Achsen keine Seite erraten.
5. Lege die Stangenkoordinaten als Höhe Y, Radius `hypot(X,Z)` und Azimut `atan2(Z,X)` fest. Winkeldifferenzen auf ±π wickeln. Für die Bedingung „zwischen“ auf mehreren Höhen die **vorab definierte** horizontale Trennrichtung verwenden. Die beteiligten Flächen müssen auf den vereinbarten Seiten liegen. Prüfe zusätzlich, ob die Verbindung der gegenüberliegenden Querschnitte den Stangenquerschnitt einschließt und die Stange nur an den vorgesehenen Flächen innerhalb der jeweiligen Tiefengrenze eindringt. Reihenfolge und Kontakt sind zwei getrennte Anforderungen.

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

Die 32 Segmente der gerenderten Stange weichen um bis zu `22 · (1 − cos(π/32)) ≈ 0,106 mm` vom idealen Kreis ab. Bei Grenzfällen das echte Stangenmesh zusätzlich prüfen. Die Kompressionswerte gelten ausschließlich für die Stange. Ungeklärte Schnittbefunde bleiben offen.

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

1. **Kalibrierung prüfen.** Nutze nur freigegebene Teilhaltungen und Griffrahmen mit passendem Rig-Stand. Fehlen sie, beginne mit dem Editor-Reset und isoliere die betroffene Kette. Ändere jede freie Achse einzeln um zunächst ±0,05 rad innerhalb der Grenzen. Protokolliere Bewegung, Vorzeichen und mitbewegte Knochen. Prüfe danach den benötigten Arbeitsbereich schrittweise in mehreren Ansichten. Speichere die bestätigten Achsen, Flächen und Teilhaltungen für spätere Läufe. Für Griffe zuerst die lokale Hand am 44-mm-Zylinder kalibrieren.
2. **Machbarkeit prüfen.** Platziere Becken und Rumpf nach den tragenden Flächen. Ermittle die Hand- und Fußgelenkziele aus den Kontaktflächen. Prüfe für jede Kette Anfang, Ende, Länge, Höhenunterschied zur Gelenkmitte und die Reichweite aus `chains`. Ein Kontaktpunkt auf der Haut ist kein Gelenkzentrum. Bei Konflikten zuerst erlaubte globale Position, Rumpfneigung, Beckendrehung oder Griffhöhe verändern.
3. **IK initialisieren.** Übergebe `twoBoneSeed(start, end, hint, a, b)` drei Weltpunkte als Three.js-Vector3 und die beiden Segmentlängen. `hint` bezeichnet einen Punkt auf der gewünschten Beugeseite. Die Funktion wählt auf dem Lösungskreis die dem Hinweis zugewandte Gelenkmitte. Bei fast gerader Kette den letzten stabilen Ebenenhinweis aus der Vorlage behalten. Ein mathematisch unerreichbares Ziel nie unbemerkt auf die Reichweite kürzen.
4. **Rotationen bestimmen.** Richte die lokale Längsachse aus der GLB-Ruhe mit der kürzesten passenden Quaternion-Drehung aus. Führe die Beugeachse mit und ergänze nur die erforderliche Längsdrehung. Prüfe `axialTwistRad(restQuat, currentQuat, localAxis)` im Elternraum. Bei gegenläufigen Achsen die Referenzebene zur Auflösung verwenden. Ein fast halber Umlauf um den Oberarm ist ein Sperrsignal. Ein hoher Arm kann dagegen überwiegend durch Anheben entstehen. Prüfe zusätzlich Achsel, Schulterkontur, Ellbogenrichtung, Unterarmdrehung und Handorientierung.
5. **Ganzkörper-IK verfeinern.** Optimiere globale Translation und Drehung, Rumpf, die unabhängigen Gelenkachsen aller vier Ketten und zugelassene Kontaktparameter in einem gemeinsamen Zustand. Keine freien Korrekturknochen. Nach jedem Versuch alle Kopplungen und Weltmatrizen neu berechnen. Geeignet ist gedämpfte nichtlineare Ausgleichsrechnung mit Grenzen und mehreren Startwerten für Beugeebenen und Rumpflage. Bei einem neuen Kontakt oder einer Korrektur immer alle anderen Ketten erneut bewerten. Speichere in `ik.json` den besten Gesamtstand samt verbleibenden Fehlern.
6. **Konflikte behandeln.** Ist P0 oder P1 verletzt, zuerst die Ursache lokalisieren. Bei falscher Gelenkseite den Beugehinweis und die Achsen prüfen, bei falschem Griff den lokalen Griffrahmen, bei fehlender Reichweite die übergeordnete Lage. Bei stagnierender Optimierung mit anderer zulässiger Initialisierung wiederholen. Keine stillen Lockerungen, keine Skalierung von Knochen. Eine fehlgeschlagene Suche belegt noch keine prinzipielle Unmöglichkeit.

## 5. Kandidaten abnehmen

- **Stange.** Führe die Tiefenprüfung am geladenen Export aus und verlange `depthCheckPassed`. Sie verwendet `triangleGaps` auf jedem sichtbaren Mesh im Höhenintervall der Stange. Auch Dreiecksinneres und Kanten zählen. Boden und Endkappen separat prüfen. Pro Teilfläche den tiefsten Punkt mit Mesh, Dreieck, Soll und Ist sowie sämtliche Grenzverletzungen dokumentieren. Eine vollständige Durchdringung bleibt auch bei geringer Tiefe gesperrt. Für Flächenkontakte zusätzlich die vereinbarte Fläche dicht abtasten, Normalen und Verteilung kontrollieren. Ein einzelnes Minimum kann keinen Halt nachweisen.
- **Griff.** Handfläche, Finger und je nach Griffart Daumen getrennt prüfen. Azimut der Kontaktpunkte und der Fingerfolge um die Achse verfolgen. Der Verlauf muss die in der Kalibrierung geforderten Umfangsseiten erreichen. Handrücken, Handgelenk und Unterarm dürfen keinen Pflichtkontakt ersetzen. Jeweils entlang der Achse und von der Seite ansehen.
- **Körper.** Nach der Grobsuche mit Hüllkörpern am verformten Mesh Dreiecksschnitte prüfen, einschließlich Übergangsflächen mit gemischten Knochengewichten. Nur echte topologische Nachbarschaft und dokumentierte konstruktive Überlappungen ausnehmen. Bei geschlossenen Teilen auch vollständiges Eindringen ohne Oberflächenschnitt berücksichtigen. Kopf, Haare, Oberarme, Ellenbogen, Unterarme, Hände, Rumpf, beide Beine, Füße und Kleidung einbeziehen. Zulässige Berührung separat von Durchdringung behandeln. Die Reset-Figur dient zur Erkennung von Modellnähten, ihre Lage zur Stange ist keine gültige Kontaktvorlage.
- **Gelenke.** Alle unabhängigen und mitbewegten Gelenke gegen Ruhe, Kopplung, Beugeseite und kalibrierten Arbeitsbereich prüfen. Auf verdrehte Oberarme und Oberschenkel, kollabierte Schultern, überstreckte Gelenke, Knicke und unplausible Übergänge achten. Einen möglichen Lastpfad von den tragenden Flächen zum Rumpf beschreiben. Ohne Kräfte, Reibung und Bewegungsdaten lässt sich aus einem Einzelbild keine physische Tragfähigkeit nachweisen.
- **Ansichten.** Den vollständigen Export erneut im Viewer-Modus laden. Von vorn, hinten und beiden Seiten relativ zum Rumpf kontrollieren, zusätzlich schräg von oben und unten sowie Nahaufnahmen aller verdeckten Kontaktstellen. Der normale Viewer erlaubt nur die Drehung um Y. Für die übrigen Ansichten eine separate Prüfkamera benutzen. Offene Ansichten als ungeprüft kennzeichnen.
- **Entscheidung.** In `checks.json` pro ID `pass`, `fail` oder `unknown` mit Nachweis festhalten. `unknown` bei P0 oder P1 blockiert die Übernahme. Erst nach Freigabe den einzelnen vollständigen Eintrag im Export `fullPoses` in [poses.js](poses.js) ergänzen oder ersetzen. Die tatsächlich ausgelieferte Datei kontrollieren und den gespeicherten Eintrag mit dem geprüften Kandidaten vergleichen.
