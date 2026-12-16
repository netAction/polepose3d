import { loadPiece } from '../../assets/models/outfits/wardrobe.js?v=looks3';

// Farbe in sRGB, Rauheit, Metallanteil. Die erste Wahl ist jeweils der Startwert.
const palettes = [
    {
        name: 'fabric', label: 'Outfit', meshes: ['Top', 'Bottom', 'MetallicWine', 'LongSleeve'],
        finishes: [
            ['Weinrot · Metallic', '#9c2245', .38, .3],
            ['Schwarz · Matt', '#171820', .84, 0],
            ['Perle · Satin', '#f4e9dc', .42, .12],
            ['Smaragd · Glanz', '#07937e', .22, .18],
            ['Saphir · Metallic', '#415acc', .33, .36],
            ['Flieder · Satin', '#c093ec', .48, .09]
        ]
    },
    {
        name: 'shoes', label: 'Schuhe', meshes: ['Shoes', 'Overknees'],
        finishes: [
            ['Schwarz · Lack', '#21212a', .21, .04],
            ['Rubin · Lack', '#ce153c', .19, .12],
            ['Champagner · Metallic', '#f3c688', .32, .48],
            ['Silber · Metallic', '#cdd5e3', .26, .55],
            ['Rosé · Satin', '#f597ac', .43, .14],
            ['Aqua · Glanz', '#44cfcf', .24, .12]
        ]
    },
    {
        name: 'hair', label: 'Haare', meshes: ['Hair'],
        finishes: [
            ['Haselnuss', '#76523a', .86, 0],
            ['Schwarzbraun', '#281d1b', .83, 0],
            ['Kupfer', '#a34d2c', .86, 0],
            ['Honigblond', '#d2a367', .85, 0],
            ['Platinblond', '#e3d6c3', .81, 0],
            ['Lavendel', '#957ba8', .84, 0]
        ]
    },
    {
        name: 'skin', label: 'Haut', meshes: ['Body'],
        finishes: [
            ['Sand', '#c8a997', .65, 0],
            ['Porzellan', '#f4d2c1', .65, 0],
            ['Beige', '#e2af8d', .65, 0],
            ['Karamell', '#ba8058', .65, 0],
            ['Kastanie', '#885037', .65, 0],
            ['Espresso', '#523126', .65, 0]
        ]
    }
];

// Die Richtung der Strähnen folgt dem Kopf in der Bindepose. Winkel statt
// UV-Inseln verwenden, damit die Übergänge zwischen den Haarflächen mitlaufen.
function styleHair(material) {
    material.onBeforeCompile = shader => {
        shader.vertexShader = 'varying vec3 hairPoint;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>', '#include <begin_vertex>\nhairPoint = position;');
        shader.fragmentShader = `
            varying vec3 hairPoint;
            float locks(float angle, float count) {
                float a = angle * count;
                float fade = 1.0 - smoothstep(1.0, 3.2, fwidth(a));
                return sin(a + 0.65 * sin(7.0 * angle)) * fade;
            }
        ` + shader.fragmentShader.replace('#include <color_fragment>', `
            #include <color_fragment>
            vec3 p = hairPoint - vec3(0.0, 2.12, 0.0);
            float phi = atan(p.x, p.z) + 0.075 * sin(p.y * 16.0 + 0.7);
            float tone = 0.93 + 0.12 * locks(phi, 19.0) + 0.1 * locks(phi, 37.0)
                + 0.17 * locks(phi, 101.0) + 0.12 * locks(phi, 173.0);
            float root = smoothstep(0.08, 0.19, p.y);
            float sheen = exp(-pow(abs(p.y - 0.035 + 0.014 * sin(phi * 3.0)) * 18.0, 2.0));
            diffuseColor.rgb *= tone * (1.0 - 0.32 * root + 0.16 * sheen);
        `);
    };
}

