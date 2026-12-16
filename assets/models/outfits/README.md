# Kleidung und Schuhe

## Metallic Wine

[MetallicWine.glb](MetallicWine.glb) enthält einen separaten Bodysuit mit Skelett, Hautgewichten, Material und eingebetteter Textur. Der Schnitt orientiert sich am [Heartbreak Bodysuit](https://eu.polejunkie.com/collections/bodysuits/products/baddie-strings-heartbreak-bodysuit-metallic-wine). Form und Schnittmaske werden lokal aus dem Projektmodell erzeugt. Es werden keine Produktfotos geladen.

Unter dem Herzausschnitt verbinden gekreuzte Bänder das Oberteil mit einem schmalen V vorne und einem String hinten. Der Bund steigt über die Hüftfalte an. Die Kreuzbänder enden an seiner Mittellinie. In der Bindepose ist der Bund seitlich 24 mm hoch und der hintere Steg an der schmalsten Stelle 20 mm breit. Die interpolierten Gewichte der Oberschenkel begrenzen den Beinausschnitt. Bei weit geöffneten Beinen dehnt sich das Vorderteil mit der Haut.

## Langarmbody und Overknees

[LongSleeve.glb](LongSleeve.glb) kombiniert denselben String mit gepolsterten, nach oben und innen geformten Cups. Die Ärmel haben Öffnungen an der Innenseite des Oberarms, der Armbeuge und dem Unterarm. Die Träger laufen außen am Schulterblatt entlang. Bauch und Rücken bleiben zwischen den schmalen Bändern frei. Auf der Auflagefläche der Unterarme reduziert sich der Abstand zur Haut auf 0,4 mm.

[Overknees.glb](Overknees.glb) enthält die Schäfte mit gebogenem Abschluss und seitlicher Schnürung. Die originalen Schuhe liefern bei beiden Schuhvarianten Plateau und Absatz. Der Schaft liegt an den Waden mit 0,9 mm Abstand zur Haut an, an Fuß und oberem Rand mit 2,5 mm. Er bedeckt auch die Kniekehlen.

## Bindung an die Figur

Der [Generator](build-wine.mjs) übernimmt die Körperdreiecke unter dem Stoff, versetzt die Eckpunkte in der Bindepose standardmäßig um 1,8 mm nach außen und schneidet die Form per Alphamaske aus. Das Attribut `_BODYINDEX` ordnet jede Ecke des Anzugs ihrem ursprünglichen Hautpunkt zu. [Posekorrekturen](../pose-shapes.js) des Körpers gelten so auch für alle Kopien am Anzug, unabhängig von der Dreiecksreihenfolge des Schnitts. Die Bänder liegen auf dem Körper. Sie haben keine eigene Stoffsimulation. In Blender muss die Alphamaske aktiv sein, damit die Ausschnitte sichtbar sind.

[wardrobe.js](wardrobe.js) vergleicht Reihenfolge, Namen und inverse Bindematrizen der Gelenke. Nur das Kleidungsmesh wird an die Figur gehängt und erhält deren Skelett. Beim Wechsel verschwinden `Top` und `Bottom` gemeinsam. Die Schuhe bleiben unabhängig. Falls der Anzug nicht geladen oder gebunden werden kann, bleibt der Zweiteiler sichtbar.

Der Editor exportiert `meta.outfit` als `wine` oder `original`. Im Viewer wählt man Schnitt und Oberflächen in der Outfit-Leiste. Beim Start ist der weinrote Bodysuit ausgewählt. Beim Posenwechsel bleiben Schnitt sowie die Wahl für Schuhmodell, Stoff, Schuhfarbe, Haare und Haut erhalten. Nur die Sichtbarkeit von Heels und Schäften folgt `meta.heelsActive`. Die [Materialauswahl](../../../poses/js/looks.js) nutzt die Rot- und Grünkanäle der eingebetteten Textur, um beim Umfärben die Säume und goldenen Beschläge zu erhalten. Die Haare bekommen über die Position in der Bindepose ihre Strähnen und den dunkleren Ansatz. Diese Schattierung ist Teil des Viewers.

## Neu erzeugen und prüfen

Mit Node 24 im Projektstamm ausführen.

```sh
node assets/models/outfits/build-wine.mjs
node --test assets/models/outfits/outfit.test.mjs
```

Für Metallic Wine prüfen die Tests Zuordnung, Gewichte, Hautabstand und den Abstand zur Pole konservativ über alle Dreiecke, auch durchsichtige Bereiche. Zusätzlich prüfen sie an den sichtbaren Texeln der Schnittmaske, dass Oberarme und Oberschenkel zusammen weniger als 47 % zum Skinning beitragen. Bei Langarmbody und Schäften werden Hautabstand, Bühnenhöhe und der Abstand der sichtbaren Texel zur Pole geprüft. Der Wadenkontakt im Forearm Stand folgt dem Grenzwert für führenden Kontakt. Für eine Prüfung der tatsächlichen Stoffkanten und der Glanzwirkung die Figur zusätzlich im Viewer drehen.
