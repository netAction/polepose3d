# Beschreibung der Posen

**Aktueller Stand der Galerie.** Die Galerie verwendet Rigify A mit Heartbreak, Nova Sticky, Gigi oder Imogen. Dutt, Heels und Overknees sind optional. Die sieben neueren Frames 15–21 sind R1-Prüfstände; die Revision 2 ihrer Vorgaben gilt für neue Lösungen. Die Messreferenz beschreibt die barfüßige Figur. Ältere Hinweise auf Stiefel und Editor-Kopplungen gelten nicht für diesen Export. Maßgeblich für die neue Geometrie sind [Rig und Messgrundlage](rig-notes.md) und die [Messwerte](rig-reference.json). Die Beschreibungen sind Zielvorgaben und keine Abnahmeberichte.

Hier stehen die fachlichen Vorgaben für alle Varianten. Pro Variante einen eigenen Abschnitt mit stabiler ID anlegen. Die Felder unter „Vorlage“ kopieren. Keine Knochenrotationen eintragen. Jedes unterscheidbare Pflichtmerkmal (z. B. seitenspezifische Streckung, Höhe, Fußstaffelung oder Kontaktstrecke) erhält eine eigene ID, auch wenn mehrere Merkmale zu demselben Körperteil gehören. Bei langen oder breiten Pflichtkontakten kann die maschinenlesbare Ergänzung am Ende der ID-Zeile einen Mindestumfang des Kontaktplans vorgeben: `<!-- preflight: {"contact":{"extent":"long","minCount":1,"side":"L"}} -->`. Diese Anmerkung gehört zur Spezifikation. Das Ergebnis muss sich an dieser Beschreibung prüfen lassen, auch wenn ein anderes Rig verwendet wird.

**Schreibweise.** Links und rechts gehören der Figur. Für Höhen, Richtungen und Winkel immer Bezugspunkt und Bezugsrahmen nennen. Zwischen „muss“, „bevorzugt“, „frei variierbar“ und „unbekannt“ unterscheiden. Ein ausdrücklich freies Körperteil hat keinen Stangenkontakt. „Unbekannt“ ist keine Erlaubnis, eine tragende Fläche zu erfinden. Bei mehreren möglichen Ausführungen die gewählte Variante abgrenzen. Angaben, die entfallen, als solche kennzeichnen.

## Vorlage

