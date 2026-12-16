// Farbe in sRGB, Rauheit, Metallanteil. Die erste Wahl ist jeweils der Startwert.
const palettes = [
    {
        name: 'fabric', label: 'Outfit',
        finishes: [
            ['Weinrot · Metallic', '#941639', .32, .26],
            ['Schwarz · Matt', '#171820', .84, 0],
            ['Perle · Satin', '#f4e9dc', .42, .12],
            ['Smaragd · Glanz', '#07937e', .22, .18],
            ['Saphir · Metallic', '#415acc', .33, .36],
            ['Flieder · Satin', '#c093ec', .48, .09]
        ]
    },
    {
        name: 'skin', label: 'Haut',
        finishes: [
            ['Sand', '#c2bab0', .63, 0],
            ['Porzellan', '#f4d2c1', .65, 0],
            ['Beige', '#e2af8d', .65, 0],
            ['Karamell', '#ba8058', .65, 0],
            ['Kastanie', '#885037', .65, 0],
            ['Espresso', '#523126', .65, 0]
        ]
    }
];

function addPalette(form, {name, label, finishes}) {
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
        return { color, roughness, metalness };
    };
}

export function setupLooks(rig, render) {
    const panel = document.querySelector('#wardrobe');
    const form = panel.querySelector('form');
    const toggle = document.querySelector('#toggle');
    const [fabric, skin] = palettes.map(palette => addPalette(form, palette));
    const defaults = rig.sport.map(mat => mat.clone());
    let current;
    function update() {
        const cut = form.elements.cut.value;
        rig.apply(current, cut);
        rig.skin.setValues(skin());
        const finish = fabric();
        if (cut === 'wine') {
            const [main, binding] = rig.suit.material;
            main.setValues(finish);
            binding.setValues(finish);
            binding.color.multiplyScalar(.6);
            binding.roughness += .07;
        } else {
            rig.sport.forEach((mat, i) => {
                if (form.elements.fabric.value === '0') mat.copy(defaults[i]);
                else {
                    mat.setValues(finish);
                    if (i) mat.color.multiplyScalar(.55);
                }
            });
        }
        render();
    }

    // The first swatch selects the original finish for each cut.
    const first = form.elements.fabric[0];
    function refresh() {
        const sport = form.elements.cut.value === 'sport';
        const preset = palettes[0].finishes[0];
        preset[0] = sport ? 'Petrol · Sport' : 'Weinrot · Metallic';
        preset[1] = sport ? '#2d7376' : '#941639';
        first.parentElement.style.setProperty('--color',preset[1]);
        first.parentElement.title = preset[0];
        first.setAttribute('aria-label',preset[0]);
        update();
    }
    form.addEventListener('change', refresh);
    form.addEventListener('reset', () => requestAnimationFrame(refresh));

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
    return pose => {
        current = pose;
        refresh();
    };
}
