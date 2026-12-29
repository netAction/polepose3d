# Format für den Vorabgleich

Der [Workflow](README.md#prüfplan) verlangt einen vor der IK geschlossenen Prüfplan. Erzeuge für jede neue/revidierte Variante einen eigenen Entwurf mit `node tools/preflight.mjs --init <varianten-id> <laufverzeichnis>/preflight.json <bare|classic|overknee>` und fülle ihn aus.

## Dateien und Pflichtfelder

| Feld in preflight.json | Inhalt |
|---|---|
| `version`, `pose`, `descriptionSha256` | Formatversion 2 mit Pose und Hash aus aktuellem Beschreibungsabschnitt. Änderung entwertet den Plan. |
| `footwear` | `bare`, `classic`, `overknee`; eigenständiger Plan je Schuhvariante, auch bei gleicher Pose. |
| `equipmentPlan` | `footwear`, `geometryId` (eindeutige Version der konkreten Ausstattung inklusive sichtbarer Kontaktgeometrie), `footContactPolicy`, `notes`; bei Overknees zwingend `shaftGrip: "same-as-bare-leg"`, `classicPoseRelation: "same-pose"`. |
| `state` | `draft` oder nach erfolgreichem **inhaltlichem** Vorabgleich `specified`. |
| `poleFrontAxis` | Horizontale XYZ-Einheitsrichtung der Stangen-Trennebene, positiv vor der Pole, negativ hinter ihr. Für lokale Körperrichtungen separate Bezugsrahmen verwenden. |
| `sideMapping.innerArm`, `innerLeg` | Jeweils `L`, `R`, `symmetric` oder `not-applicable` mit begründender `notes`. Zusätzliche explizite L/R-Rollen unter `sideMapping.roles` (z. B. Rollen aus der Beschreibung). |
| `sources[]` | `id`, `kind` (`user`, `reference`, `calibration`, `design`), `locator` (URL mit Zeitcode oder konkrete Fundstelle), `observation`. Bei `reference` zusätzlich `view` und `variant` einschließlich Bewegungsphase; mindestens zwei informative Referenzbeobachtungen inklusive Tiefenansicht. |
| `checklist` | Alle vom Entwurf vorgegebenen Bereiche mit `state: "specified"`, `notes` (konkrete Festlegung, ggf. begründetes freies/nicht erforderliches Untermerkmal) und `targetIds` (eine oder mehrere tatsächlich prüfende Ziel-IDs). |
| `requirements[]` | Vom Entwurf übernommen: `id`, `priority`, `description`. Ausfüllen: `state: "specified"`, `observation`, `sourceIds`, `targetIds`. Keine Pflicht-ID löschen oder herabstufen. |
| `conflicts[]` | Offene Widersprüche mit betroffenen IDs; für den Start nur aufgelöste Konflikte mit `state: "resolved"` und `reason` zulässig. Keine Konflikte: leeres Array. |
| `contactPlan[]` | Kontaktplan pro einzelner Fläche, Format unten. |
| `pairChecks[]` | Gegenkontakt-/Klemmpaare und Relation; Format unten. Leeres Array nur wenn begründet keine Gegenkontakte vorliegen (in der Matrix unter `relations` und `contacts` festhalten). |

`view`/`views`-Schlüssel: `front`, `back`, `left-profile`, `right-profile`, `oblique`, `above`, `below`, `detail`. Alle Ansichten sind relativ zum Körper bzw. fixierten Referenzsystem zu verstehen, nicht zur Startkamera des Viewers.

## Zieldefinition in targets.json

`targets.json.footwear` muss mit dem Plan übereinstimmen. `poleContacts` enthält jetzt auch die benannten, tatsächlich sichtbaren Schuhflächen; stabile Mesh-IDs und gültige Dreiecksnummern. Jeder Eintrag in `targets` hat zusätzlich zum numerischen oder qualitativen Soll eine **eindeutige Prüf-ID**. Keine Werte erst aus dem gelungensten Kandidaten ableiten.

| Schlüssel | Bedeutung |
|---|---|
| `id` | Eindeutige ID dieser Einzelmessung, getrennt von der ID des beschreibenden Merkmals |
| `requirementIds` | Verweise auf die Merkmals-IDs des aktuellen Beschreibungsabschnitts; mehrere Prüf-IDs pro Merkmal sind möglich und bei zusammengesetzten Vorgaben nötig |
| `priority` | P0, P1, P2, P3; P0/P1 sind zwingend |
| `checkType`, `side` | Für zusätzliche Matrixmerkmale und annotierte Pflichtmerkmale: der in der Beschreibung festgelegte Prüftyp und anatomische Seite `L`, `R`, `both`, `midline`, `not-applicable`. Jede atomare Prüfung erhält eine eigene Ziel-ID; je Seite eigene Ziele. Für freie Hand ist z. B. `gripPolarity` ein Ziel mit `expected: "free"`, nicht einfach fehlend. |
| `proposal` | Für jedes typisierte Ziel vor der IK: `basis`, `evidence` (Posekarte/kalibrierte Vorlage, nachvollziehbare Grob-Machbarkeit). Für gerichtete Landmarkenmetriken auch `landmarks` mit XYZ-Vektoren in der festgelegten Welt-/Referenzprojektion (`direction-metrics.mjs` definiert die Schlüssel). Der Gate-Code berechnet den vorgeschlagenen Istwert aus diesen Punkten und blockiert ein falsches Vorzeichen oder außerhalb liegendes Intervall. Für Griffpolungs-/Anmarschziele mit `expected` auch `actual` aus geplantem Griffrahmen. Dies ist eine Prüfung des geplanten Gerüsts, nicht der fertigen Meshoberfläche. |
| `metric`, `frame` | Definierte Messgröße inklusive Landmarken und Einheit sowie Bezugssystem (Welt, Stange, lokale anatomische Achse, Teilfläche) |
| `interval` oder `expected` | Numerisches, geschlossenes Intervall **oder** expliziter erwarteter Wert (Zahl, Text oder Bool); eine zu erfüllende Reihenfolge, Seite/Gegenseite und freie Fläche dürfen nicht fehlen |
| `tolerance` | Einheit und vorab festgelegte Toleranz/qualitatives Entscheidungskriterium. Wenn das Intervall bereits die Toleranz enthält, ausdrücklich angeben; nicht zweimal addieren. |
| `method`, `views` | Reproduzierbare Messmethode und benötigte Kontrollansichten. Für ein Winkelziel genaue Segmente und Beugeebene angeben, für relative Höhen beide Landmarken. |
| `sourceIds` | Herkunft im Vorabgleich, passend zur konkreten Merkmalsableitung |

Bei obligatorischen Zielbedingungen niemals nur `metric: "Pose sieht richtig aus"` verwenden. Ein Ziel für mehrere Bedingungen darf diese nicht per Mittelwert zusammenfassen. Die späteren Ist-Prüfwerte bleiben in `checks.json`, nicht in `targets.json`. Bevor ein Solver startet, ist zu überprüfen, dass für jede Einzelbedingung auch eine entsprechende Messung/Entscheidung implementiert bzw. vorgesehen ist.

## Einzelkontakte und Kontaktpaare

| `contactPlan[]` | Bedeutung |
|---|---|
| `id`, `side` | Eigenständige Kontakt-ID, anatomische Seite `L`, `R`, `midline`, `both` (bei separaten Seiten je eine ID verwenden) |
| `surface`, `anatomicalRegion`, `surfaceType` | Benannte Fläche mit Landmarken, Abschnitt, zugewandter Oberfläche und anatomischer Region (z. B. `calf` oder `forearm`, nicht Kompressionsklasse); `body`, `equipment`, `other` |
| `counterface`, `role`, `direction` | Gegenfläche (`pole` für die Pole; sonst konkret benennen), Funktion und Kontakt-/Mantelseite inkl. Richtung |
| `extent` | `point` (klein), `patch` (flächig), `long` (längs), `grip` (Umschluss) |
| `carrier`, `visibleMesh`, `surfacePatch` | Wirklicher Kontaktträger: `skin`, `bare-foot`, `shoe-upper`, `shoe-platform`, `shoe-outsole`, `shoe-heel`, `boot-shaft`, `sticky-outfit`, `other-equipment`, `other`. Eindeutige tatsächlich sichtbare Mesh-ID und kalibrierte Flächen-ID. Bei Overknees bedeckte Wade/Schienbein/Knöchel als `boot-shaft`, nicht Haut. |
| `patchIds` | Bei **jedem** Polekontakt entsprechende IDs aus `targets.json.poleContacts` mit `mesh` = `visibleMesh`, `region`, `role`, `triangles` (nichtleere Liste konkreter Dreiecksnummern ab null). Starre Schuhteile `region: "rigid"`. Verdeckte Barfußsohle zählt nicht. |
| `requirementIds`, `targetIds` | Anforderungs- und Ziel-IDs, die diese Fläche prüfen |
| `span` (bei long) | `segmentStart`, `segmentEnd` (Landmarken); `regionRange: [a,b]` zwischen 0 und 1; `minLengthMm`, `minCoverageFraction`, `sampleStepMm` (≤5), `maxGapMm` (Lücke entlang der Strecke), `basis` (Begründung aus Referenz/Rig) |
| `broad`, `minWidthMm`, `minAreaMm2` | Bei großer oder flächiger Auflage: `extent: "patch"` oder `broad: true`, positive Mindestquerbreite und Mindestfläche; bei `long` und `broad: true` beides prüfen. |

| `pairChecks[]` | Bedeutung |
|---|---|
| `id`, `contactIds` | Paar-ID und zwei getrennte Einzelkontakt-IDs |
| `sideRelation` | Erwartete Lage/Trennrichtung der Gegenflächen relativ zu Pole/Segment (Stangensystem verwenden, Körperseiten explizit) |
| `mode` | `overlap` für längs überlappende Klemmflächen, `staggered` für absichtlich versetzte Kontakte |
| `minOverlapMm`, `sampleYStepMm` | Bei overlap: minimale gemeinsame Höhenstrecke auf der Pole und Querschnittsabstand ≤10 mm |
| `order` | Bei staggered: ausdrücklich verlangte geometrische Reihenfolge |
| `requirementIds`, `targetIds` | Anforderungs- und Ziel-IDs für die Paarbedingung |

## Maschinenlesbare Zusatzvorgaben in den Beschreibungen

Optional steht am Ende eines Merkmals ein HTML-Kommentar `<!-- preflight: {...} -->`. Damit kann der Beschreibung eine **zwingende** Strukturbedingung hinzugefügt werden, die nicht durch die eigene Vorabakte überschreibbar ist. Der Validator liest diese Angaben direkt aus der aktuellen Beschreibung. Unterstützte Schlüssel:

- `checkTypes`: Liste obligatorischer unabhängiger Prüftypen. `checkSide` optional anatomische Seite, Seitenrolle oder `opposite:innerLeg` (Gegenseite der Rolle). `constraints` optional für einzelne Prüftypen: `expected` (exakt), `minExclusive`, `maxExclusive`, `max` (numerisches Intervall muss vollständig im erlaubten Bereich liegen). So kann die KI z. B. nicht ein abwärts gerichtetes Oberschenkelintervall festlegen oder Daumen nach unten statt oben vorsehen.
- `contact`: erwartetes `extent` (`long`, `patch`, `point`, `grip`, `patch-or-long`, `any`), `minCount`, `side` (`L`, `R`, `any` oder benannte Seitenrolle), optional `region` und `broad: true`; `footwearContact: true` verlangt bei `region: "foot"` den tatsächlichen Fuß-/Schuhträger als `load` oder `clamp` (bare-foot bzw. Schuhfläche, kein isolierter Schaft- oder Wadenkontakt).
- `pair`: `minCount`, `mode` und optional `members` mit den zugehörigen Merkmals-IDs der beiden Kontaktflächen.
- `roleRelation`: `kind` (`same` oder `different`) und `roles` (mindestens zwei anatomische Rollen aus `sideMapping` oder `sideMapping.roles`). Die Seiten müssen konkret als L/R angegeben sein.

Das ist eine formale Mindestabsicherung, kein Ersatz für die inhaltliche Überprüfung von Referenzen, anatomischer Machbarkeit, tatsächlichen Mesh-Kontakten und allen Posemerkmalen. Der Validator kontrolliert weder Bildpixel noch physische Kräfte. Bei fehlender eindeutiger Referenz oder ungelöster P0/P1-Frage bleibt der Lauf gesperrt. Die numerische und visuelle Abnahme nach dem Export ist weiterhin zwingend.



## Offene Rückfragen

Direkt im Abschnitt der Variante eine Zeile wie `Rückfrage [KNIE, FUSS] Welche Bewegung ist gemeint?` eintragen. Der Entwurf übernimmt sie in `conflicts`. Solange die Zeile in der Beschreibung steht, bleibt die Prüfung gesperrt, auch wenn der lokale Plan sie auslässt oder als gelöst einstuft. Nach der Antwort die bestätigte Stellung an den betreffenden IDs dokumentieren und den Plan mit der Nutzerantwort als Quelle erneuern.

## Abnahme und Freigabe

Je Ausführung `candidate.json`: `footwear`, `equipmentGeometryId`, `modelSha256` (GLB SHA-256, kleingeschrieben), `pose` (vollständiger Frame-Eintrag inklusive Gelenkanpassungen). `checks.json`: `footwear`, `equipmentGeometryId`, `modelSha256`, `preflightSha256`, `targetsSha256`, `candidateSha256` (je `documentHash` aus preflight.mjs über das geparste JSON; den exakten Plan nicht umsortieren/ändern).

Für `bodyCheckPassed` die [Körperprüfung mit separater Sichtkontrolle der Beugefalten](README.md#beugefalten-und-körperkollisionen) dokumentieren. Ungeprüfte Falten gelten als offen.

Pflichtfelder: `depthCheckPassed`, `violations: []`, `contacts` (pro geplantem Polepatch genau ein sichtbarer Mesh-/Region-/Rollenbefund mit `status: "ok"` und Kontaktspalt), `bodyCheckPassed`, `jointCheckPassed`, `equipmentCheckPassed`, `exportCheckPassed`; jede Prüfung mit Messbericht belegen. `views[]` enthält `{view,status,evidence}` mit Fundstelle der tatsächlich betrachteten Exportansicht. Je Ziel-ID in `results[]` ein Eintrag `{id,status,actual,evidence,views}` (tatsächlicher numerischer Wert bzw. erwarteter Text/Bool für qualitative Prüfungen). Bei P0/P1 müssen Status, Istwert und alle geforderten Ansichten passen. Bei gerichteten Landmarkenmetriken zusätzlich `landmarks` aus dem geladenen Export im selben Bezugssystem wie vor IK; der Code rechnet den Istwert unabhängig nach. `unknown`/`fail`, fehlendes Ziel oder nachträglich veränderte Zielakte sperren.

`release.json` enthält `pose` (Beschreibungs-ID) und `runs` mit drei Pfadobjekten `{plan,targets,candidate,checks}`, relativ zur Release-Datei. `node tools/preflight.mjs --release <release.json>` prüft alle drei Schuhvarianten, denselben GLB und identische classic-/overknee-Pose. Optional `modelPath` relativ zur Release-Datei; ohne Angabe wird der aktuelle Galerie-GLB verwendet. Der tatsächliche Dateihash muss dem geprüften Export entsprechen. Bei nicht lösbarer Variante kein automatisches approved; Entscheidung über Deaktivierung gesondert einholen. Die CLI kontrolliert Struktur und Istwertvergleich, nicht, ob eine referenzierte Ansicht wirklich das behauptete Bild zeigt.
