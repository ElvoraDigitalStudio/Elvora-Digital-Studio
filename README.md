# ELVORA Digital Studio

## Anteprima

Apri **ELVORA-Anteprima.html** in un browser con WebGL 2. Il file funziona offline e incorpora il logo originale. Il portatile chiuso occupa la prima schermata. Scorrendo, si apre e rivela il logo sul display, la presentazione e uno sfondo fluido. La sezione successiva ospita la medusa 3D. Muovi il puntatore per orientarne il nuoto e tocca la campana o usa il pulsante Falla nuotare per attivare una bracciata. Durante il caricamento o in assenza di WebGL viene mostrato un fotogramma del modello.

## Sorgente

- `dist/index.html` contiene la homepage.
- `dist/style.css` contiene la palette, il layout e gli stili responsive.
- `dist/scenes.js` contiene le scene Three.js.
- `dist/ocean.js` carica la medusa di Blender e gestisce i materiali, la luce subacquea e la risposta al puntatore.
- `dist/experiences.js` contiene le cinque scene Three.js, l’inquadratura sincronizzata allo scroll e la rotazione al trascinamento. In Servizi puoi separare e ricomporre i componenti del modello. Le scene visibili condividono un renderer. Le selezioni e il modulo funzionano anche senza WebGL.
- `dist/main.js` collega lo scroll, il logo e la navigazione.
- `artwork/ELVORA-Medusa.blend` contiene le sei parti modificabili, due chiavi di forma e una sequenza di nuoto sulla timeline. `artwork/build_medusa.py` ricrea il sorgente e il modello `dist/assets/elvora-medusa.glb` con Blender 5.0. Il browser carica il modello in prossimità della sezione e anima le stesse chiavi di forma.

Con Node.js 20 o successivo, avvia `node serve.mjs` e apri `http://127.0.0.1:4177/`. Il sito usa una copia locale di Three.js r177 con licenza MIT. La cartella `dist` è pronta per un hosting statico.

Il sorgente carica il PNG originale da `dist/assets/elvora-logo.png` per header, footer, coperchio e display. In header e footer rende trasparente lo sfondo alla visualizzazione. Esegui `node build-preview.mjs` per ricreare l’anteprima autonoma.

I prezzi di partenza sono €199 per Essential, €499 per Professional e €899 per Elite. Il confronto parte da Essential. Ogni livello aggiunge un dispositivo con un’interfaccia dimostrativa e la selezione può essere riportata nel modulo. Il modulo scarica un riepilogo di testo sul dispositivo. L’invio a ELVORA richiede un recapito e una configurazione dedicata.

Il pulsante Assistenza apre il bot automatico, la chat privata e la richiesta di consulenza. Su Sites, il Worker identifica i visitatori tramite l'accesso ChatGPT e salva chat e prenotazioni in D1. Il gestionale è su `/gestione`. La variabile d'ambiente protetta `ELVORA_STAFF_EMAILS` contiene gli indirizzi dei gestori autorizzati, separati da virgole. Anche i gestori devono avere accesso al sito.

Esegui `node build-worker.mjs` per generare il Worker di produzione. La homepage resta utilizzabile nell'anteprima autonoma. Chat private, prenotazioni e gestionale richiedono il Worker e il database. L'assistente usa la Responses API con il segreto di runtime `OPENAI_API_KEY`; lo storico recente dell'assistente è tenuto in memoria nella pagina. Le conversazioni con il team sono gestite separatamente.
