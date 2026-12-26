const $=s=>document.querySelector(s);const {renderer,chain,tr,rx,ry,rz,sz,colors}=ORVE;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const hero=$('.hero'),h=renderer($('#hero3d')),d=renderer($('#design3d')),s=renderer($('#shop3d'));
const start=performance.now();let theme='Pearl',current=colors.Pearl.slice();
const rng=(a,b)=>a+Math.random()*(b-a),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
let rain=Array.from({length:innerWidth<700?26:42},(_,i)=>({x:rng(-1.10,1.10),delay:rng(-.8,.85),z:i%2?rng(2,5.4):rng(-6.3,-1.7),scale:i%2?rng(.32,.54):rng(.48,.8),spin:rng(-2.2,2.2),tilt:rng(-2,2),hand:i%2?1:-1,speed:rng(1.35,1.95)}));
let active={hero:true,design:false,shop:false,orbit:false};const io=new IntersectionObserver(entries=>entries.forEach(e=>active[e.target.dataset.scene]=e.isIntersecting),{rootMargin:'100px'});
for(const [el,id] of [[hero,'hero'],[$('.design-stage'),'design'],[$('.shop-visual'),'shop'],[$('#orbitStage'),'orbit']]){el.dataset.scene=id;io.observe(el);}
const cards=[['Night Drive','ORVÉ Sessions','#147e80'],['Afterglow','Mira North','#ff633d'],['Pulse','Low Frequency','#2fd6bd'],['Velvet','Noa Wave','#ddfb62'],['Halo','Ocean Signals','#87cbbb'],['Moonlight','Aiko Lane','#ff9258'],['Gravity','Sonic Atlas','#ef3f30'],['Daybreak','Studio 08','#e1f7ee'],['Horizon','Nox Vale','#1f7b83'],['Overtone','Elio','#f4be75'],['Solstice','Mira North','#ff633d'],['Ambient Air','ORVÉ Sessions','#ddfb62']];
const stage=$('#orbitStage');
const cardEls=cards.map(([name,artist,c],i)=>{let e=document.createElement('div');e.className='music-card';e.setAttribute('tabindex','0');e.setAttribute('role','group');e.setAttribute('aria-label',artist+' — '+name);e.style.setProperty('--tone',c);e.style.setProperty('--progress',(25+i*5)+'%');e.style.setProperty('--cover-angle',(i*43)+'deg');e.innerHTML='<div class="album"><span></span></div><div class="music-info"><b>'+artist+'</b><small>'+name+'</small></div><div class="track"><i></i></div><div class="sound-icon">♪</div>';$('#orbitCards').append(e);return e;});
let mouse=0,orbitAngle=0,orbitTilt=0,orbitGesture=null,prev=performance.now(),lastDraw=0;
const cardState=cardEls.map(()=>({x:0,y:0,phase:0,drag:null}));
const ringFor=i=>Math.floor(i/4),direction=i=>ringFor(i)===1?-1:1,basePhase=i=>i%4*Math.PI/2+ringFor(i)*.8;
function angleFor(i){const c=cardState[i];return c.drag?c.drag.angle:direction(i)*orbitAngle+basePhase(i)+c.phase;}
cardEls.forEach((card,i)=>{
  const c=cardState[i];
  card.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;e.stopPropagation();e.preventDefault();c.drag={id:e.pointerId,x:e.clientX,y:e.clientY,angle:angleFor(i)};card.setPointerCapture(e.pointerId);card.classList.add('card-grabbed');});
  card.addEventListener('pointermove',e=>{if(!c.drag||c.drag.id!==e.pointerId)return;const w=stage.clientWidth,h=stage.clientHeight;c.x=clamp(c.x+(e.clientX-c.drag.x)/w,-.32,.32);c.y=clamp(c.y+(e.clientY-c.drag.y)/h,-.30,.30);c.drag.x=e.clientX;c.drag.y=e.clientY;});
  function release(e){if(!c.drag||c.drag.id!==e.pointerId)return;c.phase=c.drag.angle-direction(i)*orbitAngle-basePhase(i);c.drag=null;card.classList.remove('card-grabbed');}
  card.addEventListener('pointerup',release);card.addEventListener('pointercancel',release);card.addEventListener('lostpointercapture',release);
  card.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;e.preventDefault();if(e.key==='Home'){c.x=c.y=c.phase=0;return;}if(e.key==='ArrowLeft')c.x=clamp(c.x-.025,-.32,.32);if(e.key==='ArrowRight')c.x=clamp(c.x+.025,-.32,.32);if(e.key==='ArrowUp')c.y=clamp(c.y-.025,-.30,.30);if(e.key==='ArrowDown')c.y=clamp(c.y+.025,-.30,.30);});
});
stage.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;if(e.target.closest('.music-card'))return;orbitGesture={id:e.pointerId,x:e.clientX,y:e.clientY};stage.setPointerCapture(e.pointerId);stage.classList.add('orbit-grabbed');});
stage.addEventListener('pointermove',e=>{const b=stage.getBoundingClientRect();mouse=(e.clientX-b.left)/b.width-.5;if(!orbitGesture||orbitGesture.id!==e.pointerId)return;orbitAngle+=(e.clientX-orbitGesture.x)*.011;orbitTilt=clamp(orbitTilt+(e.clientY-orbitGesture.y)/stage.clientHeight,-.17,.17);orbitGesture.x=e.clientX;orbitGesture.y=e.clientY;});
function releaseOrbit(e){if(orbitGesture&&orbitGesture.id===e.pointerId){orbitGesture=null;stage.classList.remove('orbit-grabbed');}}stage.addEventListener('pointerup',releaseOrbit);stage.addEventListener('pointercancel',releaseOrbit);stage.addEventListener('lostpointercapture',releaseOrbit);stage.addEventListener('pointerleave',()=>mouse=0);
function makeTurntable(canvas,baseYaw,basePitch,auto){
  const state={yaw:baseYaw,pitch:basePitch,zoom:1,manual:!auto,drag:false,points:new Map(),pinch:0};
  state.setZoom=v=>{state.zoom=clamp(v,.72,1.58);state.manual=true;};state.reset=()=>{state.yaw=baseYaw;state.pitch=basePitch;state.zoom=1;state.manual=!auto;};
  canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;state.manual=true;state.drag=true;state.points.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging');if(state.points.size===2){const ps=[...state.points.values()];state.pinch=Math.hypot(ps[0].x-ps[1].x,ps[0].y-ps[1].y);}});
  canvas.addEventListener('pointermove',e=>{if(!state.points.has(e.pointerId))return;const old=state.points.get(e.pointerId);state.points.set(e.pointerId,{x:e.clientX,y:e.clientY});if(state.points.size===2){const ps=[...state.points.values()],dist=Math.hypot(ps[0].x-ps[1].x,ps[0].y-ps[1].y);if(state.pinch>0)state.setZoom(state.zoom*dist/state.pinch);state.pinch=dist;return;}state.yaw+=(e.clientX-old.x)*.012;state.pitch=clamp(state.pitch+(e.clientY-old.y)*.012,-1.43,1.43);});
  function end(e){state.points.delete(e.pointerId);state.pinch=0;if(!state.points.size){state.drag=false;canvas.classList.remove('dragging');}}
  canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
  canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','=','0'].includes(e.key))return;e.preventDefault();state.manual=true;if(e.key==='ArrowLeft')state.yaw-=.18;if(e.key==='ArrowRight')state.yaw+=.18;if(e.key==='ArrowUp')state.pitch=clamp(state.pitch-.18,-1.43,1.43);if(e.key==='ArrowDown')state.pitch=clamp(state.pitch+.18,-1.43,1.43);if(e.key==='+'||e.key==='=')state.setZoom(state.zoom+.12);if(e.key==='-')state.setZoom(state.zoom-.12);if(e.key==='0')state.reset();});
  return state;
}
const shop=makeTurntable($('#shop3d'),-.28,.10,true),design=makeTurntable($('#design3d'),-.20,.03,false);
let view='pair';const viewBtns=[...document.querySelectorAll('[data-view]')];
function setView(v){view=v;shop.manual=true;shop.zoom=1;viewBtns.forEach(b=>{b.classList.toggle('selected',b.dataset.view===v);b.setAttribute('aria-pressed',String(b.dataset.view===v));});}
viewBtns.forEach(b=>b.onclick=()=>setView(b.dataset.view));
$('#zoomOut').onclick=()=>shop.setZoom(shop.zoom-.15);$('#zoomIn').onclick=()=>shop.setZoom(shop.zoom+.15);
$('#reset3d').onclick=()=>{shop.reset();setView('pair');shop.manual=false;};
$('#designZoomOut').onclick=()=>design.setZoom(design.zoom-.15);$('#designZoomIn').onclick=()=>design.setZoom(design.zoom+.15);$('#designReset').onclick=()=>design.reset();
const calloutAnchors=[[-.84,3.06,1.6],[1.55,2.15,.36],[-1.28,-.35,.61],[2,3.63,1.5]];
const annotations=[...document.querySelectorAll('.design-stage .annotation')];
function designLines(m){if(!d.project)return;const base=chain(m,rx(.08),sz(.54,.54,.54)),st=$('.design-stage').getBoundingClientRect();annotations.forEach((el,i)=>{const a=el.getBoundingClientRect(),line=el.querySelector('i'),isLeft=i%2===0,origin={x:(isLeft?a.right:a.left)-st.left,y:a.top-st.top+a.height*.5};const p=d.project(base,calloutAnchors[i]),dx=p.x-origin.x,dy=p.y-origin.y;line.style.left=isLeft?'100%':'0';line.style.right='auto';line.style.width=Math.max(0,Math.hypot(dx,dy))+'px';line.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';line.style.opacity=p.visible?.83:0;});}
function frame(now){
 if(document.hidden){requestAnimationFrame(frame);return;}if(now-lastDraw<31){requestAnimationFrame(frame);return;}lastDraw=now;let dt=Math.min(.05,(now-prev)/1000);prev=now;const time=now/1000,elapsed=(now-start)/1000;
 if(h&&active.hero){h.begin(3.9);const w=h.span*h.aspect,mobile=innerWidth<700,xx=mobile?0:w*.46,yy=mobile?1.37:.20,k=mobile?1.12:1.42,bob=reduce?0:Math.sin(time*1.4)*.11;
   h.bud(chain(tr(xx-.82*k,yy+.20+bob,.15),ry(-.38+Math.sin(time*.6)*.18),rz(-.36),sz(k,k,k)),colors.Pearl,-1);
   h.bud(chain(tr(xx+.75*k,yy+.46-bob,-.13),ry(.53+Math.sin(time*.6)*.18),rz(.32),sz(k,k,k)),colors.Pearl,1);
   if(!reduce&&elapsed<4.7)rain.forEach(o=>{const u=(elapsed-o.delay)*o.speed;if(u<0)return;const y=5.8-u*3.1;if(y<-7.5)return;const x=o.x*w;h.bud(chain(tr(x,y,o.z),ry(o.spin*u+o.tilt),rz(o.tilt+u*o.spin*.7),rx(o.spin*u*.5),sz(o.scale,o.scale,o.scale)),colors.Pearl,o.hand);});
 }
 if(d&&active.design){d.begin(innerWidth<700?4.6:4.15);const k=1.35*design.zoom,m=chain(tr(0,-.12,0),rx(design.pitch),ry(design.yaw),sz(k,k,k));d.product(m,colors.Pearl,1,0);designLines(m);}
 if(s&&active.shop){s.begin(innerWidth<700?3.5:3.05);current=current.map((v,i)=>v+(colors[theme][i]-v)*Math.min(1,dt*8));if(!shop.manual&&!reduce)shop.yaw+=dt*.21;const mult=shop.zoom*(view==='case'?1.25:view==='pair'?1.56:2.05);s.pair(chain(tr(0,.15,0),rx(shop.pitch),ry(shop.yaw),sz(mult,mult,mult)),current,view);}
 if(active.orbit){if(!reduce&&!orbitGesture)orbitAngle+=dt*.29;const w=stage.clientWidth,hgt=stage.clientHeight,rad=Math.min(w*.33,370);cardEls.forEach((card,i)=>{const c=cardState[i],ring=ringFor(i),a=angleFor(i),z=Math.cos(a),rawX=Math.sin(a)*rad+c.x*w,rawY=(ring-1)*hgt*.23+z*hgt*.072+(orbitTilt+c.y)*hgt,scale=.65+(z+1)*.245,twist=Math.sin(a)*62+mouse*9,x=clamp(rawX,-w*.44,w*.44),y=clamp(rawY,-hgt*.38,hgt*.38);card.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) rotateY('+(c.drag?twist*.25:twist)+'deg) rotateZ('+(-Math.sin(a)*6)+'deg) scale('+scale+')';card.style.zIndex=String(c.drag?9:z<0?2:5);card.style.opacity=c.drag?1:z<0?.65:1;});}
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

let qty=1;const updateQty=()=>$('#qty').textContent=qty;$('#minus').onclick=()=>{qty=Math.max(1,qty-1);updateQty()};$('#plus').onclick=()=>{qty=Math.min(9,qty+1);updateQty()};
document.querySelectorAll('.swatch').forEach(b=>b.onclick=()=>{theme=b.dataset.color;document.querySelectorAll('.swatch').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});$('#colorName').textContent=theme;$('#colorVisual').textContent=theme;});
let cart={};try{cart=JSON.parse(localStorage.getItem('orve-thermal-cart')||'{}')||{}}catch{}
const euro=n=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(n);
function renderCart(){let box=$('#cartItems');box.replaceChildren();let total=0;Object.entries(cart).forEach(([name,n])=>{if(!colors[name]||!Number.isInteger(n)||n<=0)return;total+=n;let item=document.createElement('div');item.className='cart-item';let sw=document.querySelector('[data-color="'+name+'"]').style.getPropertyValue('--sw');item.innerHTML='<span class="dot" style="--sw:'+sw+'"></span><div><b>ORVÉ Air · '+name+'</b><small>'+n+' × '+euro(149)+'</small></div><b>'+euro(n*149)+'</b><button aria-label="Rimuovi '+name+'">×</button>';item.querySelector('button').onclick=()=>{delete cart[name];renderCart()};box.append(item);});if(!total)box.innerHTML='<p class="empty">Il tuo carrello è vuoto.</p>';$('#count').textContent=total;$('#total').textContent=euro(total*149);$('#checkout').disabled=!total;try{localStorage.setItem('orve-thermal-cart',JSON.stringify(cart))}catch{}}
function drawer(show){$('#cart').classList.toggle('open',show);$('#veil').classList.toggle('open',show);$('#cart').setAttribute('aria-hidden',String(!show));if(show)$('#close').focus();}
$('#bag').onclick=()=>drawer(true);$('#close').onclick=()=>drawer(false);$('#veil').onclick=()=>drawer(false);document.addEventListener('keydown',e=>{if(e.key==='Escape')drawer(false)});
$('#add').onclick=()=>{cart[theme]=(cart[theme]||0)+qty;renderCart();drawer(true);};$('#checkout').onclick=()=>$('#checkoutInfo').textContent='Questo è un sito demo: il checkout non effettua ordini o addebiti.';renderCart();drawer(false);

