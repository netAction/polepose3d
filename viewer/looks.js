// sRGB color, roughness, metalness.
import { poseForFootwear } from '../data/poses.js';

const palettes = [
    {
        name: 'fabric', label: 'Fabric',
        finishes: [
            ['Wine · Metallic', '#941639', .32, .26],
            ['Black · Matte', '#171820', .84, 0],
            ['Pearl · Satin', '#f4e9dc', .42, .12],
            ['Emerald · Gloss', '#07937e', .22, .18],
            ['Sapphire · Metallic', '#415acc', .33, .36],
            ['Lilac · Satin', '#c093ec', .48, .09]
        ]
    },
    {
        name: 'shoes', label: 'Shoe color',
        finishes: [
            ['Black','#16121b'],['Bordeaux','#741332'],['Cherry red','#c11830'],
            ['Champagne','#d0a675'],['Mother of pearl','#e9e6f4'],['Midnight blue','#193b69']
        ]
    },
    {
        name: 'skin', label: 'Skin tone',
        finishes: [
            ['Sand', '#deb698', .63, 0],
            ['Porcelain', '#f4d2c1', .65, 0],
            ['Beige', '#e2af8d', .65, 0],
            ['Caramel', '#ba8058', .65, 0],
            ['Chestnut', '#885037', .65, 0],
            ['Espresso', '#523126', .65, 0]
        ]
    },
    {
        name: 'iris', label:'Eyes',
        finishes: [
            ['Hazel','#88603c'],['Dark brown','#4c3021'],['Olive','#8f9555'],
            ['Sea green','#4b967f'],['Blue','#507cac'],['Silver gray','#8296aa']
        ]
    },
    {
        name:'hair', label:'Hair color',
        finishes: [
            ['Mocha','#39201b'],['Dark brown','#1b1416'],['Chestnut brown','#693729'],
            ['Copper','#a54821'],['Honey blonde','#c49354'],['Platinum','#ead7bd']
        ]
    }
];

function addPalette(form, {name, label, finishes}) {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    const current = document.createElement('output');
    legend.append(label,current);
    const row = document.createElement('div');
    row.className = 'swatches';
    group.append(legend, row);
    const container=form.querySelector('#finishes');
    const before=name==='fabric'?'.footwear':['shoes','skin'].includes(name)?'.styles:not(.footwear)':name==='iris'?'.hairstyle':'.jewelry';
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
        input.defaultChecked = i === (name==='hair' ? 4 : 0);
        input.setAttribute('aria-label', title);
        swatch.append(input);
        row.append(swatch);
    }
    return () => {
        const [title, color, roughness=.48, metalness=0] = finishes[form.elements[name].value];
        group.hidden=(name==='shoes' && form.elements.footwear.value==='bare') ||
            (name==='hair' && form.elements.hairstyle.value==='none');
        row.hidden=name==='iris' && form.elements.styleLevel.value==='0';
        current.value = row.hidden ? 'Solid' : title;
        return { color, roughness, metalness };
    };
}

export function setupLooks(rig, {heels,hairstyles,portrait,jewelry}, render) {
    const panel = document.querySelector('#wardrobe');
    const form = panel.querySelector('form');
    const toggle = document.querySelector('#toggle');
    const [fabric, shoes, skin, iris, hair] = palettes.map(palette => addPalette(form, palette));
    let current;
    function applyLook(source) {
        const cut = form.elements.cut.value;
        heels.release();
        const style=form.elements.footwear.value;
        const pose=poseForFootwear(source,style);
        rig.apply(pose, cut);
        rig.skin.setValues(skin());
        const hairColor=hair().color;
        hairstyles.setColor(hairColor);
        portrait(Number(form.elements.styleLevel.value),iris().color,hairColor);
        heels.update(pose,style!=='bare',shoes().color,style);
        hairstyles.style(form.elements.hairstyle.value,pose.frame+':'+style);
        jewelry(form.elements.earrings.value,form.elements.choker.checked);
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
    }

    // The first swatch selects the original finish for each cut.
    const first = form.elements.fabric[0];
    function refresh() {
        const preset = {
            wine:['Wine · Metallic','#941639',.32,.26],
            nova:['Purple · Sticky','#56416f',.48,.06],
            gigi:['Black · Mesh','#17151d',.65,0],
            imogen:['Black · Rhinestones','#10151c',.48,.07]
        }[form.elements.cut.value];
        palettes[0].finishes[0]=preset;
        first.parentElement.style.setProperty('--shine',(18+preset[2]*70)+'%');
        first.parentElement.style.setProperty('--light','rgb(255 255 255 / '+(.9-preset[2])+')');
        first.parentElement.style.setProperty('--color',preset[1]);
        first.parentElement.title = preset[0];
        first.setAttribute('aria-label',preset[0]);
        applyLook(current);
        render();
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
    return {preview:applyLook, show(pose) {
        current=pose;
        refresh();
    }};
}
