# Pole Pose 3D

Interaktive Galerie mit 20 Pole-Posen. Die Kacheln zeigen die Figur mit dem gewählten Look. Kleidung, Schuhe, Frisur, Licht und Umgebung bleiben beim Wechsel der Pose erhalten.

## Start

Das Projektverzeichnis mit einem statischen Webserver bereitstellen oder unter PowerShell mit Docker `./Start-PolePose3D.ps1` ausführen. Dann die [Galerie](http://127.0.0.1:8080/) öffnen. Mit `?pose=Chopper` lässt sich eine Pose direkt verlinken.

Ziehen dreht die Ansicht. Mit der rechten Maustaste lässt sie sich verschieben. Das Mausrad zoomt, ein Doppelklick stellt den Bildausschnitt wieder her.

## Orientierung

| Bereich | Einstieg |
| --- | --- |
| Galerie und Bedienung | [index.html](index.html), [Viewer](viewer/viewer.js), [Layout](viewer/viewer.css) |
| Umgebung und Licht | [Studio](viewer/studio.js), [White Loft](viewer/loft.js), [Neon Club](viewer/club.js), [Panoramen](viewer/environments.js) |
| Figur | [Webmodell](assets/models/RealisticFemale.glb), [Wiedergabe](assets/models/character.js), [Bühne](assets/stage.js) |
| Posen | [Framezuordnung](data/poses.js), [Zielvorgaben](data/pose-descriptions.md), [Arbeitsablauf](data/README.md) |
| Entwicklung | [Blender-Quellen](assets/models/blender/), [Prüfwerkzeuge](tools/), [Tests](tests/) |

## Modell erzeugen und prüfen

Die Rigify-Vorlage basiert auf Realistic Female aus [Blender Human Base Meshes 1.4.1](https://www.blender.org/download/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip/). Die Website lädt die fertige GLB. Für neue Bewegungen zuerst das [gemeinsame Rig prüfen](data/README.md#gemeinsames-rig). Der folgende Aufruf reproduziert die bisherige Galerie mit ihren Formschlüsseln. Für Änderungen am Rig werden Blender 5.1 und für die Tests Node.js 24 benötigt.

```powershell
blender -b --factory-startup --disable-autoexec --python-exit-code 1 assets/models/blender/RigifyBase.blend --python assets/models/blender/build-gallery.py
node --test
```

Blender prüft den temporären Export mit Node.js und ersetzt die GLB erst nach erfolgreicher Prüfung. [Bewegungsgrenzen und Hautbindung](data/README.md#bewegungsgrenzen-und-hautbindung) gelten auch für geänderte Posen. Für eine lokal bearbeitbare Kopie der vollständigen Szene `-- --save-blend` an den Blender-Aufruf anhängen. Dauerhafte Änderungen gehören in die Rigify-Vorlage oder die Python-Skripte.

## Haare

Unter Look stehen Bun, High Ponytail, Short Bob und Loose Waves zur Auswahl. Die [Frisuren](assets/models/hair.js) teilen sich die Haarfarbe. [Bob und Wellen](assets/models/loose-hair.js) haben verteilte Ansätze bis zu den Schläfen und zum Nacken. Je stärker der Kopf geneigt ist, desto früher folgen die Strähnen der Schwerkraft. Sie weichen Körper, Pole und Bühne aus.

## Kleidung

| Schnitt | Merkmale |
| --- | --- |
| [Heartbreak · Metallic Wine](https://eu.polejunkie.com/collections/bodysuits/products/baddie-strings-heartbreak-bodysuit-metallic-wine) | Zwei Cups, doppelte Kreuzung vorne, überkreuzte Rückenträger und doppelte Hüftbänder |
| [Nova Sticky](https://www.polesportshop.de/Nova-Polewear-Seamless-Sticky-Leggings-Lila) | Leggings mit hohem Bund, Grip-Muster, Racerback und vorne wie hinten gekreuzten Bändern |
| [Gigi](https://www.polesportshop.de/Paradise-Chick-Shorts-Gigi-Butterfly-Schwarz) | Zweiteiler mit hoch ausgeschnittenen, seitlich offenen Shorts und Ausschnitten vorne und hinten am Top |
| [Imogen](https://www.polesportshop.de/Lunalae-Bodysuit-Imogen-Diamante-Schwarz) | Body mit Strassmuster, tiefem Rückenausschnitt und seitlichen Taillenausschnitten, breiteren Hüftstegen und Beinbändern |

Die [Schnittmuster](assets/models/polewear.js) sind eigene Annäherungen an die verlinkten Fotos. [tailor.js](assets/models/tailor.js) schneidet separate Stoffflächen am Grundmodell zu und verankert sie über baryzentrische Koordinaten auf dessen Dreiecken. Bei jedem Posenwechsel wird die Dehnung der Oberfläche quer zum Träger und ausgehend von der Schrittmitte gemessen. Der Zuschnitt der drei flächigen Outfits wird daran angepasst. Die Bänder des Heartbreak folgen eigenen Mittellinien mit festen Breiten. Die Overknees nutzen dieselbe Sohle, denselben Absatz und dieselben Gelenkstellungen wie die klassischen Heels. Schaft und Kappe ersetzen die Riemchen. Nova und die Lackstiefel gelten in der Galerie als griffig. Eine dynamische Reibungs- oder Stoffsimulation findet nicht statt.
