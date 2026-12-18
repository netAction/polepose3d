// Farbe in sRGB, Rauheit, Metallanteil. Die erste Wahl ist jeweils der Startwert.
import { poseForFootwear } from '../../data/poses.js?v=gallery-r3b';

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
        name: 'shoes', label: 'Lackfarbe',
        finishes: [
            ['Schwarz','#16121b'],['Bordeaux','#741332'],['Kirschrot','#c11830'],
            ['Champagner','#d0a675'],['Perlmutt','#e9e6f4'],['Nachtblau','#193b69']
        ]
    },
    {
        name: 'skin', label: 'Hautton',
        finishes: [
            ['Sand', '#deb698', .63, 0],
            ['Porzellan', '#f4d2c1', .65, 0],
            ['Beige', '#e2af8d', .65, 0],
            ['Karamell', '#ba8058', .65, 0],
            ['Kastanie', '#885037', .65, 0],
            ['Espresso', '#523126', .65, 0]
        ]
    },
    {
        name: 'iris', label:'Augen',
        finishes: [
            ['Haselnuss','#88603c'],['Dunkelbraun','#4c3021'],['Oliv','#8f9555'],
            ['Seegrün','#4b967f'],['Blau','#507cac'],['Silbergrau','#8296aa']
        ]
    },
    {
        name:'hair', label:'Dutt', switchName:'bunOn',
        finishes: [
            ['Mokka','#39201b'],['Schwarzbraun','#1b1416'],['Kastanienbraun','#693729'],
            ['Kupfer','#a54821'],['Honigblond','#c49354'],['Platin','#ead7bd']
        ]
    }
];

function addPalette(form, {name, label, finishes, switchName}) {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    const current = document.createElement('output');
    if (switchName) {
        const check=document.createElement('input');
        check.name=switchName;
        check.type='checkbox';
        check.defaultChecked=true;
        const toggle=document.createElement('label');
        toggle.append(check,label);
        legend.append(toggle,current);
    } else legend.append(label,current);
    const row = document.createElement('div');
    row.className = 'swatches';
    group.append(legend, row);
    const container=form.querySelector('#finishes');
    const before=name==='fabric'?'.footwear':['shoes','skin'].includes(name)?'.styles:not(.footwear)':null;
    container.insertBefore(group,before?container.querySelector(before):null);

    for (const [i, [title, color, roughness=.48]] of finishes.entries()) {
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
        const [title, color, roughness=.48, metalness=0] = finishes[form.elements[name].value];
        group.hidden=name==='shoes' && form.elements.footwear.value==='bare';
        const visible=(!switchName || form.elements[switchName].checked) &&
            (name!=='iris' || form.elements.styleLevel.value!=='0');
        current.value = visible ? title : name==='iris'?'Einfarbig':'Ohne';
        row.hidden=!visible;
        return { color, roughness, metalness };
    };
}

export function setupLooks(rig, {heels,bun,portrait}, render) {
    const panel = document.querySelector('#wardrobe');
    const form = panel.querySelector('form');
    const toggle = document.querySelector('#toggle');
    const [fabric, shoes, skin, iris, hair] = palettes.map(palette => addPalette(form, palette));
    let current;
    function update() {
        const cut = form.elements.cut.value;
        heels.release();
        const style=form.elements.footwear.value;
        const pose=poseForFootwear(current,style);
        rig.apply(pose, cut);
        rig.skin.setValues(skin());
        const hairColor=hair().color;
        bun.root.visible=form.elements.bunOn.checked;
        bun.setColor(hairColor);
        portrait(Number(form.elements.styleLevel.value),iris().color,hairColor);
        heels.update(pose,style!=='bare',shoes().color,style);
        const finish = fabric();
        if (rig.outfit) {
            rig.outfit.material.setValues(finish);
        } else if (cut === 'wine') {
            const [main, binding] = rig.suit.material;
            main.setValues(finish);
            binding.setValues(finish);
            binding.color.multiplyScalar(.6);
            binding.roughness += .07;
        }
        render();
    }

    // The first swatch selects the original finish for each cut.
    const first = form.elements.fabric[0];
    function refresh() {
        const preset = {
            wine:['Weinrot · Metallic','#941639',.32,.26],
            nova:['Lila · Sticky','#56416f',.48,.06],
            gigi:['Schwarz · Mesh','#17151d',.65,0],
            imogen:['Schwarz · Strass','#10151c',.48,.07]
        }[form.elements.cut.value];
        palettes[0].finishes[0]=preset;
        first.parentElement.style.setProperty('--shine',(18+preset[2]*70)+'%');
        first.parentElement.style.setProperty('--light','rgb(255 255 255 / '+(.9-preset[2])+')');
        first.parentElement.style.setProperty('--color',preset[1]);
        first.parentElement.title = preset[0];
        first.setAttribute('aria-label',preset[0]);
        update();
    }
    form.addEventListener('change', event => {
        if (!['world','backdrop','light'].includes(event.target.name)) refresh();
    });
    form.addEventListener('reset', () => requestAnimationFrame(refresh));

    function openPanel(open) {
        panel.parentElement.classList.toggle('open', open);
        panel.inert = !open;
        toggle.setAttribute('aria-expanded', String(open));
        if (open) panel.querySelector('#close').focus({preventScroll:true});
        else toggle.focus();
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
