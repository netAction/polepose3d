# Sechs Posen im Prüfstand R3

Aufruf über `/poses/index.html?review=r3`. Der reguläre Katalog und R2 bleiben unverändert. Modell mit Blender 5.1 aus RigifyBase und build-gallery.py exportiert. Prüfung mit `node --test data/review-r3.test.mjs`.

| Pose | Geometrie im Export |
| --- | --- |
| Chair Spin | Rechter Daumen am zweiten Glied rund 61 mm über dem Ansatz des kleinen Fingers. |
| Front Hook Spin | Rechtes Knie anatomisch nach außen, beide Knie auf 878 mm Höhe, rechter Ellenbogen 238 mm vor der Schulter entlang Welt-Z. |
| Fireman Spin | Linkes Schlüsselbein angehoben, Beugeebene neu gesetzt. Die sichtbare Schulterkontur bleibt zu beurteilen. |
| Crucifix | Frame 25 mit eigenen Fußrotationen für Schuhe. |
| Inverted Crucifix | Frame 27 barfuß, linker Fußrücken am Mantel. Frame 32 für beide Schuharten. Fester Schuhkörper links 0,3 mm und rechts 0,5 mm Abstand. |
| Butterfly | Im 100-mm-Radius um die Pole liegen die höchsten linken Finger bei 1527 mm und die tiefsten Punkte des linken Oberschenkels bei 1546 mm. Kein Dreiecksschnitt zwischen linkem Arm einschließlich Fingern und linkem Bein. Wadenkontakt ca. 0,6 mm Überdeckung. Links ca. 0,3 mm Restabstand für Fuß bzw. festen Schuhkörper in allen drei Varianten. |

## Referenzen zur Korrektur

[Unterscheidung des oberen Griffs bei Butterfly und Marion Amber](https://www.superflyhoney.com/pages/pole-tutorial-marion-amber). Die letzte Vorgabe zum Butterfly ersetzt die frühere Reihenfolge aus R2.

## Grenzen

Die Kontaktprüfung erfasst pro Fuß die angenäherte Dreiecksfläche bis 2 mm außerhalb des Pole-Mantels. Der Mindestwert von 300 mm² ist eine technische Regressionsschwelle. Die Summe kann getrennte Flächen umfassen. Sie belegt weder eine zusammenhängende Auflage noch Tragfähigkeit. Beim Stiefel wird der Schaft nur in der Nähe des jeweiligen Sprunggelenks mitgezählt. Für die Freigabe bleiben Querausdehnung, tatsächliche Kontaktstelle und Lastverteilung zu prüfen.

Die Körperprüfung meldet weiterhin Überschneidungen, insbesondere am Übergang von Brust und Oberarm sowie zwischen Fingern und Handfläche. Die numerischen Richtungstests ersetzen keine visuelle Prüfung von Schulterdrall, Griff und Kleidung aus mehreren Ansichten. Keine Freigabe.