// Die Schnittmaske enthält weinroten Stoff (#9c2245), Säume und goldene Beschläge.
// Nur den Stoff umfärben. Alpha und der Helligkeitsverlauf der Säume bleiben erhalten.
function tintFabric(material) {
    material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
            vec4 texel = texture2D(map, vMapUv);
            float gold = smoothstep(0.06, 0.49, texel.g);
            vec3 fabric = diffuseColor.rgb * (texel.r / 0.33245);
            diffuseColor.rgb = mix(fabric, texel.rgb, gold);
            diffuseColor.a *= texel.a;
        `);
    };
}

function addPalette(form, model, { name, label, meshes, finishes }) {
    const materials = meshes.map(id => model.getObjectByName(id)?.material).filter(Boolean);
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    const current = document.createElement('output');
    legend.append(label, current);
    const row = document.createElement('div');
    row.className = 'swatches';
    group.append(legend, row);
    form.querySelector('#finishes').append(group);

    for (const [i, [title, color, roughness]] of finishes.entries()) {
        const swatch = document.createElement('label');
        swatch.title = title;
        swatch.style.setProperty('--color', color);
        swatch.style.setProperty('--light', `rgb(255 255 255 / ${.9 - roughness})`);
        swatch.style.setProperty('--shine', `${18 + roughness * 70}%`);
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = name;
        input.value = i;
        input.defaultChecked = i === 0;
        input.setAttribute('aria-label', title);
        swatch.append(input);
        row.append(swatch);
    }
    return () => {
        const [title, color, roughness, metalness] = finishes[form.elements[name].value];
        current.value = title;
        for (const material of materials) {
            material.color.set(color);
            material.roughness = roughness;
            material.metalness = metalness;
        }
    };
}

export async function setupLooks(model, render) {
    const panel = document.querySelector('#wardrobe');
    const form = panel.querySelector('form');
    const toggle = document.querySelector('#toggle');
    const cuts = { wine: 'MetallicWine', long: 'LongSleeve' };
    const pieces = new Map();
    const available = [...Object.entries(cuts), ['boots', 'Overknees']];
    await Promise.all(available.map(async ([id, name]) => {
        try {
            const mesh = await loadPiece(model, name);
            tintFabric(mesh.material);
            pieces.set(id, mesh);
        } catch (error) {
            console.error(error);
            const input = form.querySelector('input[value="' + id + '"]');
            input.disabled = true;
            if (input.defaultChecked) {
                input.defaultChecked = false;
                form.querySelector('input[value="original"]').defaultChecked = true;
            }
            panel.querySelector('#fallback').hidden = false;
        }
    }));
    styleHair(model.getObjectByName('Hair').material);

    const applyFinishes = palettes.map(palette => addPalette(form, model, palette));
    const note = document.createElement('p');
    note.className = 'note';
    note.textContent = 'Diese Pose ist barfuß.';
    form.elements.shoes[0].closest('fieldset').append(note);

    let heelsActive = false;
    function updateBoots() {
        const boots = pieces.get('boots');
        if (boots) boots.visible = heelsActive && form.elements.footwear.value === 'boots';
        note.hidden = heelsActive;
    }

    // Alle Schnitte erhalten dieselbe Oberfläche, auch wenn sie ausgeblendet sind.
    function applySelection() {
        const cut = form.elements.cut.value;
        for (const id of Object.keys(cuts)) {
            if (pieces.has(id)) pieces.get(id).visible = cut === id;
        }
        for (const name of ['Top', 'Bottom']) model.getObjectByName(name).visible = cut === 'original';
        updateBoots();
        for (const apply of applyFinishes) apply();
    }
    function update() {
        applySelection();
        render();
    }
    form.addEventListener('change', update);
    // Beim reset-Ereignis stehen noch die alten Werte in den Auswahlfeldern.
    form.addEventListener('reset', () => requestAnimationFrame(update));
    applySelection();

    function openPanel(open) {
        panel.parentElement.classList.toggle('open', open);
        panel.inert = !open;
        toggle.setAttribute('aria-expanded', String(open));
        if (!open) toggle.focus();
    }
    toggle.addEventListener('click', () => openPanel(panel.inert));
    panel.querySelector('#close').addEventListener('click', () => openPanel(false));
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !panel.inert) openPanel(false);
    });
    toggle.disabled = false;
    return heels => {
        heelsActive = heels;
        updateBoots();
    };
}
