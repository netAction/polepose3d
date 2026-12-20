import * as THREE from 'three';

// Draw only while open. The live canvas retains its last image while the
// same rig and renderer are used for the offscreen previews.
export function setupGallery(panel,form,names,selected,{renderer,thumbnail,choose,pause}) {
    const trigger=document.querySelector('#pose');
    const look=document.querySelector('#toggle');
    const size=352;
    const pixels=new Uint8Array(size*size*4);
    const image=new ImageData(new Uint8ClampedArray(pixels.buffer),size,size);
    const target=new THREE.WebGLRenderTarget(size,size,{
        colorSpace:THREE.SRGBColorSpace, samples:Math.min(4,renderer.capabilities.maxSamples)
    });
    const tiles=new Map();
    let pending,cacheKey;
    for (const name of names) {
        const button=document.createElement('button');
        const picture=document.createElement('canvas');
        picture.width=picture.height=size;
        picture.setAttribute('aria-hidden','true');
        const label=document.createElement('span');
        label.textContent=name;
        button.append(picture,label);
        button.addEventListener('click',()=>close(name));
        panel.append(button);
        tiles.set(name,{button,picture});
    }

    function mark() {
        trigger.querySelector('span').textContent=selected;
        trigger.setAttribute('aria-label','Choose a pose: '+selected);
        for (const [name,{button}] of tiles) button.setAttribute('aria-pressed',String(name===selected));
    }
    function close(name=selected) {
        if (panel.hidden) return;
        cancelAnimationFrame(pending);
        panel.hidden=true;
        trigger.setAttribute('aria-expanded','false');
        selected=name;
        mark();
        choose(name);
        pause(false);
        trigger.focus({preventScroll:true});
    }
    function open() {
        if (!document.querySelector('#wardrobe').inert) document.querySelector('#close').click();
        const key=new URLSearchParams(new FormData(form)).toString();
        if (cacheKey!==key) {
            for (const tile of tiles.values()) {
                tile.ready=false;
                tile.picture.getContext('2d').clearRect(0,0,size,size);
            }
            cacheKey=key;
        }
        pause(true);
        panel.hidden=false;
        trigger.setAttribute('aria-expanded','true');
        const current=tiles.get(selected).button;
        current.focus({preventScroll:true});
        current.scrollIntoView({block:'nearest'});
        const queue=names.filter(name=>!tiles.get(name).ready);
        function next() {
            const bounds=panel.getBoundingClientRect();
            const visible=queue.findIndex(name=>{
                const rect=tiles.get(name).button.getBoundingClientRect();
                return rect.bottom>bounds.top && rect.top<bounds.bottom;
            });
            const [name]=queue.splice(Math.max(0,visible),1);
            const tile=tiles.get(name);
            try {
                thumbnail(name,target);
                renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
                tile.picture.getContext('2d').putImageData(image,0,0);
                tile.ready=true;
            } catch (error) {
                console.error('Preview failed',name,error);
            }
            if (queue.length) pending=requestAnimationFrame(next);
        }
        if (queue.length) pending=requestAnimationFrame(next);
    }
    trigger.addEventListener('click',()=>panel.hidden ? open() : close());
    look.addEventListener('click',()=>close(),{capture:true});
    document.addEventListener('keydown',event=>{
        if (!panel.hidden && event.key==='Escape') close();
    });
    mark();
    trigger.disabled=false;
}
