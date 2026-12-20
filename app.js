'use strict';
const EMAIL = 'rashmirsharma2007@gmail.com';
const $=s=>document.querySelector(s);
const html=document.documentElement, shell=$('#shell'),stage=$('#stage'),section=$('#jacket');
const handle=$('#pull'),inside=$('#inside');
const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
const ease=t=>t*t*(3-2*t);
for(const selector of ['#email','#emailStud']) $(selector).href='mailto:'+EMAIL;
$('#email').textContent=EMAIL;

// Previews of the actual interfaces sit behind links to their repositories.
const previewSizer=new ResizeObserver(entries=>{
  for(const e of entries){
    const f=e.target.querySelector('iframe');
    if(f) f.style.setProperty('--fit',e.contentRect.width/Number(f.width));
  }
});
document.querySelectorAll('.screen').forEach(el=>previewSizer.observe(el));
let rig=null,ready=false,drag=null,touched=false,auto=null;
let w,h,span,size,p=0,frame=0,last=0,previousY=window.scrollY;
let lx=0,ly=0,tx=0,ty=0,tug=0,angle=0,spin=0,lastP=0,dirty=true;
let tagsVisible=false;
const tags=Array.from(document.querySelectorAll('.tag'),(node,i)=>({
  node,i,tilt:0,velocity:0,rest:0
}));
function requestFrame(){
  if(!frame) frame=requestAnimationFrame(update);
}
function interact(){
  touched=true;auto=null;
  if(tug){tug=0;dirty=true;requestFrame()}
}
function go(y,ms,next){
  interact();
  if(motion.matches||Math.abs(scrollY-y)<2){
    window.scrollTo(0,y);requestFrame();next?.();return;
  }
  auto={from:scrollY,to:y,at:performance.now(),ms,next};
  requestFrame();
}
function openJacket(){
  if(ready) go(span,clamp((1-p)*1070,400,850),()=>inside.querySelector('a').focus({preventScroll:true,focusVisible:false}));
}
for(const a of document.querySelectorAll('a[href^="#"]')){
  a.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey) return;
    e.preventDefault();
    const dest=$(a.hash);
    const y=dest===html?0:Math.min(dest.getBoundingClientRect().top+scrollY,html.scrollHeight-innerHeight);
    go(y,clamp(390+Math.abs(y-scrollY)*.17,500,1160),()=>{
      if(dest!==html){
        dest.tabIndex=-1;dest.focus({preventScroll:true});dest.removeAttribute('tabindex');
      }
      history.replaceState(null,'',a.hash);
    });
  });
}
for(const action of ['wheel','pointerdown','keydown','touchstart']){
  window.addEventListener(action,interact,{passive:true,capture:true});
}
window.addEventListener('pointermove',e=>{
  if(!ready||motion.matches||p>=1||e.pointerType==='touch') return;
  tx=clamp(e.clientX/w*2-1,-1,1);
  ty=clamp(1-2*e.clientY/h,-1,1);
  requestFrame();
},{passive:true});
window.addEventListener('scroll',()=>{
  if(scrollY>0) touched=true;
  requestFrame();
},{passive:true});
window.addEventListener('pageshow',requestFrame);
const swingObserver=new IntersectionObserver(([entry])=>{
  tagsVisible=entry.isIntersecting;requestFrame();
},{rootMargin:'160px'});
swingObserver.observe($('.rack'));
for(const tag of tags) tag.node.addEventListener('pointerenter',e=>{
  if(motion.matches||e.pointerType==='touch') return;
  tag.velocity+=(e.clientX<tag.node.getBoundingClientRect().left+tag.node.clientWidth*.5?1:-1)*38;
  requestFrame();
});
function sway(dt,travel) {
  let active=false;
  for(const tag of tags){
    if(motion.matches||!tagsVisible){
      if(tag.tilt||tag.velocity) tag.node.style.removeProperty('--swing');
      tag.tilt=tag.velocity=0;
      continue;
    }
    const sign=tag.i%2?-1:1;
    tag.velocity+=sign*clamp(travel,-80,80)*.088;
    tag.velocity+=(-tag.tilt*(51+tag.i*12)-tag.velocity*5.1)*dt;
    tag.tilt=clamp(tag.tilt+dt*tag.velocity,-6,6);
    if(Math.abs(tag.tilt)+Math.abs(tag.velocity)<.025) tag.tilt=tag.velocity=0;
    else active=true;
    tag.node.style.setProperty('--swing',tag.tilt.toFixed(3)+'deg');
  }
  return active;
}
handle.addEventListener('pointerdown',e=>{
  if(!ready||drag||!e.isPrimary||e.button!==0) return;
  e.preventDefault();
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:p,side:0,distance:0};
  handle.setPointerCapture(e.pointerId);
  window.scrollTo(0,span*p);
  requestFrame();
});
function follow(e){
  if(!drag||e.pointerId!==drag.id) return;
  const dy=e.clientY-drag.y;
  drag.distance=Math.max(drag.distance,Math.hypot(dy,e.clientX-drag.x));
  drag.side=clamp((e.clientX-drag.x)/(190*size),-.68,.68);
  p=clamp(drag.start+.7*dy/h,0,.7);
  window.scrollTo(0,p*span);
  dirty=true;requestFrame();
}
handle.addEventListener('pointermove',follow);
function release(e){
  if(!drag||e.pointerId!==drag.id) return;
  if(e.type==='pointerup') follow(e);
  const click=drag.distance<5,success=p/.7>.42;
  drag=null;
  if(handle.hasPointerCapture(e.pointerId)) handle.releasePointerCapture(e.pointerId);
  if(e.type==='pointerup'&&(click||success)) openJacket();
  requestFrame();
}
['pointerup','pointercancel','lostpointercapture'].forEach(ev=>handle.addEventListener(ev,release));
handle.addEventListener('click',e=>{if(e.detail===0) openJacket()});
function resize(){
  if(!rig) return;
  w=stage.clientWidth;h=stage.clientHeight;
  span=section.offsetHeight-h;
  size=rig.resize(w,h);
  handle.style.width=Math.max(54,76*size)+'px';
  handle.style.height=(275*size)+'px';
  p=lastP=clamp(scrollY/span);dirty=true;requestFrame();
}
function fallback(err){
  if(err) console.warn('Showing the lining directly.',err);
  ready=false;rig=null;
  html.classList.remove('boot','zippable');
  shell.hidden=handle.hidden=true;
  inside.inert=false;inside.style.removeProperty('--scale');
}
function update(time){
  frame=0;
  const dt=clamp((time-last)*.001,.001,.04);
  last=time;
  if(auto){
    const q=clamp((time-auto.at)/auto.ms);
    window.scrollTo(0,auto.from+(auto.to-auto.from)*ease(q));
    if(q===1){const next=auto.next;auto=null;next?.()}
  }
  const y=window.scrollY,delta=y-previousY;
  previousY=y;
  let animate=sway(dt,delta)||!!auto;
  if(ready){
    const target=clamp(y/span),reduce=motion.matches;
    if(!drag){
      if(reduce||auto||Math.abs(target-p)<.00035||y>=span+.1*h) p=target;
      else p+=(target-p)*(1-Math.exp(-dt*24));
    }
    if(target!==p&&!drag) animate=true;
    if(p>=1){
      shell.hidden=true;handle.hidden=true;inside.inert=false;
      inside.style.setProperty('--scale','1');
      spin=angle=0;dirty=true;
    }else{
      shell.hidden=false;
      inside.inert=p<.97;
      const speed=clamp((p-lastP)/dt,-2,2),rest=-.075;
      const prevA=angle,prevX=lx,prevL=ly;
      if(reduce){
        lx=ly=angle=spin=tug=0;
      }else{
        const lightEase=1-Math.exp(-dt*8);
        lx+=(tx-lx)*lightEase;ly+=(ty-ly)*lightEase;
        if(Math.abs(lx-tx)<.003) lx=tx;
        if(Math.abs(ly-ty)<.003) ly=ty;
        if(drag){angle=drag.side;spin=0}
        else{
          spin+=((rest-angle)*63-6.9*spin+speed*7.5)*dt;
          angle=clamp(angle+dt*spin,-.64,.64);
          if(Math.abs(rest-angle)+Math.abs(spin)<.002){angle=rest;spin=0}
        }
        animate=animate||lx!==tx||ly!==ty||(!drag&&angle!==rest);
      }
      let shift=0;
      if(tug){
        const f=clamp((time-tug)/660);
        if(f>=1||touched||reduce)tug=0;
        else{shift=Math.sin(f*Math.PI)**2*19*size;animate=true}
        dirty=true;
      }
      if(dirty||p!==lastP||prevA!==angle||lx!==prevX||ly!==prevL){
        const zip=h*(.2+Math.min(1,p/.7))+shift;
        const out=.64*w*ease(clamp((p-.7)/.3));
        inside.style.setProperty('--scale',.93+.07*ease(p));
        handle.hidden=!drag&&zip>=h+34*size;
        handle.style.transform='translate(-50%,'+(zip-46*size)+'px) rotate('+(-angle)+'rad)';
        try{rig.draw(zip,out,angle,lx,ly)}
        catch(e){fallback(e)}
        dirty=false;
      }
    }
    lastP=p;
  }
  if(animate) requestFrame();
}
motion.addEventListener('change',()=>{dirty=true;requestFrame()});
shell.addEventListener('webglcontextlost',()=>fallback());
(async()=>{
  try{
    if(!window.THREE) return fallback();
    await document.fonts.load('900 24px Archivo').catch(()=>{});
    rig=await createJacket(shell);
    if(!rig) return fallback();
    html.classList.add('zippable');html.classList.remove('boot');
    ready=true;inside.inert=true;angle=motion.matches?0:-.075;resize();
    new ResizeObserver(resize).observe(stage);
    setTimeout(()=>{
      if(ready&&!touched&&!motion.matches&&scrollY===0){
        tug=performance.now();requestFrame();
      }
    },1500);
  }catch(err){fallback(err)}
})();