- **Identität** — ID, Anzeigename, Variante, Revision, Stand der Beschreibung, gewünschte Seite und Zulässigkeit einer Spiegelung.
- **Moment** — statisches Bild oder Bewegungsphase, Bewegungsrichtung, Ausrichtung zur Schwerkraft, Schuhe, Bodenkontakt, relevante Dynamik.
- **Belege** — Nutzerangaben, Quelle und Ansicht je Referenz, Zeitcode, mögliche Bildspiegelung, sichtbare und verdeckte Merkmale. Was ist gesichert, was angenommen, was widersprüchlich?
- **Gesamtform** — Lage und Ausrichtung von Becken, Brustkorb und Kopf relativ zur Stange und zueinander, Neigung, Drehung, Blick und charakteristische Silhouette. Welche Höhen oder Abstände dürfen variieren?
- **Seiten und Verlauf** — innen und außen für Arme und Beine separat zuordnen. Reihenfolge entlang der Stange, Seite der Stange pro Abschnitt, Wechselpunkte, Kreuzungen, vorn/hinten und Überdeckung in der Tiefe festlegen.
- **Arme L und R einzeln** — Schulterlage, Oberarmrichtung, Ellenbogenhöhe mit anatomischem Bezug, Beugeseite und Beugegrad, Verlauf des Unterarms, Handgelenk, Griffart oder freie Hand, Handfläche, Finger und Daumenrichtung.
- **Beine L und R einzeln** — Hüftstellung und Rotation, Oberschenkelrichtung, Kniehöhe und Beugeseite, Beugegrad, Verlauf des Unterschenkels, Knöchel, Fußrichtung und Zehen.
- **Kontakte einzeln** — je eine ID, Seite, genaue Körperfläche und Gegenfläche, Rolle (tragen, klemmen, führen, berühren), Position oder Abschnitt, relative Höhe, Umfangsseite, Normalenrichtung, Ausdehnung und zulässiges Gleiten oder Drehen. Gib für jede Teilfläche an, ob sie sichtbar nachgeben darf oder starr bleibt. Ordne [Region und Kontaktrolle](rig-notes.md#nachgiebigkeit-an-der-stange) separat zu. Zusammengehörige Gegenkontakte verknüpfen. Auch Körper- und Bodenkontakte erfassen.
- **Freiräume** — welche Flächen müssen getrennt bleiben, welche dürfen sich berühren? Welche Teile müssen in welcher Ansicht frei erkennbar sein?
- **Abnahme** — pro unverzichtbarem Merkmal eine eindeutige ID, beobachtbare Bedingung, Bezugsrahmen, erlaubte Abweichung oder qualitative Entscheidung und nötige Kontrollansicht. Danach geordnete Wünsche, veränderliche Größen und offene Fragen.

## Einträge

<!-- Ab hier je Variante eine Überschrift der Ebene 3 mit ID und Anzeigename. -->

### back-hook-spin · Back Hook Spin

Revision 1 · links innen · barfuß · einzelner Moment der Rückwärtsdrehung ohne Bodenkontakt.

**Variante und Belege.** [PolePedia, Back Hook Spin](https://polepedia.com/moves/back-hook-spin/) beschreibt den hohen Außengriff, die innere Kniekehle und die zusammengeführten Fußspitzen bei offenen Knien. [PolePedia, Kneepit Grip](https://polepedia.com/moves/kneepit-grip/) erläutert den Kontakt in der Beuge. Für diese Darstellung sind die linke Innenseite, die Griffhöhen, die Neigung und der Blick gestalterisch festgelegt. Die Drehrichtung beschreibt die Bewegungsphase und lässt sich im Einzelbild nicht nachweisen.

**Gesamtform.** Das Becken schwingt von der Stange weg. Der Rumpf lehnt sich zurück und zur Stange. Der Blick geht aus Sicht des Models rechts an der Pole vorbei. Die rechte Schulter bleibt leicht erhöht, die linke folgt der flacheren Schulterlinie. Beide Knie öffnen sich nach außen, während die Unterschenkel zurück zu den gestreckten Füßen führen. Bei einer Spiegelung alle Kontaktrollen und Beugeebenen gemeinsam tauschen und neu lösen.

| ID | Verpflichtendes Merkmal | Prüfung |
|---|---|---|
| G1 | Rechte Außenhand über dem Kopf, linke Innenhand auf Scheitelhöhe. Beide Daumen zeigen stangenaufwärts. | Seiten- und Vorderansicht, Höhe der Griffe und Ausrichtung der Handrahmen |
| G2 | Beide Hände umfassen die Pole. Handfläche, Finger und Daumen tragen jeweils bei. | `palm`, `fingers`, `thumb` je Seite mit Rolle `load`. Griffachse höchstens 1 mm und 3° abweichend, axial und seitlich kontrollieren |
| E1 | Linker Oberarm innen nahe der Achsel an der Pole. Linker Ellenbogen zwischen Schulter und Griff, nach vorn gedrückt. Die linke Schulter bleibt hinten. Rechter Ellenbogen gestreckt, mit Abstand zum Kopf. | Kontakt am oberen Abschnitt des Oberarms und Griffmitte auf Scheitelhöhe aus zwei Blickrichtungen prüfen. |
| K1 | Die linke Kniekehle hakt ein. Die Stange liegt zwischen der rückwärtigen Fläche oberhalb der Kniebeuge und der oberen Wade. | Zwei Gegenkontakte `kneeBack` und `calf` mit Rolle `clamp`. Verlauf im Querschnitt und von der Seite prüfen |
| K2 | Beide Knie sichtbar gebeugt und getrennt. Das rechte Bein schwingt frei. Die Fußspitzen treffen sich annähernd. | Freies Bein mindestens 5 mm von der Pole entfernt. Spitzen höchstens 5 mm auseinander, ohne Durchdringung |
| F1 | Kopf, Rumpf, Becken, Unterarme und Füße haben keinen weiteren Halt. | Keine zusätzlichen Eindringstellen, kein Bodenkontakt. Kontrollansichten von beiden Seiten, vorne, hinten, oben und unten |
| A1 | Natürliche Gelenkrichtung und Rücklage, durchgängige Schulterkontur, keine Überschneidung getrennter Körperteile. | Kettenwinkel, axiale Drehung und Oberflächen prüfen. Lokale Falten des Rigs mit einer isolierten Beugung vergleichen |

Griffhöhe, Abstand des Beckens und Öffnung der Beine dürfen innerhalb dieser Bedingungen variieren. Keine Pflicht zur Berührung durch den Unterarm. Die Tragfähigkeit ist keine Aussage dieser Darstellung.

### hello-boys · Hello Boys (Wrist Sit)

Revision 2 · 12.12.2026 · linke Stützseite · mit Heels · offene Endposition ohne Bodenberührung. Keine Spiegelung innerhalb dieses Eintrags.

**Variante und Belege.** Aus dem Wrist Sit wird das offene V gezeigt. [PolePedia](https://polepedia.com/moves/hello-boys/) beschreibt die untere Hand unter dem gleichseitigen Bein, Daumen nach oben, das Aufliegen des Oberschenkels am Handgelenk und das Öffnen beider Beine. [Simply Pole](https://www.simplypole.cz/en/clanky/Miniseries-Leaning-J-part-4-316/) zeigt die Position schräg von vorne und beschreibt oberen Griff, Kontakt der Oberschenkelrückseite und Anheben des oberen Beins. Die Bilder liefern keine metrische Tiefe. Bildspiegelung unbekannt, Seitenwahl, genaue Höhen und Winkel sind Festlegungen für dieses Modell. Keine Bewegungsphase oder Zeitmarke erforderlich.

**Lage.** Die Pole verläuft vor dem Becken an der Innenseite des linken Oberschenkels. Brustkorb zur linken Stützseite geneigt, rechte Schulter höher. Kopf in Verlängerung des Rumpfs, Blick nach vorn. Der linke Ellenbogen bleibt seitlich hinter dem Oberschenkel, der Unterarm führt von dort unter das Bein. Den rechten Ellenbogen auf der Gegenseite unterhalb des oberen Griffs halten. Beide Hände umschließen die Pole mit getrenntem Kontakt von Handfläche, Fingern und Daumen. Nur dort und an der weichen Innenseite des linken Oberschenkels ist die regionale Kompression der Rolle `load` erlaubt. Die Stelle am Handgelenk ist ein Körperkontakt ohne Kompressionsfreigabe. Die obere Hand stabilisiert den Oberkörper, die untere Hand und das Handgelenk stützen die linke Seite. Die Darstellung belegt keine Tragfähigkeit.

| ID | Pflichtmerkmal und Abnahme |
|---|---|
| A1 · P0 | Kettenlängen, Kopplungen und Bewegungsbereiche einhalten. Achsdrehungen aus der Ruhe kontrollieren. Keine gegenseitige Durchdringung getrennter Körperteile. Lokale Modellfalten gegen isolierte Beugung prüfen. |
| A2 · P0 | Nur die benannten Pole-Flächen dürfen nachgeben. Schambein, Kopf und Kleidung bleiben frei. Editor und geladener Export stimmen auf 1 mm überein. |
| H1 · P1 | Beide Griffe axial und seitlich prüfen. Links unter dem Bein, rechts im Bereich des Kopfes oder knapp darüber. Daumenseiten nach oben. Pro Teilfläche mindestens drei verteilte Kontaktpunkte gemäß Workflow. |
| H2 · P1 | Linker proximaler Oberschenkel an der Pole. Die Unterseite liegt direkt am linken Handgelenk (0 bis 2 mm). Aus der unteren Schrägansicht und am Mesh prüfen. |
| E1 · P1 | Linker Ellenbogen tiefer als die linke Hüfte, rechts zwischen Schulter und oberer Hand. Beide gebeugt, außerhalb von Kopf und Rumpf. |
| B1 · P1 | Offenes V mit beiden Knien in maximaler Modellstreckung (Toleranz 3°). Linkes Bein annähernd waagerecht, rechtes deutlich aufwärts. Füße in Verlängerung der Beine. Rechtes Bein mindestens 5 mm von der Pole entfernt. |
| S1 · P1 | Beide Heels sichtbar, Zehen in der Schuhstellung des Editors. Schuhe frei von Boden und Pole, keine Kollision mit dem anderen Bein. |
| R1 · P1 | Schultern und Kopf zur Stützseite versetzt, Becken hinter der Pole, beide Füße frei. Von vorne, hinten, beiden Seiten und schräg von oben und unten prüfen. |

Bevorzugt eine gut lesbare V-Form mit sichtbarem Gesicht. Griffhöhe, Neigung und Beinöffnung sind innerhalb der Zielbereiche variierbar. Kein weiterer Halt, keine überkreuzten Beine und kein Kontakt der Finger mit dem Bein.

### bird-of-paradise · Bird of Paradise

Revision 1 · über Kopf mit Heels · rechter Oberschenkel innen, linker Ellenbogen an der Stange · statischer Endpunkt ohne Bodenkontakt.

**Belege und Festlegung.** Der gewünschte Split läuft über den Körper. [The Pole PT](https://www.thepolept.com/pole-anatomy/bird-of-paradise-biomechanics/) zeigt den nach unten gefalteten Hüftwinkel, das geöffnete obere Bein, die seitlich gebeugte, gedrehte Wirbelsäule und die Haltung des unteren Arms. [IPSF, F60](https://auspolesports.org/wp-content/uploads/2025/02/IPSF-Pole-Sports-Code-of-Points-2025-2027.pdf) dient zur Einordnung der invertierten Variante. Das [frontale Vorschaubild](https://www.youtube.com/watch?v=ra2An41yj2c) zeigt die aufrechte Verwandte und dient nur zum Vergleich der Armschlaufe. Seitenwahl aus Sicht der Figur, genaue Tiefe, Griffart und Abstand zur Bühne sind Festlegungen für dieses Modell. Keine Spiegelung. Die vereinfachten Hände bewegen jeweils vier Finger zusammen. Ein eigener drucktragender Nackenkontakt ist wegen des großen Kopfes und der Frisur nicht gefordert.

- **RIG, FREI (P0)** — Editor-Kopplungen einschließlich Schuhstellung erhalten. Heels sichtbar. Beide Schuhe, Hände, Haare, Gesicht und linkes Bein mindestens 5 mm von der Pole entfernt. Über der Bühne schweben. Alle Kontakte ohne Durchstoß prüfen, insbesondere Arme gegen Kopf und Bein, Finger gegeneinander und Schuhabsätze gegen den Körper.
- **LAGE (P1)** — Das Becken liegt links im Bild und deutlich über dem Schultergürtel, der Kopf seitlich unterhalb des Brustkorbs. Der Brustkorb öffnet sich zur Ansicht. Die Pole verläuft hinter dem Rücken und vor dem rechten Oberschenkel. Von oben nach unten folgen Oberschenkel und Flanke, oberer Rücken, linker Oberarm und Ellenbeuge.
- **SPLIT (P1)** — Das freie linke Bein zieht von der Hüfte nach links oben. Die rechte Hüfte ist stark gebeugt und leicht geöffnet. Das rechte Knie liegt auf Höhe des oberen Rumpfs, der Unterschenkel zieht hinter dem rechten Oberarm am Kopf vorbei nach rechts unten. Beide Knie am Streckanschlag des Modells, Fersen der Fußrichtung folgend. Räumliche Öffnung der beiden Hüft-Knöchel-Linien mindestens 170°, möglichst 180°.
- **BOGEN (P1)** — Linke Schulter unten. Der linke Oberarm zieht über Kopf abwärts, der Ellenbogen liegt unterhalb des Kopfs. Die Stange liegt innen im Knick. Der Unterarm wechselt hinter die Pole. Rechts zeigt der Ellenbogen nach außen, unterhalb der rechten Schulter und oberhalb der rechten Hand. Der rechte Oberarm liegt vor dem angehobenen Bein, der Unterarm führt dahinter zurück.
- **BEIN, SEITE, RUECKEN, ARM, BEUGE (P1)** — Rechter Oberschenkel und seitlicher Rumpf stützen auf gegenüberliegenden Mantelseiten. Die Figur trägt das Originaltop und die Shorts. Die Flanke wird am Top geprüft. Die weitere Stützlinie verläuft über die Rückseite des Schultergürtels zur Innenseite des linken Oberarms und zum ellenbogennahen Unterarm. Die Normalen zeigen zur Achse. Keine Weichteilkompression erforderlich. Je Fläche drei getrennte Punkte im Band von 0 bis 2 mm. Höhe und Umfang nur in den Fenstern von targets.json verändern.
- **SCHLAUFE (P1)** — Rechter Unterarm und rechtes Schienbein liegen aneinander. Die Hände schließen die Schlaufe hinter dem Kopf durch Kontakt der gekrümmten Fingergruppen. Daumen außen. Beide Körperkontakte mit höchstens 2 mm Spalt und ohne Durchdringung von hinten und schräg prüfen.
- **LINIE (P2)** — Möglichst durchgehende Diagonale, Gesicht zwischen den Armen sichtbar, beide Absätze gut lesbar. Keine Aussage über Reibung, Belastbarkeit oder Wettkampfwertung.

### forearm-stand · Forearm Stand

Revision 1 · statisch · Heels · Rücken zur Pole · Hohlkreuz · symmetrische Variante.

**Vorgabe und Wahl.** Gewünscht sind Unterarmstand, Heels und eine sichtbare Rückbeuge. Das [Spin City Beginners Pole Manual, S. 67](https://www.spincityinstructortraining.com/wp-content/uploads/2021/10/Beginners-Pole-Manual.pdf#page=67) unterscheidet den Unterarmstand vom Kopfstand und nennt verschiedene Beinlinien. Eigener Entwurf mit flachen Händen, langen Beinen und beidseitiger Wadenführung. Die dortige Griffvariante mit verschränkten Fingern wird hier nicht verwendet. Kein Abbild einer bestimmten Aufnahme. Blick, Bogenstärke und Perspektive sind gestalterische Entscheidungen.

- **RIG / FREI** — Unveränderte Segmentlängen, gekoppelte Gelenke, beide Heels an. Kopf und Haare schweben zwischen den Armen über dem Deck. Keine fremden Gliedmaßen ineinander, kein Kontakt zum Montagering. Außer den Waden halten alle Körperteile Abstand zur Pole. Von unten und in beiden Profilen prüfen.
- **STUETZE-L / STUETZE-R** — Je Seite trägt der Unterarm mit der Ellenbogenseite und dem handgelenknahen Abschnitt auf dem ebenen Deck. Ellenbogen etwa schulterbreit, nahe unter der jeweiligen Schulter, Oberarme weitgehend senkrecht. Beide Unterarme laufen fast parallel in Richtung Stangenebene. Von vorn und seitlich prüfen.
- **HAND-L / HAND-R** — Beide Handflächen nach unten mit aufliegenden Ballen, lange Finger in Fortsetzung des Unterarms, Daumen zur Mitte. Links und rechts neben der Stange, kein Griff und keine Kreuzung. Deckansicht und Nahaufnahme.
- **BOGEN** — Schultermitte über den Ellenbogen, Brust tiefer als Becken, Hüfte deutlich weiter von der Pole entfernt als die Schultern. Der Rücken bildet mit den zur Pole zurücklaufenden Beinen einen offenen Bogen. Die Streckung verteilt sich über den Rumpf. Kopf angehoben, Blick zum Deck zwischen die Unterarme. Im Profil prüfen.
- **LINIE / WADE-L / WADE-R** — Beide Beine ziehen lang aus der Hüfte nach oben und zur Stange, Knie nahezu gestreckt, Kniescheiben auf der Vorderseite. Die inneren Waden führen an gegenüberliegenden Mantelseiten auf vergleichbarer Höhe mit leichtem Druck. Die Pole läuft dazwischen, die Füße setzen die Linie auf der anderen Seite der Stangenebene fort. Heels frei und annähernd gleich hoch. Von vorn, hinten und im Querschnitt prüfen.
- **RUHE** — Möglichst gleichmäßige Arm- und Beinlinien ohne sichtbares Verdrehen. Geringe Unterschiede beider Seiten für das asymmetrische Rig zulässig. Keine Aussage über die Dynamik oder die tatsächlich nötigen Kräfte.

### pole-sit · Pole Sit

Revision 1 · statisch · Heels · linkes Bein oben · linke Hand an der Pole · rechte Hand frei.

**Variante und Belege.** Gewünscht ist der Pole Sit. [PolePedia, Pole Sit](https://polepedia.com/moves/pole-sit/) und [Thigh Grip](https://polepedia.com/moves/thigh-grip/) beschreiben die Klemmung mit den oberen Oberschenkeln und die Beckenneigung zum unteren Bein. Die Knöchel können bei langen Beinen gekreuzt werden. Für diese Figur bleiben sie leicht versetzt und ungekreuzt, damit die beiden Heels und Absätze frei bleiben. Seitenwahl, Heels, Griffhöhe und freier Arm sind Gestaltungsentscheidungen. Die Quellen dienen der Formzuordnung und liefern keine metrischen Abstände. Einzelbild ohne Bewegungsrichtung oder Spiegelung.

- **RIG / FREI** — Beide Schuhe an, alle Segmente in Originallänge. Kein Kontakt zur Bühne, keine Durchdringung von Armen, Beinen oder Schuhen untereinander. Pole vor dem Becken ohne Druck auf Schambein, Gesäß, Kleidung, Brust oder Kopf. Von vorn, hinten und in beiden Profilen prüfen.
- **SITZ** — Das Becken neigt sich nach rechts zum tieferen Bein. Linke Hüfte höher, Rumpf nach rechts versetzt und leicht zurückgelehnt. Kopf in Verlängerung des Rückens mit Blick zur offenen Seite. Die Schulterlinie bleibt über dem Becken. Der Sitz soll von der Seite klar erkennbar sein.
- **L-thigh / R-thigh** — Tragendes Paar auf nackter Haut, jeweils an der Innenseite des oberen Oberschenkels. Die Pole läuft zwischen den Beinen hindurch. Die linke Druckfläche liegt links und höher, die rechte rechts und tiefer. Beide zeigen zur Pole, nur die weicheren Innenseiten dürfen örtlich nachgeben. Die Position längs der Pole bleibt im Messfenster. Beide Flächen auch von schräg unten prüfen.
- **LINIE** — Beide Beine nach vorn, Knie und Schuhe der linken Seite höher. Beide Knie bis nahe an die Streckgrenze des Modells, Kniebeugen nach unten. Unterschenkel laufen leicht zusammen. Füße lang in den Heels, Absätze und Schuhspitzen frei. Kein offenes V und kein Handgelenk unter dem Bein.
- **GRIFF / L-palm / L-fingers / L-thumb** — Linker Oberarm seitlich nach vorn und oben. Ellenbogen vor der Schulter und tiefer als der Griff, Unterarm zurück zur Pole. Linke Hand auf Kopfhöhe, Daumenseite oben. Handfläche, lange Finger und Daumen umschließen unterschiedliche Mantelseiten. Der Griff stabilisiert den Rumpf, die Klemmung liegt an den Beinen. Griff von der Seite und entlang der Achse prüfen.
- **ARM-R** — Rechte Schulter tiefer als links, Arm frei seitwärts leicht abwärts, Ellenbogen sanft gebeugt, Hand in Verlängerung des Unterarms mit lockeren Fingern. In Vorder- und Draufsicht prüfen.
- **AUSDRUCK** — Bevorzugt eine durchgehende Linie des freien Arms und eine Ansicht mit sichtbarem Gesicht. Kleine Abweichungen zwischen den Beinrichtungen sind für die Schuhfreiheit zulässig. Keine Simulation der Haftreibung oder der Kräfte.

### peter-pan – Peter Pan

Revision 5 · einarmiger Griff oben · Pole im Rücken · Heels

**Bildgrundlage.** [Chloé Uchida, Titelbild zu How to Peter Pan](https://i.ytimg.com/vi/S-KePmByB94/maxresdefault.jpg) und [Tutorial](https://www.youtube.com/watch?v=S-KePmByB94). Das Bild zeigt eine diagonale Körperlinie, einen hohen Griff und den gefalteten Beinverlauf. [Vincent Regnault](https://www.vincentregnault.fr/figures/peter-pan) beschreibt die Kontaktfolge über Rücken, Taille und Oberschenkel. Die Nutzervorgabe präzisiert den Halt an Taille, Rücken und rechter Wade sowie die Richtung des linken Arms. Die Stange liegt zwischen Oberschenkel und Wade. Diese Tiefenstaffelung ist eine Modellentscheidung. Links und rechts beziehen sich auf das Modell. Die Bildseite wurde aus der gespiegelten Vorlage übernommen. Winkel und Schuhhaltung sind Modellentscheidungen.

- **GRIFF** – Linke Hand hoch über dem Kopf. Daumen, Finger und Handfläche umfassen die Pole. Die Verbindung von linker Schulter zu linkem Handgelenk weicht räumlich höchstens 8° von der Senkrechten ab. Den Ellenbogen frei von Kopf und Haaren halten. Die rechte Hand ist offen und weit vom Körper entfernt.
- **RÜCKEN** – In der Bildansicht von +Z liegen Brustkorb und Beckenmitte vor der Stange. Die Pole berührt den Rücken unterhalb der linken Schulter. Den Abstand direkt am Körper messen, höchstens 0,5 mm ohne Eindringen. Das Rückenband am Zweiteiler separat prüfen.
- **TAILLE** – Die hintere rechte Taille bildet einen eigenen Haltepunkt mit 2 bis 5 mm Druck. Von hinten und im Profil prüfen. Zwischen den tiefsten Stellen an Taille und Rücken müssen mindestens 12 cm Höhenunterschied liegen.
- **AUSRICHTUNG** – Hüft- und Schulterachse weisen annähernd in dieselbe Richtung. Beide auf die Ebene senkrecht zur Linie von Beckenmitte zur Schultermitte projizieren. Winkel höchstens 12° und räumlicher Achsenwinkel höchstens 15°. Diese Grenzen gelten für die gewählte Variante.
- **WADE** – Die Innenseite des rechten Unterschenkels liegt hinter der Stange an. Leichte Kompression am Wadenmuskel oder am Lack des Stiefels. Am Kontaktpunkt kreuzt der Unterschenkel die Stange in der Bildansicht. Die Tiefe an den Dreiecken prüfen. Kniekehle, Schaftabschluss und Absatz bleiben frei.
- **BEIN** – Der rechte Oberschenkel liegt vor der Pole an, die Wade dahinter. Knie im Bild links, Unterschenkel hinter der Stange fast waagerecht zurück nach rechts. Beide Schuhspitzen und Absätze frei. Kein zweiter Klemmpunkt am langen Bein.
- **LINIE** – Vom Kopf über den seitlich geneigten Rumpf bis zum langen linken Bein schräg nach rechts unten. Freier rechter Arm nach links unten, Blick zum freien Arm. Die Figur bleibt in der Luft.

### jasmine · Jasmine

Revision 1 · statisch · Heels · rechtes Knie oben · linke Hand unten · rechter Arm frei.

**Variante und Belege.** [PolePedia](https://polepedia.com/moves/jasmine/) beschreibt die offene Variante mit gelöster oberer Hand. [Online Pole Studio](https://www.onlinepolestudio.com/moves/pole/intermediate/jasmine/) zeigt die Seitenlage mit langem Gegenbein. Die Seiten, die genaue Kopfhaltung und die Armkurve sind für diese Figur gewählt. Winkel und Höhen sind Modellziele.

- **RIG / FREI** – Seitlich schwebend, beide Schuhe frei von Stange und Bühne. Kopf, Haare, Brustkorb, Becken und rechter Arm frei. Bei Overknees übernimmt der griffige Lack des Schafts den Kontakt am rechten Bein. Der Absatz bleibt frei.
- **HAKEN** – Die rechte Hüfte liegt oben. Das rechte Knie steigt über die Hüfte, der Unterschenkel faltet zurück zum Becken. Die Pole sitzt im Winkel zwischen hinterem Oberschenkel (R-knee) und oberer Wade (R-calf). Beide Flächen am selben Bein im horizontalen Schnitt und von oben prüfen.
- **LINIE** – Linkes Bein lang aus der unteren Hüfte. Die Vorderseite des linken Oberschenkels (L-thigh) berührt die Gegenseite der Pole unter dem Haken. Der linke Schuh reicht über das Knie hinaus. Knie und Hand bleiben getrennt.
- **GRIFF** – Linke Hand unterhalb des Beckens, Daumenseite unten. Handfläche, Finger und Daumen umfassen die Pole. Linker Ellenbogen fast gestreckt und zwischen Hand und Schulter. Stützlinie von vorn und entlang der Griffachse prüfen.
- **BOGEN** – Brust offen, Rumpf annähernd waagerecht. Rechter Arm frei schräg über den Kopf hinaus, Kopf vom Oberarm abgewandt. Der Haken und die linke Hand stabilisieren die Seitenlage, der lange Oberschenkel bildet die Gegenfläche.

### cupid – Cupid

Revision 2 · freihändig mit rechtem Kniehaken und linkem Fuß als Gegenlager

**Bildgrundlage.** [Gianna Locher, Cupid](https://www.superflyhoney.com/blogs/pole-tutorials/pole-trick-tutorial-cupid) zeigt den Kniehaken und den Fußdruck. [POSA 2026 B006, Seite 120](https://www.posaitalia.org/wp-content/uploads/2026/04/POSA-Pole-Sport_2026-2.pdf#page=120) beschreibt das gestreckte untere Bein und die freien Hände. Die Seite, die asymmetrische Armführung und die Ausführung mit Plateau sind für die Figur gewählt.

- **HAKEN** – Die rechte Hüfte liegt höher. Das rechte Knie reicht in der Frontansicht über die Stange hinaus. Oberschenkelrückseite am Knie vor der Achse (+Z), obere Wade dahinter (−Z). Die Pole liegt im Beugewinkel. Der Unterschenkel fällt schräg nach hinten ab. Aus beiden Profilen und von oben prüfen.
- **FUSS** - Das linke Bein ist bis auf eine kleine Restbeugung gestreckt. Deutlich unter dem Haken besitzt der linke Fuß einen tragenden Gegenkontakt. Barfuß liegt der Vorfuß/die Sohle gemäß Referenz an. Bei Heels/Overknees die tatsächliche lackierte Schuhseite, Plateaukante oder Sohle als Gegenfläche nach Referenz vorab wählen und Fuß-/Knielage separat lösen. Beide Schuhtypen gleiche Soll-Gelenkstellung; Schaftgrip wie nacktes Bein. Nicht die Barfuß-Sohle hinter dem Schuh messen. Absatz und rechter Fuß bleiben frei. <!-- preflight: {"contact":{"extent":"any","minCount":1,"side":"L","region":"foot","footwearContact":true},"checkTypes":["footOrientation","footContact","equipmentClearance"],"checkSide":"L"} -->
- **LINIE / FREI** – Oberkörper aufwärts von der Pole weg, Hüfte in der Diagonale. Rechter Arm frei nach oben, linker Arm nach außen abwärts geöffnet. Hände frei von Pole und Beinen. Kopf, Rumpf, Kleidung und Bühne ohne weitere Kontakte.
- **Prüfstand** – [Ziele](work/cupid/r1/rigify-a/targets.json) und [Messungen](work/cupid/r1/rigify-a/checks.json).

### ayesha – Ayesha

Revision 1 · invertierter Straddle im Basic Grip

**Bildgrundlage.** [Essence Pole & Dance Studio](https://www.essencestudiopole.com/blog/nailthattrick) und [The Pole Physio](https://www.thepolephysio.com/post/anatomy-of-an-ayesha) zeigen die invertierte Grätsche mit tiefem Stützarm und hohem Zugarm. Orientierung, Maß der Hüftbeugung und Griffhöhen sind für diese Figur gewählt.

- **STÜTZE** – Linker Griff unten, Daumenseite unten. Die Stützlinie läuft vom Handgelenk durch den fast gestreckten linken Ellenbogen zur linken Schulter. Ohr, Dutt und Kopf bleiben frei.
- **ZUG** – Rechter Griff deutlich höher, Daumenseite oben. Der rechte Ellenbogen bleibt leicht gebeugt und seitlich frei. Griffseiten, Handballen, Fingerfolge und Daumen beider Hände einzeln am Mantel und in Achsrichtung prüfen.
- **STRADDLE / FREI** – Kopf unterhalb beider Schultern, Becken oben und von der Stange abgesetzt. Beide Beine aus der Hüfte nach außen und etwas zur Pole hin geöffnet. Knie fast gerade, Fußspitzen etwa auf gleicher Höhe. Nur die Hände halten. Beide Beine, Rumpf, Kopf, Kleidung und Schuhe bleiben frei von der Pole und der Bühne.
- **Prüfstand** – [Ziele](work/ayesha/r1/rigify-a/targets.json) und [Messungen](work/ayesha/r1/rigify-a/checks.json).


### chair-spin - Chair Spin

Revision 3 · seitlich an der Pole in Sitzposition · Heels

**Verbindliche Nutzervorgabe (nach Besichtigung von R1).** Der äußere Ellenbogen liegt vor dem Bauch; der innere Arm geht schräg nach oben. Die Rollen werden relativ zur Pole in der gewählten Variante zugeordnet, nicht anhand der alten Frame-Seiten.

- **ARM-INNEN** - Der innere Arm verläuft von der Schulter schräg aufwärts zur Pole. Schulter, Ellenbogen und Handgelenk als getrennte räumliche Ziele festlegen; die Hand greift die Pole. Linker Ellenbogen etwa 10° gebeugt. Beugerichtung an beiden angrenzenden Armsegmenten relativ zur Neutralpose prüfen.
- **ARM-AUSSEN** - Der äußere Ellenbogen liegt vor dem Bauch (positive Projektion auf die lokale Vorderachse des Bauchs, vor dessen Oberfläche), ungefähr im Bauch-/Taillenbereich. Nicht hinter dem Rücken, nicht über der Schulter. Unterarm zur Pole; Hand am Mantel. In Bauchquerschnitt und Profil prüfen.
- **GRIFF-RECHTS-VON-VORN** - Rechte Hand greift von vorne an der Pole (Anmarsch-/Handballenseite im vorab definierten Stangensystem), Daumen oben in Welt-Y; Handfläche, Fingerumschluss und Richtung der Handachse individuell prüfen. Nicht den umgekehrten oder von hinten kommenden Referenzgriff übernehmen. <!-- preflight: {"checkTypes":["gripApproach","gripPolarity"],"checkSide":"R","constraints":{"gripApproach":{"expected":"front"},"gripPolarity":{"expected":"thumb-up"}}} -->
- **SCHULTER-LINKS** - Die linke Schulter bleibt anatomisch korrekt angehoben, ohne erzwungenen Längsdrall oder Kollaps. Beugeachsen, Schulterblatt-/Schlüsselbeinbewegung, Oberarm-Twist relativ zur kalibrierten Ruhelage, Ellbogenbeugeebene und sichtbare Achselform einzeln prüfen; keine 180°-Verdrehung als Ersatz für den Griff. <!-- preflight: {"checkTypes":["shoulderTwist","shoulderAlignment","shoulderSurface"],"checkSide":"L"} -->
- **SITZ** - Beide Knie angehoben, Oberschenkel annähernd waagerecht, Unterschenkel abwärts; Beine nahe beieinander. Kein Beinkontakt zur Pole in dieser Variante.
- **GRIFFE** - Beide Hände haben eigenständigen Griffumschluss. Innere/äußere Rollen und Griffhöhen dürfen nicht vertauscht werden.
- **FREI** - Kopf, Rumpf, Arme abseits der Hände, Beine, Schuhe und Bühne frei von unzulässigen Durchdringungen; kein Oberarm durch Kopf oder Brust.

**Referenz zur Formenprüfung:** [PoleFreaks](https://www.polefreaks.com/move-from-a-chair-spin/). Vor R3 prüfen, welche Bildvariante exakt zu den beiden Armrollen passt. Seitenwahl und genaue Winkel sind noch festzulegen. [R1-Stand (historisch)](work/chair-spin/r1/rigify-a/checks.json).

### front-hook-spin - Front Hook Spin

Revision 3 · Kniehaken und geschlossene Beinlinie · Heels

**Verbindliche Nutzervorgabe.** Beide Knie gleich hoch, Füße fast aneinander, beide Unterschenkel waagerecht; der innere Arm ist gestreckt und geht senkrecht nach oben an die Pole.

- **SCHULTER-LINKS** - Drehung des linken Oberarms und Achselkontur bei senkrechtem Griff prüfen. Eine gestreckte Linie allein belegt keinen korrekten Schulterwinkel. <!-- preflight: {"checkTypes":["shoulderTwist","shoulderAlignment","shoulderSurface"],"checkSide":"L"} -->
- **ARM-INNEN-STRECKUNG** - Innerer Ellenbogen an der kalibrierten Streckgrenze.
- **ARM-INNEN-RICHTUNG** - Hand über der Schulter, direkte Schulter–Ellenbogen–Hand-Linie senkrecht nach oben zur Pole. Zuggriff mit Umschluss.
- **ARM-AUSSEN** - Der äußere (rechte) Arm verläuft vor der Brust zur Körpermitte und greift die Pole. Ober- und Unterarm einzeln in Brustprofil und Frontansicht prüfen: Ellenbogen/Unterarm sichtbar vor der Brustoberfläche, keine Führung durch Brust oder hinter dem Rücken. Griffhöhe und Beugung aus der passenden Variante bestimmen. <!-- preflight: {"checkTypes":["armTorsoRelation","elbowPosition"],"checkSide":"R"} -->
- **RUMPF-HINTEN** - Der Rumpf liegt gegenüber dem zur Brustmitte geführten äußeren Arm etwas weiter hinten, sodass der Arm vor der Brust Platz hat. Vorab die lokale Brustvorderachse, Rumpftiefe relativ zur Pole und Mindestabstand für die Armführung bestimmen; nicht den Arm durch ein Verschieben des Ellenbogens in die Brust passend machen. <!-- preflight: {"checkTypes":["torsoPoleDepth","armClearance"]} -->
- **KNIE-RECHTS-AUSSEN** - Das rechte (äußere) Knie ist nach außen abgespreizt, nicht zur Körpermitte eingedreht. Seitliche Projektion von rechter Hüfte zum rechten Knie auf die anatomische Rechtsachse und Beugeebene getrennt prüfen; Winkel-/Abstandsintervall aus der Referenz. Innerer Kniehaken und gleiche Kniehöhe bleiben erhalten. <!-- preflight: {"checkTypes":["kneeOutward","kneeBendPlane"],"checkSide":"R","constraints":{"kneeOutward":{"minExclusive":0}}} -->
- **FUESSE-ZUEINANDER** - Die Füße bzw. die vorderen Schuhspitzen zeigen zueinander, nicht parallel in dieselbe Richtung. Für jede Seite die gerichtete Fersen-/Sprunggelenk-zu-Zehen-Achse auf den anderen Fuß projizieren; Richtung und Winkel sowie wirklichen Schuhoberflächenspalt gemeinsam prüfen. <!-- preflight: {"checkTypes":["footConvergenceLeft","footConvergenceRight"],"constraints":{"footConvergenceLeft":{"minExclusive":0},"footConvergenceRight":{"minExclusive":0}}} -->
- **KNIE-HOEHE** - Beide Kniegelenkzentren auf gleicher Welt-Y-Höhe (Starttoleranz ±15 mm für die Differenz).
- **HAKEN** - Die Pole liegt in der Beuge des inneren Beins. Kniekehle und Kontaktseite der Wade getrennt prüfen, keine Penetration des Knies oder Schienbeins.
- **UNTERSCHENKEL-L** - Gerichteter linker Knie–Sprunggelenk-Vektor nahezu horizontal (höchstens 5° gegenüber der Horizontalebene).
- **UNTERSCHENKEL-R** - Gerichteter rechter Knie–Sprunggelenk-Vektor ebenfalls nahezu horizontal (höchstens 5°). Beide Knie und Fußpositionen gemeinsam lösen.
- **FUESSE** - Fuß-/Schuhoberflächen fast aneinander; Zielspalt vor dem Lösen festlegen (Startvorschlag 0–20 mm); Abstand zwischen den Sprunggelenkzentren allein genügt nicht. Keine Durchdringung der Schuhe, Absätze und Plateaus.
- **FREI** - Kopf, Rumpf und freie Beinteile nicht durch Pole oder andere Körperteile. Griff und Haken haben unabhängig prüfbare Flächen.

**Referenz zur Formenprüfung:** [Online Pole Studio](https://www.onlinepolestudio.com/moves/pole/beginner/front-hook-spin/). Die gewählte Variante muss beide waagerechten Unterschenkel zeigen; widersprechende Bilder nicht als Zielvorlage verwenden. [R1-Stand (historisch)](work/front-hook-spin/r1/rigify-a/checks.json).

### fireman-spin - Fireman Spin

Revision 3 · gegenläufige Fußlage und längliche Arm-/Beinkontakte · Heels

**Verbindliche Nutzervorgabe.** Ein Arm ist am Ellenbogen gestreckt, der andere Unterarm hat einen langen Haltepunkt an der Pole. Die linke Hand folgt der Drehung des Unterarms. Beide Unterschenkel liegen über eine lange Strecke an der Pole an. Die Knie bleiben frei. Oberhalb der Knie berühren beide unteren Oberschenkel wieder die Pole. Ein Fuß vor und einer hinter der Pole; der Fuß auf der Seite des gestreckten Arms liegt hinter der Pole.

- **SCHULTER-LINKS** - Die linke Schulter folgt einer durchgehenden Linie ohne zweiten Knick. Schlüsselbein, Achselkontur und Oberarmdrall aus mehreren Richtungen prüfen. <!-- preflight: {"checkTypes":["shoulderTwist","shoulderAlignment","shoulderSurface"],"checkSide":"L"} -->
- **ARM-LANG** - Gestreckter Ellenbogen, Handgreifkontakt an der Pole; Position und Zugrichtung im Referenzabgleich festlegen. Diese Armseite mit der hinteren Fußseite koppeln.
- **ARM-ANDERS** - Der andere Unterarm hat eine längliche, zusammenhängende Kontaktfläche am Pole-Mantel; Handkontakt zusätzlich festlegen und eigenständig prüfen. Unterarmlängsachse, Hautseite, Längsanteil am Kontakt, Kontaktverlauf und Schutz von Ellenbogen/Handgelenk vorab spezifizieren. Ein Griff allein oder ein singulärer Mindestabstand am Unterarm reicht nicht. <!-- preflight: {"contact":{"extent":"long","minCount":1,"side":"any","region":"forearm"}} -->
- **UNTERSCHENKEL-L** - Linker Unterschenkel berührt die Pole über einen langen Abschnitt. <!-- preflight: {"contact":{"extent":"long","minCount":1,"side":"L"}} -->
- **UNTERSCHENKEL-R** - Rechter Unterschenkel berührt die Pole über einen langen Abschnitt. <!-- preflight: {"contact":{"extent":"long","minCount":1,"side":"R"}} -->
- **BEINE-KLEMME** - Ein Unterschenkel auf der Vorder-, einer auf der Rückseite der vorab festgelegten Stangen-Trennebene. In mehreren Höhenquerschnitten einschließende Klemmung, überlappende Kontaktstrecke, erlaubte Nachgiebigkeit und freie Knie prüfen. Die Pole darf weder durch einen Knochen noch durch ein Bein hindurchlaufen. <!-- preflight: {"pair":{"minCount":1,"mode":"overlap","members":["UNTERSCHENKEL-L","UNTERSCHENKEL-R"]}} -->
- **FUSS-PAAR** - Ein Fuß vor, ein Fuß hinter der Stange. <!-- preflight: {"roleRelation":{"kind":"different","roles":["frontFoot","rearFoot"]}} -->
- **FUSS-KONTAKT-L** - Großflächiger tragender Kontakt des linken Fußes mit Mindestbreite und Mindestfläche zur Pole: barfuß an der referenzgemäßen Fußoberfläche; bei Heels und Overknees an der tatsächlichen äußeren Schuhoberfläche (Sohle, Plateauseite oder griffige Oberseite nach Referenz). Fußstellung, Zehenrichtung, Mantelseite, Kontaktspalt und Kontaktfunktion für jede Schuhvariante vorab festlegen. Der Fußkontakt darf nicht durch bloßen Wadenkontakt ersetzt werden; Platte/Absatz nicht durch die Pole führen. <!-- preflight: {"contact":{"extent":"patch-or-long","broad":true,"minCount":1,"side":"L","region":"foot","footwearContact":true},"checkTypes":["footOrientation","footContact","equipmentClearance"],"checkSide":"L"} -->
- **FUSS-KONTAKT-R** - Großflächiger tragender Kontakt des rechten Fußes mit Mindestbreite und Mindestfläche zur Pole: barfuß an der referenzgemäßen Fußoberfläche; bei Heels und Overknees an der tatsächlichen äußeren Schuhoberfläche (Sohle, Plateauseite oder griffige Oberseite nach Referenz). Fußstellung, Zehenrichtung, Mantelseite, Kontaktspalt und Kontaktfunktion für jede Schuhvariante vorab festlegen. Der Fußkontakt darf nicht durch bloßen Wadenkontakt ersetzt werden; Platte/Absatz nicht durch die Pole führen. <!-- preflight: {"contact":{"extent":"patch-or-long","broad":true,"minCount":1,"side":"R","region":"foot","footwearContact":true},"checkTypes":["footOrientation","footContact","equipmentClearance"],"checkSide":"R"} -->
- **ARM-FUSS-KOPPLUNG** - Die anatomische Seite des hinteren Fußes ist dieselbe wie die des gestreckten Arms. Diese Zuordnung in beiden Projektionen und numerisch prüfen. Die anderen Seiten sind gekoppelt; bei Spiegelung das gesamte Paar spiegeln. <!-- preflight: {"roleRelation":{"kind":"same","roles":["straightArm","rearFoot"]}} -->
- **SCHUHE** - Drei separat geprüfte Ausführungen: bare Fußkontakte / Heels-Schuhkontakte / Overknees-Schuhkontakte. Heels und Overknees haben dieselbe Soll-Gelenkstellung und Fuß-/Schuhkontakte; der Stiefelschaft ersetzt die nackte Haut mit derselben angenommenen Griffigkeit. Geometrie des sichtbaren Schafts separat prüfen. Keine Verkürzung der langen Unterschenkelkontakte, kein Verlust der Fußkontakte, keine Durchdringung von Absatz, Plateau oder Gegenbein.
- **FREI** - Kopf frei von den Oberarmen; Körper und Bühne frei von unzulässigen Durchdringungen. Die beiden Beinkontakte und der Unterarmkontakt bleiben gleichzeitig bestehen.

**Referenz zur Formenprüfung:** [Super Fly Honey](https://www.superflyhoney.com/blogs/pole-tutorials/pole-trick-tutorial-fireman). Die R1-Variante mit beiden Knöcheln als einzigen Beinkontakten und zwei gebeugten Armen ist nicht zulässig. [R1-Stand (historisch)](work/fireman-spin/r1/rigify-a/checks.json).

### crucifix - Crucifix

Revision 3 · aufrecht, zur Pole gewandt · Heels

**Verbindliche Nutzervorgabe.** Gesicht zur Pole. Ein Fuß vor und ein Fuß hinter der Pole. Beide unteren Unterschenkel und beide Oberschenkel bilden lange Kontaktflächen.

- **GESICHT** - Gesicht zur Pole (lokale Gesichts-Vorderachse in Richtung der Stange); Kopf und Rumpf nicht von der Kameraorientierung ableiten. Die Körperausrichtung in der Referenz prüfen. Keine Kopfpenetration.
- **FUSS-PAAR** - Ein Fuß vor, ein Fuß hinter der Pole; anatomische Seiten und Trennebene vor der Lösung fixieren. Fußpositionen allein beweisen die Klemmung nicht. <!-- preflight: {"roleRelation":{"kind":"different","roles":["frontFoot","rearFoot"]}} -->
- **FUSS-KONTAKT-L** - Großflächiger tragender Kontakt des linken Fußes mit Mindestbreite und Mindestfläche zur Pole: barfuß an der referenzgemäßen Fußoberfläche; bei Heels und Overknees an der tatsächlichen äußeren Schuhoberfläche (Sohle, Plateauseite oder griffige Oberseite nach Referenz). Fußstellung, Zehenrichtung, Mantelseite, Kontaktspalt und Kontaktfunktion für jede Schuhvariante vorab festlegen. Der Fußkontakt darf nicht durch bloßen Wadenkontakt ersetzt werden; Platte/Absatz nicht durch die Pole führen. <!-- preflight: {"contact":{"extent":"patch-or-long","broad":true,"minCount":1,"side":"L","region":"foot","footwearContact":true},"checkTypes":["footOrientation","footContact","equipmentClearance"],"checkSide":"L"} -->
- **FUSS-KONTAKT-R** - Großflächiger tragender Kontakt des rechten Fußes mit Mindestbreite und Mindestfläche zur Pole: barfuß an der referenzgemäßen Fußoberfläche; bei Heels und Overknees an der tatsächlichen äußeren Schuhoberfläche (Sohle, Plateauseite oder griffige Oberseite nach Referenz). Fußstellung, Zehenrichtung, Mantelseite, Kontaktspalt und Kontaktfunktion für jede Schuhvariante vorab festlegen. Der Fußkontakt darf nicht durch bloßen Wadenkontakt ersetzt werden; Platte/Absatz nicht durch die Pole führen. <!-- preflight: {"contact":{"extent":"patch-or-long","broad":true,"minCount":1,"side":"R","region":"foot","footwearContact":true},"checkTypes":["footOrientation","footContact","equipmentClearance"],"checkSide":"R"} -->
- **OBERSCHENKEL-L** - Linker Oberschenkel mit länglichem, zusammenhängendem Polekontakt. Mediale bzw. referenzgemäß zugewandte Weichteilfläche, Länge, Richtung und Klemmung im Querschnitt bestimmen. Schambein und Knochenflächen frei von Druck. <!-- preflight: {"contact":{"extent":"long","minCount":1,"side":"L"}} -->
- **OBERSCHENKEL-R** - Rechter Oberschenkel mit eigenem länglichen Polekontakt und denselben Prüfarten. <!-- preflight: {"contact":{"extent":"long","minCount":1,"side":"R"}} -->
- **UNTERSCHENKEL-L** - Unterer Abschnitt des linken Unterschenkels mit langer Kontaktstrecke. Beginn/Ende in anatomischen Segmentkoordinaten und Gegenflächen vorab definieren. <!-- preflight: {"contact":{"extent":"long","minCount":1,"side":"L"}} -->
- **UNTERSCHENKEL-R** - Unterer Abschnitt des rechten Unterschenkels mit langer Kontaktstrecke, separat prüfen. <!-- preflight: {"contact":{"extent":"long","minCount":1,"side":"R"}} -->
- **BEINE-KLEMME** - Gegenkontakte der unteren Unterschenkel und der Oberschenkel sowie überlappende Achsenstrecken nach Referenz bestimmen. Keine Klemmung ausschließlich an den oberen Waden.
- **ARME** - Freihändig, beide Arme auf Schulterhöhe seitwärts und annähernd gestreckt, offene Hände; keine zusätzlichen Griffe. Neigungswinkel des Rumpfs und Kniebeugung nach der passenden Referenz wählen, damit alle vier Beinflächen zugleich tragen.
- **FREI** - Schuhe dürfen die vorgesehenen Flächen unterstützen, nicht durch Pole oder Gegenbein clippen; Kopf, Körper außerhalb der vorgesehenen Beinflächen und Bühne frei.

**Referenz zur Formenprüfung:** [Studio Pole](https://www.studiopole.com.au/pole-levels). Die bisherige Körperrichtung mit dem Rücken zur Pole ist für R3 ausgeschlossen. [R1-Stand (historisch)](work/crucifix/r1/rigify-a/checks.json).

### inverted-crucifix - Inverted Crucifix

Revision 3 · invertiert, zur Pole gewandt · Heels

**Verbindliche Nutzervorgabe.** Knie leicht gebeugt, damit beide Waden und beide Oberschenkel große Kontaktflächen haben. Gesicht zur Pole.

- **GESICHT** - Kopf unter Becken und Schultern; lokale Gesichts-Vorderachse zeigt zur Pole, unabhängig von oben/unten in der Kamera. Gesicht und Dutt bleiben außerhalb der Stange. Nicht lediglich den alten Rücken-zur-Pole-Frame bzw. den aufrechten Crucifix umdrehen.
- **KNIE-L** - Linkes Knie leicht gebeugt; nicht bis zur Streckgrenze durchdrücken. Beugung und Beugeebene aus der referenzkonformen Klemmposition bestimmen (Startvorschlag 5–25° ab Streckung; keine endgültige Winkelfestlegung ohne Referenz/Flächenprüfung).
- **KNIE-R** - Rechtes Knie ebenfalls leicht gebeugt; unabhängig prüfen. Beide Kniebeugungen müssen die geforderten Kontaktstrecken gleichzeitig ermöglichen.
- **OBERSCHENKEL-L** - Linker Oberschenkel bildet einen großen, flächigen bzw. länglichen Kontaktbereich an der Pole. Umfangsseite, Streckenanteil, Druckgrenzen und gegenseitige Klemmung in mehreren Querschnitten definieren und prüfen. <!-- preflight: {"contact":{"extent":"patch-or-long","minCount":1,"side":"L","broad":true}} -->
- **OBERSCHENKEL-R** - Rechter Oberschenkel bildet einen eigenen großen Kontaktbereich; dieselben Kriterien unabhängig prüfen. <!-- preflight: {"contact":{"extent":"patch-or-long","minCount":1,"side":"R","broad":true}} -->
- **WADE-L** - Linke Wade mit großer Kontaktfläche; nicht nur punktuell am oberen Rand. Vorab Mindestanteil an Kontaktlänge/-fläche definieren; Haut bzw. griffiger Schaft bei Overknees. <!-- preflight: {"contact":{"extent":"patch-or-long","minCount":1,"side":"L","broad":true}} -->
- **WADE-R** - Rechte Wade mit eigener großer Kontaktfläche und gleicher Prüfart. <!-- preflight: {"contact":{"extent":"patch-or-long","minCount":1,"side":"R","broad":true}} -->
- **FUSS-PAAR** - Die Fußstaffelung relativ zur Pole entsprechend der invertierten Referenz und Nutzeranforderung vorab bestimmen; beide Füße bilden getrennte Gegenkontakte. Keine ausschließlich an Oberschenkeln/Waden getragene Lösung.
- **FUSS-KONTAKT-L** - Großflächiger tragender Kontakt des linken Fußes mit Mindestbreite und Mindestfläche zur Pole: barfuß am linken Fußrücken zwischen Sprunggelenk und Zehenansatz (Rist, keine Innenkante oder Sohle); bei Heels und Overknees am festen Schuhkörper. Riemen und Schaft allein genügen nicht. Fußstellung, Zehenrichtung, Mantelseite, Kontaktspalt und Kontaktfunktion für jede Schuhvariante vorab festlegen. Der Fußkontakt darf nicht durch bloßen Wadenkontakt ersetzt werden; Platte/Absatz nicht durch die Pole führen. <!-- preflight: {"contact":{"extent":"patch-or-long","broad":true,"minCount":1,"side":"L","region":"foot","footwearContact":true},"checkTypes":["footOrientation","footContact","equipmentClearance"],"checkSide":"L"} -->
- **FUSS-KONTAKT-R** - Großflächiger tragender Kontakt des rechten Fußes mit Mindestbreite und Mindestfläche zur Pole: barfuß am rechten Gegenfuß; bei Heels und Overknees am festen Schuhkörper. Riemen und Schaft allein genügen nicht. Fußstellung, Zehenrichtung, Mantelseite, Kontaktspalt und Kontaktfunktion für jede Schuhvariante vorab festlegen. Der Fußkontakt darf nicht durch bloßen Wadenkontakt ersetzt werden; Platte/Absatz nicht durch die Pole führen. <!-- preflight: {"contact":{"extent":"patch-or-long","broad":true,"minCount":1,"side":"R","region":"foot","footwearContact":true},"checkTypes":["footOrientation","footContact","equipmentClearance"],"checkSide":"R"} -->
- **ARME** - Freihändig, offene seitliche Streckung wie beim gewünschten Crucifix; keine zusätzliche Handstütze, sofern die Referenz dies bestätigt.
- **FREI** - Abstand Kopf/Dutt zur Bühne, keine unzulässigen Durchdringungen. Fußstaffelung relativ zur Pole aus der invertierten Referenz bestimmen, nicht aus R1 übernehmen.

**Referenz zur Formenprüfung:** [Super Fly Honey](https://www.superflyhoney.com/blogs/pole-tutorials/pole-trick-tutorial-inverted-crucifix). [R1-Stand (historisch)](work/inverted-crucifix/r1/rigify-a/checks.json).

### chopper - Chopper (Inverted V)

Revision 4 · Fotostudie mit zwei Griffen und gestreckten Armen

[Messpunkte und Quellen](work/chopper/r4/photos.json) · [Fotovergleich](work/chopper/r4/index.html). Die Profilachse steht horizontal senkrecht zur Verbindung der Hüftgelenke. Die Stangenmitte ist der Nullpunkt. Die Kopfseite hat negative Werte. Beide Seiten der Figur immer getrennt messen.

- **ARM-L** - Linker Arm gestreckt, Ellenbogen unter 5° Beugung. Linke Hand greift oben.
- **ARM-R** - Rechter Arm gestreckt, Ellenbogen unter 5° Beugung. Rechte Hand greift unten.
- **GRIFF-L** - Finger und Daumen der linken Hand umschließen die Pole. <!-- preflight: {"contact":{"extent":"any","minCount":1,"side":"L","region":"hand"}} -->
- **GRIFF-R** - Rechte Hand mit eigenem Kontakt, kein Schnitt zwischen den Griffen. Unterarm und Mittelhand bilden eine möglichst gerade Linie. <!-- preflight: {"contact":{"extent":"any","minCount":1,"side":"R","region":"hand"}} -->
- **RUMPF** - Im Profil fällt die Linie von der Hüftmitte zur Schultermitte grob 45° ab. Becken und Brustkorb ähnlich neigen, ohne Hohlkreuz oder Knick in der Lendenwirbelsäule. Bauch nach oben, Kopf und Gesäß auf verschiedenen Seiten der Pole.
- **BLICK-WEG** - Gesicht nach oben und von der Pole weg. <!-- preflight: {"checkTypes":["headFacing"],"constraints":{"headFacing":{"minExclusive":90,"max":180}}} -->
- **KNIE-LINIE-KOPFSEITE** - Beide Kniezentren müssen in der Profilprojektion jenseits der kopfseitigen Stangenkante liegen. Eine Verschiebung zum Kopf relativ zur Hüfte allein genügt nicht. <!-- preflight: {"checkTypes":["kneeLineHeadward"],"constraints":{"kneeLineHeadward":{"minExclusive":0}}} -->
- **FUESSE** - Beine lang und frei, Grätsche etwa 110°. Im Profil liegen die Füße grob über dem Kopf. Höhe und horizontalen Versatz je Seite prüfen.
- **SCHRITT-POLE** - Schritt nahe an der Pole ohne Druck auf das Schambein. <!-- preflight: {"checkTypes":["pelvisPoleProximity"]} -->
- **ARME-AM-KOERPER-L** - Linker Ellenbogen am Rumpf. Brust und Oberarm auf Überschneidungen prüfen. <!-- preflight: {"checkTypes":["armTorsoRelation","armClearance"],"checkSide":"L"} -->
- **ARME-AM-KOERPER-R** - Rechter Ellenbogen am Rumpf. Brust und Oberarm auf Überschneidungen prüfen. <!-- preflight: {"checkTypes":["armTorsoRelation","armClearance"],"checkSide":"R"} -->
- **TAILLE** - Rechte Taille seitlich an der Stange. <!-- preflight: {"contact":{"extent":"any","minCount":1,"side":"R","region":"waist"}} -->
- **UNTERARM-R** - An derselben Höhe liegt der rechte Unterarm auf der gegenüberliegenden Seite des Mantels. <!-- preflight: {"contact":{"extent":"any","minCount":1,"side":"R","region":"forearm"}} -->

### butterfly - Butterfly

Revision 3 · invertiert, innerer Fuß hinter der Pole und innerer Griff unterhalb des Oberschenkels · Heels

**Verbindliche Nutzervorgabe.** Linker Fuß oben hinter der Pole mit eigenem Fußkontakt und zusätzlichem Wadenkontakt; linke Hand unter dem linken Oberschenkel an der Pole, Ellenbogen gestreckt.

- **FUSS-KONTAKT-L** - Barfuß liegt der linke Fuß an, mit Heels oder Overknees der feste Schuhkörper. Schaft und Wade separat messen. <!-- preflight: {"contact":{"extent":"any","minCount":1,"side":"L","region":"foot","footwearContact":true},"checkTypes":["footOrientation","footContact","equipmentClearance"],"checkSide":"L"} -->
- **FUSS-INNEN-HINTEN** - Der innere Fuß liegt auf der Rückseite der vorab festgelegten Stangen-Trennebene.
- **FUSS-INNEN-OBEN** - Der innere Fuß liegt oben; relative Höhen zum inneren Knie und zu den Rumpflandmarken für die invertierte Variante aus der Referenz festlegen.
- **WADE-INNEN** - Die innere Wade hat einen Pflichtkontakt. Die Pole muss an der richtigen Wade anliegen, nicht durch den Oberschenkel oder Unterschenkel hindurchlaufen. Ausgehend von der Referenz Knie-/Fußlage, Beugeebene und weitere etwaige Kontaktflächen am Knie definieren. <!-- preflight: {"contact":{"extent":"any","minCount":1,"side":"innerLeg","region":"calf"}} -->
- **GRIFF-INNEN-HOEHE** - Die linke Hand greift unter dem linken Oberschenkel. An der Pole muss die Oberkante der Finger unter der Unterseite des Oberschenkels liegen. Welt-Y der Oberflächen vergleichen und einen Schnitt der Hand mit dem Bein ausschließen.
- **ARM-VORNE** - Der Oberkörper neigt sich deutlich nach unten. Der linke Arm verläuft vor dem Körper nach oben zur Pole. Das linke Bein führt außen um die Hand. Oberhalb des Griffs den Verlauf des Oberschenkels und den Wadenkontakt prüfen. Oberarm und Unterarm gegen die Körpervorderseite und gegen das gehakte Bein prüfen. <!-- preflight: {"checkTypes":["armTorsoRelation","armClearance"],"checkSide":"L"} -->
- **ELLENBOGEN-INNEN** - Innerer Ellenbogen an der kalibrierten Streckgrenze.
- **SEITENKOPPLUNG** - Hand, Knie und Fuß der inneren Seite sind gleichseitig und fest gekoppelt. <!-- preflight: {"roleRelation":{"kind":"same","roles":["innerArm","innerLeg"]}} -->
- **ARM-AUSSEN** - Äußerer Arm greift getrennt an der Pole; Position, Polarität und Beugung aus einer Referenz mit der verlangten oberen inneren Hand ableiten. R1-Zuordnung (innerer Stützgriff weit unten) ist ausgeschlossen.
- **OBERSCHENKEL-INNEN-OBEN** - Der innere Oberschenkel verläuft von der Hüfte schräg nach oben: Welt-Y(Knie) > Welt-Y(Hüfte) mit deutlicher positiver Steigung und horizontaler Komponente. Den gerichteten Hüfte→Knie-Vektor prüfen, nicht die Lage des Fußes oder der Wade; Winkelbereich aus der Referenz vor dem Lösen festlegen. <!-- preflight: {"checkTypes":["thighElevation"],"checkSide":"innerLeg","constraints":{"thighElevation":{"minExclusive":0,"maxExclusive":90}}} -->
- **OBERSCHENKEL-AUSSEN-OBEN** - Der äußere Oberschenkel verläuft ebenfalls schräg aufwärts; dieselbe unabhängige Richtungsprüfung auf der äußeren Seite. Kein nach unten zeigender Oberschenkel, auch wenn Fuß/Kniehaken passen. <!-- preflight: {"checkTypes":["thighElevation"],"checkSide":"opposite:innerLeg","constraints":{"thighElevation":{"minExclusive":0,"maxExclusive":90}}} -->
- **BEIN-AUSSEN** - Äußeres Bein lang nach außen/hinten in der invertierten Position. Knie nahezu gestreckt; Höhe und Richtung nach Referenz. Kein Kontakt am freien Bein.
- **FREI** - Kopf, Rumpf und übrige Beinbereiche von der Pole abgesetzt; Haken, Hand und Wade berühren sich nur wie vorgesehen. Beide Schuhvarianten frei von unzulässigen Durchdringungen.

**Referenzen zur Formenprüfung:** [PolePlace](https://watch.poleplace.com/programs/butterfly-normal-grip), [The Pole Dancer](https://thepoledancer.com/tutorials/how-to-effortless-butterfly/). Nur die Variante mit oberem, gestrecktem innerem Arm und innerem Fuß auf der Rückseite verwenden. [R1-Stand (historisch)](work/butterfly/r1/rigify-a/checks.json).

---

Bei den sieben korrigierten Einträgen gilt **R3** als neue Spezifikation; für Cupid gilt R2. Die alten Frames und R1-/R2-Berichte sind historische Prüfstände, keine Freigabe der aktuellen Vorgaben. Neue Läufe pro Schuhvariante beginnen mit dem Vorabgleich. Referenzlinks sind Suchansätze, keine bereits verifizierten Bildbelege für die korrigierten Varianten. Nutzervorgaben haben Vorrang. Genaue Richtungen, Winkel, Flächenanteile, Seitenwahl und Ausstattungsvarianten vor der IK fixieren.

### extended-butterfly - Extended Butterfly

Revision 3 · invertiert mit gestreckten Beinen · barfuß, Heels und Overknees

- **GRIFFE** - Beide Hände greifen mit großem Abstand, links oben und rechts unten. Beide Ellenbogen sind in Beugerichtung leicht angewinkelt.
- **BEINE** - Die Hüfte ist von der Pole entfernt. Beide Beine sind fast gestreckt. Das freie rechte Bein öffnet sich fast waagerecht nach hinten.
- **FUSS-KONTAKT-L** - Vom Brustkorb aus gesehen greift der linke Knöchel hinter die Pole. Die Zehen zeigen nach außen, sodass die Mulde oberhalb des Knöchels an der Pole liegt. Dort liegt je nach Schuhwahl die Haut, der Knöchelriemen oder der Stiefelschaft an.

[Referenz für den Knöchelkontakt](https://www.polefreaks.com/extended-butterfly/)
