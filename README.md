# Pole Pose 3D

[Galerie öffnen](http://127.0.0.1:8080/index.html) bei laufendem Server. Für einen lokalen Start mit Docker im Projektverzeichnis `./Start-PolePose3D.ps1` ausführen. Alternativ das Projektverzeichnis per statischem Webserver bereitstellen.

## Galerie

Die Galerie lädt nur [RealisticFemale.glb](assets/models/RealisticFemale.glb). Grundlage ist Blenders Realistic Female aus [Human Base Meshes 1.4.1](https://www.blender.org/download/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip/) mit Rigify A.

[poses.js](data/poses.js) ordnet den 16 Haltungen die Frames des Exports zu. Für Chair Spin verwendet die Galerie Frame 29 mit linker Hand oben und rechtem Ellenbogen vor dem Bauch. Front Hook Spin nutzt Frame 34 mit hohem linken Griff, beiden Daumen oben und waagerechten Unterschenkeln. Das linke Knie führt außen um die Stange, sodass Oberschenkel und Wade an unterschiedlichen Seiten anliegen. [character.js](assets/models/character.js) wendet sie ohne Änderungen am Körpernetz an. [Metallic Wine](assets/models/wine.js) ist ein eigenständiges Netz mit begrenzter Querbreite, dessen Geometrie pro Haltung berechnet und wiederverwendet wird.

Unter **Look** bleiben Schnitt, Schuhe, Farben und Hautfinish beim Posenwechsel erhalten. Das erste Farbfeld wählt jeweils die Originalfarbe des Schnitts.

| Schnitt | Merkmale |
| --- | --- |
| [Heartbreak · Metallic Wine](https://eu.polejunkie.com/collections/bodysuits/products/baddie-strings-heartbreak-bodysuit-metallic-wine) | Zwei Cups, doppelte Kreuzung vorne, überkreuzte Rückenträger und doppelte Hüftbänder |
| [Nova Sticky](https://www.polesportshop.de/Nova-Polewear-Seamless-Sticky-Leggings-Lila) | Leggings mit hohem Bund, Grip-Muster, Racerback und vorne wie hinten gekreuzten Bändern |
| [Gigi](https://www.polesportshop.de/Paradise-Chick-Shorts-Gigi-Butterfly-Schwarz) | Zweiteiler mit hoch ausgeschnittenen, seitlich offenen Shorts und Ausschnitten vorne und hinten am Top |
| [Imogen](https://www.polesportshop.de/Lunalae-Bodysuit-Imogen-Diamante-Schwarz) | Body mit Strassmuster, tiefem Rückenausschnitt und seitlichen Taillenausschnitten, breiteren Hüftstegen und Beinbändern |

Die [Schnittmuster](assets/models/polewear.js) sind eigene Annäherungen an die verlinkten Fotos. [tailor.js](assets/models/tailor.js) schneidet separate Stoffflächen am Grundmodell zu und verankert sie über baryzentrische Koordinaten auf dessen Dreiecken. Bei jedem Posenwechsel wird die Dehnung der Oberfläche quer zum Träger und ausgehend von der Schrittmitte gemessen. Der Zuschnitt der drei flächigen Outfits wird daran angepasst. Die Bänder des Heartbreak folgen eigenen Mittellinien mit festen Breiten. Die Overknees nutzen dieselbe Sohle, denselben Absatz und dieselben Gelenkstellungen wie die klassischen Heels. Schaft und Kappe ersetzen die Riemchen. Nova und die Lackstiefel gelten in der Galerie als griffig. Eine dynamische Reibungs- oder Stoffsimulation findet nicht statt.

Die [Gesichtsmaterialien](poses/js/portrait.js) erzeugen Iris, Brauen und Make-up direkt im Shader. Bei „Puppe“ sind auch die Augen einfarbig. Die übrigen Hautfinishes ergänzen eine prozedurale Normalentextur und feine Unterschiede in Farbe und Rauheit.

Unter **Look → Frisur** stehen Ohne, Dutt und High Ponytail zur Wahl. Die Haarfarbe gilt für beide Frisuren. Der [Pferdeschwanz](assets/models/ponytail.js) fällt je Pose in Richtung der Schwerkraft.

Unter **Look → Umgebung** stehen Galaxy, Dark Studio, White Loft, Neon Club und Golden Hour zur Wahl. In Dark Studio lässt sich die Hintergrundfarbe bei gleichbleibenden Lichtverläufen frei wählen. Golden Hour nutzt für die sichtbare Sonne und das Hauptlicht dieselbe feste Richtung. Beim Drehen der Kamera bleiben Sonne und Schatten ausgerichtet. Die Lichtwahl steuert weiterhin die Intensität und die zusätzlichen Lichtquellen.

Der [Neon Club](poses/js/club.js) ist ein achteckiger 3D-Raum mit Sitznischen, Tischen, Bar und Deckenleuchten. Die Bodenfliesen spiegeln das statische Inventar. Die übrigen Umgebungen entstehen als Panoramen im Shader.

Unter **Look → Licht** lässt sich das Licht wechseln. **Sculpt** betont als Standard die Körperformen durch seitliches Licht. **Soft Studio** hellt Schatten auf. **Stage** setzt farbige Akzente an den Konturen. Unter WebGL 2 ergänzt die Galerie die geworfenen Schatten um Kontaktschatten aus dem sichtbaren Tiefenbild.

Mit der linken Maustaste drehst du die perspektivische Ansicht, mit der rechten verschiebst du sie. Das Mausrad zoomt. Ein Doppelklick setzt die Kamera auf den Bildausschnitt der aktuellen Pose zurück.

[Dutt](assets/models/bun.js) und [Pole Heels](assets/models/heels.js) sind abschaltbare, lokal erzeugte Netze. Die Heels passen die Zehengelenke an das Plateau an. Beim Back Hook Spin öffnet sich zusätzlich das freie rechte Knie um 16°, damit sich die Schuhe nicht schneiden. Bei Cupid kippt der linke Fuß mit Plateau um 3,75° nach außen, sodass der seitliche Sohlenrand den Kontakt des Vorfußes übernimmt. Beim Fireman Spin halten die Knöchel beidseitig; für die zusätzlichen Riemen und den Schaft werden die beiden Schienbeine um 0,4° bzw. 0,62° nach außen geführt. Ohne Schuhe gelten die unveränderten Frames aus der Messreferenz. [Studioreflexe](poses/js/finish.js) für Chrom und Lack entstehen aus einer einmal erzeugten Umgebungskarte.

## Projektstruktur

| Ordner | Inhalt |
| --- | --- |
| [index.html](index.html) und [poses/](poses/) | Galerie, Bedienelemente, Beleuchtung und Umgebung |
| [assets/](assets/) | Bühne sowie unter [models/](assets/models/) das Webmodell, die Wiedergabe und der Body |
| [assets/models/blender/](assets/models/blender/) | Rigify-Vorlage, Python-Skripte und erzeugte Blender-Szene |
| [data/](data/README.md) | Posen, Beschreibungen, Messwerte, Prüfprogramme und Tests |
| [data/work/](data/work/README.md) | Kalibrierungen, Zwischenstände und frühere Beschreibungen |
| [vendor/](vendor/) | Lokale Bibliotheken |

## Erzeugen und prüfen

Der Export liest [RigifyBase.blend](assets/models/blender/RigifyBase.blend) und die Steuerfunktionen in [rig_controls.py](assets/models/blender/rig_controls.py). Die Vorlage enthält die Frames 1 bis 7 einschließlich Peter Pan und Bird of Paradise. [build-gallery.py](assets/models/blender/build-gallery.py) ergänzt die weiteren Posen und überschreibt die erzeugten Dateien [RealisticFemale.blend](assets/models/blender/RealisticFemale.blend) und [RealisticFemale.glb](assets/models/RealisticFemale.glb). Der Body wird in der Webansicht erzeugt. Die Materialgruppen im Blender-Modell dienen intern als Basis für die vier Web-Outfits. Voraussetzung sind Blender 5.1 und Node.js 24.

```powershell
blender -b --factory-startup --disable-autoexec --python-exit-code 1 assets/models/blender/RigifyBase.blend --python assets/models/blender/build-gallery.py
node data/measure.mjs
node --test
```

Siehe auch den [Arbeitsablauf für weitere Posen](data/README.md). Die Tests messen unter anderem Segmentlängen, Kontaktregionen, Bodenabstände und das Umschalten der Kleidung. Es bleiben lokale Falten und Überschneidungen des Körpernetzes an stark gebeugten Gelenken. Am Rücken von Peter Pan und bei Bird of Paradise schneidet die Pole den Stoff um bis zu 7,6 bzw. 3,4 mm. Die Tests dokumentieren diese Grenzen. Sie belegen keine vollständige anatomische oder physikalische Abnahme.
