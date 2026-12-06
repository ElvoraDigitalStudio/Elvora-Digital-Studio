(()=>{'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],languages=['en','fr','de','es','pt'],normalize=s=>s.trim().replace(/[’‘]/g,"'").replace(/\s+/g,' '),dict=window.ELISE_TRANSLATIONS||{};
Object.assign(dict,{
  'Anteprima fotografica':['Photo preview','Aperçu photo','Fotovorschau','Vista previa de foto','Pré-visualização da foto'],
  'Clicca fuori o scorri per chiudere':['Click outside or scroll to close','Cliquez ailleurs ou faites défiler pour fermer','Außerhalb klicken oder scrollen zum Schließen','Pulsa fuera o desplázate para cerrar','Clique fora ou desloque para fechar'],
  'Trascina per ruotare · clicca per esplorare':['Drag to rotate · click to explore','Glissez pour tourner · cliquez pour explorer','Ziehen zum Drehen · klicken zum Entdecken','Arrastra para girar · pulsa para explorar','Arraste para rodar · clique para explorar'],
  'Caricamento ambiente…':['Loading scene…','Chargement de la scène…','Szene wird geladen…','Cargando escena…','A carregar o ambiente…'],
  'Menu principale':['Main menu','Menu principal','Hauptmenü','Menú principal','Menu principal'],
  'Carosello fotografico interattivo degli ambienti':['Interactive room photo carousel','Carrousel interactif des espaces','Interaktives Fotokarussell der Räume','Carrusel interactivo de fotos','Carrossel interativo de fotografias'],
  'Foto precedente':['Previous photo','Photo précédente','Vorheriges Foto','Foto anterior','Foto anterior'],
  'Foto successiva':['Next photo','Photo suivante','Nächstes Foto','Foto siguiente','Foto seguinte'],
  'Previous':['Previous','Précédent','Zurück','Anterior','Anterior'],
  'Next':['Next','Suivant','Weiter','Siguiente','Seguinte'],
  'Galleria fotografica tridimensionale':['Three-dimensional photo gallery','Galerie photo tridimensionnelle','Dreidimensionale Fotogalerie','Galería fotográfica tridimensional','Galeria fotográfica tridimensional'],
  'Cartoline: scorri orizzontalmente':['Postcards: scroll horizontally','Cartes postales : défilement horizontal','Postkarten: horizontal scrollen','Postales: desplázate horizontalmente','Postais: desloque horizontalmente'],
  'Cartolina precedente':['Previous postcard','Carte précédente','Vorherige Postkarte','Postal anterior','Postal anterior'],
  'Cartolina successiva':['Next postcard','Carte suivante','Nächste Postkarte','Postal siguiente','Postal seguinte'],
  'Mario Rossi':['Alex Morgan','Camille Martin','Alex Müller','Alex García','Alex Silva'],
  'nome@esempio.it':['name@example.com','nom@exemple.fr','name@beispiel.de','nombre@ejemplo.es','nome@exemplo.pt'],
  'Orario indicativo di arrivo o domande':['Approximate arrival time or questions','Heure d’arrivée approximative ou questions','Ungefähre Ankunftszeit oder Fragen','Hora aproximada de llegada o preguntas','Hora aproximada de chegada ou perguntas'],
  'Chiudi':['Close','Fermer','Schließen','Cerrar','Fechar'],
  'Precedente':['Previous','Précédent','Zurück','Anterior','Anterior'],
  'Successiva':['Next','Suivant','Weiter','Siguiente','Seguinte'],
  'Chiudi informativa':['Close notice','Fermer la notice','Hinweis schließen','Cerrar aviso','Fechar aviso'],
  'Tour virtuale Élise':['Élise virtual tour','Visite virtuelle Élise','Virtuelle Tour Élise','Tour virtual Élise','Visita virtual Élise'],
  'A sinistra':['Left','À gauche','Links','Izquierda','Esquerda'],
  'A destra':['Right','À droite','Rechts','Derecha','Direita'],
  'In alto':['Up','En haut','Nach oben','Arriba','Para cima'],
  'In basso':['Down','En bas','Nach unten','Abajo','Para baixo'],
  'Riduci zoom':['Zoom out','Dézoomer','Verkleinern','Alejar','Reduzir zoom'],
  'Aumenta zoom':['Zoom in','Zoomer','Vergrößern','Acercar','Aumentar zoom'],
  'Anteprima pronta. Nessun dato è stato inviato.':['Preview ready. No data was sent.','Aperçu prêt. Aucune donnée envoyée.','Vorschau bereit. Keine Daten wurden gesendet.','Vista previa lista. No se enviaron datos.','Pré-visualização pronta. Nenhum dado foi enviado.'],
  "Compila date di arrivo/partenza, nome, email e accetta l'informativa privacy.":['Complete arrival and departure dates, name and email, and accept the privacy notice.','Indiquez les dates, le nom et l’e-mail, puis acceptez la notice.','Geben Sie An- und Abreisedatum, Namen und E-Mail an und akzeptieren Sie den Hinweis.','Completa las fechas, nombre y correo, y acepta el aviso de privacidad.','Preencha as datas, nome e e-mail e aceite o aviso de privacidade.'],
  'Visualizzazione di un boutique stay immaginario':['Visualization of an imaginary boutique stay','Visualisation d’un séjour boutique imaginaire','Visualisierung eines imaginären Boutique-Aufenthalts','Visualización de una estancia boutique imaginaria','Visualização de uma estadia boutique imaginária'],
  'Vista dal balcone':['View from the balcony','Vue du balcon','Blick vom Balkon','Vista desde el balcón','Vista da varanda'],
  'Carosello comfort: trascina per scorrere, oppure usa le frecce':['Amenities carousel: drag or use arrow keys','Carrousel des équipements : glissez ou utilisez les flèches','Ausstattungskarussell: ziehen oder Pfeiltasten verwenden','Carrusel de servicios: arrastra o usa las flechas','Carrossel de comodidades: arraste ou use as setas'],
  'Cielo mediterraneo sopra Costiera Amalfitana':['Mediterranean sky above the Amalfi Coast','Ciel méditerranéen sur la côte amalfitaine','Mittelmeerhimmel über der Amalfiküste','Cielo mediterráneo sobre la Costa Amalfitana','Céu mediterrânico sobre a Costa Amalfitana'],
  'Cambia atmosfera giorno o notte':['Change day or night atmosphere','Changer l’ambiance jour ou nuit','Tag- oder Nachtstimmung ändern','Cambiar ambiente de día o noche','Alterar ambiente de dia ou noite'],
  'Giorno / Notte':['Day / Night','Jour / Nuit','Tag / Nacht','Día / Noche','Dia / Noite'],
  'Il tour 360° richiede WebGL. Puoi comunque vedere le fotografie nella galleria.':['The 360° tour needs WebGL. Photos are available in the gallery.','La visite à 360° nécessite WebGL. Les photos sont dans la galerie.','Die 360°-Tour benötigt WebGL. Fotos finden Sie in der Galerie.','El tour 360° requiere WebGL. Las fotos están en la galería.','O tour 360° requer WebGL. As fotografias estão na galeria.'],
  'Trascina per guardarti intorno · usa le frecce per ruotare':['Drag to look around · use arrow keys to rotate','Glissez pour regarder autour · utilisez les flèches','Ziehen zum Umsehen · Pfeiltasten zum Drehen','Arrastra para mirar alrededor · usa las flechas','Arraste para olhar à volta · use as setas'],
  'Una collezione di spazi in pietra naturale, lino e legno. Clicca per entrare nel nostro tour immersivo.':['Natural stone, linen and wood. Click to enter our immersive tour.','Pierre naturelle, lin et bois. Cliquez pour entrer dans notre visite immersive.','Naturstein, Leinen und Holz. Klicken Sie für die immersive Tour.','Piedra natural, lino y madera. Pulsa para entrar en nuestro tour inmersivo.','Pedra natural, linho e madeira. Clique para entrar no nosso tour imersivo.'],
  'Sì, apri una delle quattro scene panoramiche interattive.':['Yes, open one of the four interactive panoramic scenes.','Oui, ouvrez l’une des quatre scènes panoramiques interactives.','Ja, öffnen Sie eine der vier interaktiven Panoramaszenen.','Sí, abre una de las cuatro escenas panorámicas interactivas.','Sim, abra uma das quatro cenas panorâmicas interativas.'],
  'Il modulo è inattivo verso l’esterno: nessun dato viene inviato o salvato. Le immagini e i panorami sono elementi di un concept dimostrativo.':['The form does not transmit or save data. Images and panoramas are part of a demonstration concept.','Le formulaire ne transmet ni ne stocke de données. Images et panoramas font partie d’un concept de démonstration.','Das Formular überträgt und speichert keine Daten. Bilder und Panoramen sind Teil eines Demokonzepts.','El formulario no transmite ni guarda datos. Las imágenes y panoramas forman parte de un concepto demostrativo.','O formulário não transmite nem guarda dados. Imagens e panoramas fazem parte de um conceito demonstrativo.']
});
let current='it',reverse=new Map();
for(const [k,v] of Object.entries(dict)){reverse.set(normalize(k),k);v.forEach(s=>{if(!reverse.has(normalize(s)))reverse.set(normalize(s),k)})}
function translate(s,lang=current){
  if(typeof s!=='string'||!s.trim())return s;
  const raw=normalize(s),key=Object.hasOwn(dict,raw)?raw:reverse.get(raw),idx=languages.indexOf(lang);
  if(key)return idx<0?key:dict[key][idx];
  const guests=raw.match(/^(\d+) (ospit[ei]|guests?|voyageurs?|Gäst(?:e)?|huéspedes?|hóspedes?)$/i);
  if(guests){const n=Number(guests[1]),words={it:['ospite','ospiti'],en:['guest','guests'],fr:['voyageur','voyageurs'],de:['Gast','Gäste'],es:['huésped','huéspedes'],pt:['hóspede','hóspedes']};return n+' '+words[lang][n===1?0:1]}
  return s;
}
window.eliseTranslate=translate;
const saved=new WeakMap(),savedAttrs=new WeakMap();let updating=false;
const attrs=['alt','title','aria-label','placeholder'];
function textNode(n){if(!n.parentElement||n.parentElement.closest('script,style,svg,textarea,[contenteditable],#lang-menu,#current-lang-code,#tour-angle,.coastal-progress'))return;
  const v=n.nodeValue,k=normalize(v);if(!k)return;const previous=saved.get(n);let base=previous&&v===previous.rendered?previous.base:v;const result=translate(base);if(result===base&&!reverse.has(normalize(base)))return;
  const prefix=base.match(/^\s*/)[0],suffix=base.match(/\s*$/)[0],rendered=prefix+result.trim()+suffix;saved.set(n,{base,rendered});if(v!==rendered)n.nodeValue=rendered;
}
function elementAttrs(el){if(el.closest('script,style,svg,#lang-menu'))return;let map=savedAttrs.get(el)||{};for(const key of attrs){const v=el.getAttribute(key);if(!v)continue;let prev=map[key],base=prev&&prev.rendered===v?prev.base:v,rendered=translate(base);map[key]={base,rendered};if(v!==rendered)el.setAttribute(key,rendered)}savedAttrs.set(el,map)}
function apply(root=document.body){if(!root||updating)return;updating=true;try{if(root.nodeType===3){textNode(root);return}if(root.nodeType!==1)return;elementAttrs(root);const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);while(w.nextNode()){let n=w.currentNode;if(n.nodeType===3)textNode(n);else elementAttrs(n)}}finally{updating=false}}
const menu=$('#lang-menu'),button=$('#lang-btn'),names={it:'Italiano',en:'English',fr:'Français',de:'Deutsch',es:'Español',pt:'Português'};
menu.replaceChildren();for(let [code,name] of Object.entries(names)){const b=document.createElement('button');b.type='button';b.className='lang-option w-full px-4 py-2 text-left text-sm flex items-center justify-between hover:bg-sand/50 transition-colors cursor-pointer';b.dataset.lang=code;b.innerHTML='<span><b style="display:inline-block;width:26px;font-size:10px;letter-spacing:.08em">'+code.toUpperCase()+'</b> '+name+'</span><span class="lang-check" '+(code==='it'?'':'hidden')+'>✓</span>';menu.append(b)}
function change(code){if(!Object.hasOwn(names,code))return;current=code;document.documentElement.lang=code;$('#current-lang-code').textContent=code.toUpperCase();$$('.lang-option').forEach(b=>b.querySelector('.lang-check').hidden=b.dataset.lang!==code);apply();menu.classList.add('hidden');button.setAttribute('aria-expanded','false');try{localStorage.setItem('elise-language',code)}catch{}}
button.onclick=()=>{menu.classList.toggle('hidden');button.setAttribute('aria-expanded',String(!menu.classList.contains('hidden')))};$$('.lang-option').forEach(b=>b.onclick=()=>change(b.dataset.lang));document.addEventListener('click',e=>{if(!e.target.closest('#lang-dropdown-wrapper'))menu.classList.add('hidden')});
const drawer=$('#mobile-drawer');$('#mobile-menu-btn').onclick=()=>drawer.classList.toggle('hidden');$$('.mobile-link').forEach(a=>a.onclick=()=>drawer.classList.add('hidden'));
$('#lightbox-modal').addEventListener('click',e=>{if(e.target===$('#lightbox-modal'))$('#lightbox-modal').classList.add('hidden')});document.addEventListener('keydown',e=>{if(e.key==='Escape')$('#lightbox-modal').classList.add('hidden')});
const observer=new MutationObserver(items=>{for(const item of items){if(item.type==='characterData')apply(item.target);else if(item.type==='attributes')elementAttrs(item.target);else item.addedNodes.forEach(n=>apply(n))}});
observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
let initial='it';try{initial=localStorage.getItem('elise-language')||'it'}catch{}
change(initial);
})();
