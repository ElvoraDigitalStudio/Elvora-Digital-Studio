/* Native renderer for the user-provided GLB, extracted as independent mesh groups. */
window.ORVE=(()=>{
const sin=Math.sin,cos=Math.cos,PI=Math.PI;
const ident=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function mul(a,b){let o=new Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;}
const tr=(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1],sz=(x,y,z)=>[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1],rx=a=>[1,0,0,0,0,cos(a),sin(a),0,0,-sin(a),cos(a),0,0,0,0,1],ry=a=>[cos(a),0,-sin(a),0,0,1,0,0,sin(a),0,cos(a),0,0,0,0,1],rz=a=>[cos(a),sin(a),0,0,-sin(a),cos(a),0,0,0,0,1,0,0,0,0,1],chain=(...a)=>a.reduce(mul,ident());
const colors={Pearl:[225/255,247/255,238/255],Ocean:[14/255,64/255,69/255],Coral:[1,99/255,61/255],Citrus:[221/255,251/255,98/255]};
const asset=window.ORVE_MODEL;
function decode(s,T){const raw=atob(s),arr=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)arr[i]=raw.charCodeAt(i);return new T(arr.buffer);}
const groups={};for(const [key,meshes] of Object.entries(asset.groups))groups[key]=meshes.map(g=>({material:g.material,p:decode(g.p,Float32Array),n:decode(g.n,Float32Array),uv:decode(g.uv,Float32Array),i:decode(g.i,Uint16Array)}));
function renderer(canvas){
const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,powerPreference:'high-performance'});
if(!gl){canvas.parentElement.classList.add('no-webgl');return null;}
const vertex='attribute vec3 p;attribute vec3 n;attribute vec2 uv;uniform mat4 m;uniform mat4 vp;varying vec3 N;varying vec3 P;varying vec2 U;void main(){vec4 w=m*vec4(p,1.);P=w.xyz;vec3 a=m[0].xyz,b=m[1].xyz,c=m[2].xyz;N=normalize(a*n.x/dot(a,a)+b*n.y/dot(b,b)+c*n.z/dot(c,c));U=uv;gl_Position=vp*w;}';
const fragment='precision mediump float;uniform vec3 col;uniform float gloss;uniform float metal;uniform sampler2D tex;varying vec3 N;varying vec3 P;varying vec2 U;void main(){vec3 n=normalize(N),v=normalize(vec3(0.,0.,12.)-P);vec3 key=normalize(vec3(-.6,.85,1.));vec3 cool=normalize(vec3(-1.,.1,-.35));vec3 warm=normalize(vec3(1.,.35,-.4));vec3 base=col*texture2D(tex,U).rgb;float diffuse=max(dot(n,key),0.);float side=max(dot(n,normalize(vec3(.6,-.4,1.))),0.);float rim=pow(1.-max(dot(n,v),0.),2.1);float hl=pow(max(dot(n,normalize(key+v)),0.),mix(14.,90.,gloss));vec3 lit=base*(.41+.68*diffuse+.23*side)+vec3(.18,.88,.79)*max(dot(n,cool),0.)*(.14+.15*rim)+vec3(1.,.39,.18)*max(dot(n,warm),0.)*(.12+.18*rim)+vec3(.95,1.,.94)*hl*(.17+.55*gloss)+vec3(.77,.98,.90)*rim*.11;gl_FragColor=vec4(clamp(lit,0.,1.),1.);}';
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
const loc={};for(const k of ['m','vp','col','gloss','metal','tex'])loc[k]=gl.getUniformLocation(program,k);for(const k of ['p','n','uv'])loc[k]=gl.getAttribLocation(program,k);
function buffer(target,val){const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,val,gl.STATIC_DRAW);return b;}
const gpu={};
function loadGroup(key){if(gpu[key])return gpu[key];return gpu[key]=groups[key].map(g=>({p:buffer(gl.ARRAY_BUFFER,g.p),n:buffer(gl.ARRAY_BUFFER,g.n),uv:buffer(gl.ARRAY_BUFFER,g.uv),i:buffer(gl.ELEMENT_ARRAY_BUFFER,g.i),len:g.i.length,mat:asset.materials[g.material],material:g.material}));}
function makeTexture(src){let t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
if(src){let im=new Image();im.onload=()=>{gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);if((im.width&(im.width-1))===0&&(im.height&(im.height-1))===0){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);}};im.src=src;}return t;}
const tex={plain:makeTexture()};function getTexture(id){if(id===null)return tex.plain;return tex[id]||(tex[id]=makeTexture(asset.textures[id]));}
let aspect=1,span=4,vp=ident();
function begin(s=4){const dpr=Math.min(devicePixelRatio||1,innerWidth<700?1.15:1.45),w=Math.max(1,Math.floor(canvas.clientWidth*dpr)),h=Math.max(1,Math.floor(canvas.clientHeight*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}aspect=w/h;span=s;gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);const f=12/span,near=.1,far=100,perspective=[f/aspect,0,0,0,0,f,0,0,0,0,-(far+near)/(far-near),-1,0,0,-2*far*near/(far-near),0];vp=mul(perspective,tr(0,0,-12));gl.uniformMatrix4fv(loc.vp,false,new Float32Array(vp));gl.activeTexture(gl.TEXTURE0);gl.uniform1i(loc.tex,0);}
function draw(key,m,c){gl.uniformMatrix4fv(loc.m,false,new Float32Array(m));for(const g of loadGroup(key)){for(const [name,n] of [['p',3],['n',3],['uv',2]]){gl.bindBuffer(gl.ARRAY_BUFFER,g[name]);gl.vertexAttribPointer(loc[name],n,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(loc[name]);}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.i);gl.bindTexture(gl.TEXTURE_2D,getTexture(g.mat.texture));gl.uniform3fv(loc.col,g.mat.tint&&g.material!==3?c:g.mat.color);gl.uniform1f(loc.gloss,1-g.mat.rough);gl.uniform1f(loc.metal,g.mat.metal);gl.drawElements(gl.TRIANGLES,g.len,gl.UNSIGNED_SHORT,0);}}
function bud(m,c=colors.Pearl,hand=1){const side=hand>0?'right':'left';draw(side,chain(m,sz(.66,.66,.66),tr(hand>0?-1.48:1.48,-2.87,-.85)),c);}
function product(m,c=colors.Pearl,open=1,hover=0){const base=chain(m,rx(.08),sz(.54,.54,.54));draw('caseBase',base,c);
const lid=chain(base,tr(0,.1,-.83),rx((1-open)*1.62),tr(0,-.1,.83));draw('caseLid',lid,c);
if(open>.10){const y=(open-1)*3.25+hover;draw('left',chain(base,tr(-.13*open,y,0)),c);draw('right',chain(base,tr(.13*open,y,0)),c);}}
function caseOnly(m,c=colors.Pearl){const base=chain(m,rx(.08),sz(.54,.54,.54),tr(0,.48,.7));draw('caseBase',base,c);draw('caseLid',base,c);}
function project(m,point){const a=mul(vp,m),v=[...point,1],p=[0,1,2,3].map(i=>a[i]*v[0]+a[i+4]*v[1]+a[i+8]*v[2]+a[i+12]);return {x:(p[0]/p[3]+1)*canvas.clientWidth/2,y:(1-p[1]/p[3])*canvas.clientHeight/2,visible:p[3]>0&&Math.abs(p[0])<p[3]&&Math.abs(p[1])<p[3]};}
function pair(m,c=colors.Pearl,view='pair'){if(view==='case'){caseOnly(m,c);return;}if(view==='left'){bud(chain(m,ry(-.15)),c,-1);return;}if(view==='right'){bud(chain(m,ry(.15)),c,1);return;}bud(chain(m,tr(-.86,-.05,0),rz(-.14)),c,-1);bud(chain(m,tr(.86,.06,0),rz(.14)),c,1);}
return {begin,bud,product,pair,caseOnly,project,get aspect(){return aspect},get span(){return span}};}
return{renderer,chain,tr,rx,ry,rz,sz,colors};})();
