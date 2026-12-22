'use strict';
const $=id=>document.getElementById(id), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const icons={
 keyboard:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15.5h8',
 folder:'M3 17V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v2M3 18l2-7h17l-2 7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
 audio:'M14 2.5H6a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-11ZM14 3v5.5h5.5M8 14v1m2.7-4v7m2.6-6v5M16 14v1',
 undo:'M9 4 3 10l6 6M4 10h10q7 0 7 7v2',redo:'M15 4l6 6-6 6m5-6H10q-7 0-7 7v2',
 reset:'M3 4v6h6M3.5 10a8.8 8.8 0 1 1 1 7',
 rewind:'M5 4v16M19 5 9 12l10 7Z',play:'M6 4.8Q6 3 7.6 4l12 7q1.6 1 0 2l-12 7Q6 21 6 19Z',pause:'M6 5h3v14H6ZM15 5h3v14h-3Z',
 loop:'m16 2 4 4-4 4M20 6H7q-4 0-4 4v2m5 10-4-4 4-4m-4 4h13q4 0 4-4v-2',
 volume:'M3 9v6h4l5 4V5L7 9ZM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
 mute:'M3 9v6h4l5 4V5L7 9Zm13 1 5 5m0-5-5 5',
 in:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Zm-2 5.5 5 5M7.5 10.5h6m-3-3v6',
 out:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Zm-2 5.5 5 5M7.5 10.5h6',
 fit:'M4 4v16M20 4v16M8 9l-2 3 2 3m8-6 2 3-2 3M7 12h10',
 a:'M10 3H5v18h5M9 12h11m-4-4 4 4-4 4', b:'M14 3h5v18h-5M4 12h11m-4-4 4 4-4 4',
 duration:'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 8v5l3 2M10 1h4',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 fadeIn:'M3 19C14 19 19 13 21 4M3 4v2m0 4v2m0 4v1',fadeOut:'M3 4c2 9 7 15 18 15m0-15v2m0 4v2m0 4v1',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',close:'M5 5l14 14M5 19 19 5'
};
function svg(key){
 return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(['play','pause','rewind'].includes(key)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[key]+'"/></svg>';
}
const fields={a:'Start',b:'End',duration:'Duration'};
for(const [k,label] of Object.entries(fields)){
 document.querySelector('.numbers').insertAdjacentHTML('beforeend','<div class="field"><label for="'+k+'"><i data-icon="'+k+'"></i>'+label+'</label><div class="entry"><button id="'+k+'Less" aria-label="Decrease '+label+' by 1 millisecond" title="−1 ms (Shift for 10 ms)"><i data-icon="minus"></i></button><span><input id="'+k+'" aria-label="'+label+' in seconds" inputmode="decimal" autocomplete="off">s</span><button id="'+k+'More" aria-label="Increase '+label+' by 1 millisecond" title="+1 ms (Shift for 10 ms)"><i data-icon="plus"></i></button></div></div>');
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=svg(el.dataset.icon));
let sound,edit,pos,view,span,peak,undo=[],redo=[],drag,ctx,source,gain,loop=false,started,raf,job=0,toast;
const wave=$('wave'),canvas=wave.querySelector('canvas'),pen=canvas.getContext('2d'),dialog=document.querySelector('dialog');
const sec=f=>f/sound.sr, time=f=>sec(f).toFixed(3), frames=t=>Math.round(t*sound.sr);
const minLen=()=>Math.min(sound.n,Math.round(sound.sr/1000));
function notify(t,stay=false){
 clearTimeout(toast);$('notice').textContent=t;
 if(!stay)toast=setTimeout(()=>$('notice').textContent='',4400);
}
function init(s){
 pause();sound=s;undo=[];redo=[];view=0;span=s.n;peak=.001;
 for(const channel of s.channels)for(let i=0;i<s.n;i++)peak=Math.max(peak,Math.abs(channel[i]));
 edit={a:s.demo?frames(.36):0,b:s.demo?frames(2.55):s.n,fadeIn:0,fadeOut:0};
 pos=edit.a;$('demo').hidden=!s.demo;$('name').textContent=$('name').title=s.name;
 $('meta').innerHTML=[time(s.n)+' s',s.sr/1000+' kHz',s.channels.length===2?'Stereo':'Mono'].join('<span>·</span>');
 $('total').textContent=time(s.n)+' s';
 $('inMs').value=10;$('outMs').value=30;
 update();
}
function update(){
 for(const k of Object.keys(fields)){
   const input=$(k),v=k==='duration'?edit.b-edit.a:edit[k];
   input.value=time(v);input.style.width=(input.value.length+.25)+'ch';
   $(k+'Less').disabled=k==='a'?v===0:edit.b-edit.a<=minLen();
   $(k+'More').disabled=k==='a'?edit.b-edit.a<=minLen():edit.b===sound.n;
 }
 for(const key of ['fadeIn','fadeOut']){
   const on=edit[key]>0;
   $(key).setAttribute('aria-pressed',on);$(key).nextElementSibling.hidden=!on;
   if(on)$(key).nextElementSibling.firstElementChild.value=edit[key];
 }
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
 $('reset').disabled=!edit.a&&edit.b===sound.n&&!edit.fadeIn&&!edit.fadeOut;
 draw();
}
function record(prev){
 if(JSON.stringify(prev)!==JSON.stringify(edit)){
  undo.push(prev);if(undo.length>100)undo.shift();redo=[];
 }
}
function revise(next){
 pause();const prev=edit;edit={...edit,...next};record(prev);pos=edit.a;update();
}
function historyStep(from,to){
 if(!from.length)return;
 pause();to.push(edit);edit=from.pop();pos=edit.a;view=0;span=sound.n;update();
}
$('undo').onclick=()=>historyStep(undo,redo);
$('redo').onclick=()=>historyStep(redo,undo);
$('reset').onclick=()=>{view=0;span=sound.n;revise({a:0,b:sound.n,fadeIn:0,fadeOut:0})};
function setTime(k,value){
 if(!Number.isFinite(value)){notify('Enter a time in seconds.');update();return}
 if(k==='duration'){
  if(value>sound.n-edit.a)notify('Duration limited to the audio remaining after Start.');
  value=edit.a+value;
 }
 if(k==='a')revise({a:clamp(value,0,edit.b-minLen())});
 else revise({b:clamp(value,edit.a+minLen(),sound.n)});
 const bound=k==='a'?edit.a:edit.b;
 if(bound<view||bound>view+span){view=clamp(bound-span/2,0,sound.n-span);draw()}
}
function nudge(k,ms){
 const val=k==='duration'?edit.b-edit.a:edit[k];
 setTime(k,frames((Math.round(sec(val)*1000)+ms)/1000));
}
function numberField(input,apply){
 input.onfocus=()=>input.select();
 input.onchange=()=>apply(input.value.trim()?Number(input.value.replace(',','.')):NaN);
 input.onkeydown=e=>{if(e.key==='Enter')input.blur();if(e.key==='Escape'){update();input.blur()}};
}
for(const k of Object.keys(fields)){
 numberField($(k),t=>setTime(k,frames(t)));
 $(k+'Less').onclick=e=>nudge(k,e.shiftKey?-10:-1);
 $(k+'More').onclick=e=>nudge(k,e.shiftKey?10:1);
}
for(const [key,id,def] of [['fadeIn','inMs',10],['fadeOut','outMs',30]]){
 const input=$(id);
 const duration=n=>clamp(Number.isFinite(n)?Math.round(n):def,1,Math.ceil(sec(sound.n)*1000));
 $(key).onclick=()=>revise({[key]:edit[key]?0:duration(Number(input.value))});
 numberField(input,n=>revise({[key]:duration(n)}));
}
const xFor=f=>(f-view)/span*wave.clientWidth;
function cursor(){
 $('now').textContent=time(pos);
 $('head').hidden=pos<view||pos>view+span||(!source&&pos===edit.a);
 $('head').style.left=xFor(pos)+'px';
}
function draw(){
 const w=wave.clientWidth,h=wave.clientHeight,d=Math.min(devicePixelRatio||1,3);
 if(!w||!h)return;
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
 }
 pen.setTransform(d,0,0,d,0,0);pen.clearRect(0,0,w,h);
 const top=parseFloat(getComputedStyle(document.documentElement).fontSize)*2.8;
 const mid=top+(h-top)/2, x1=xFor(edit.a),x2=xFor(edit.b);
 pen.fillStyle='#19332f';pen.fillRect(x1,top,x2-x1,h-top);
 const unit=sec(span)*(w<500?73:96)/w, decade=10**Math.floor(Math.log10(unit));
 const step=[1,2,2.5,5,10].map(t=>t*decade).find(t=>t>=unit)||decade*10;
 const decimals=Math.max(1,Math.ceil(-Math.log10(decade))+(step/decade===2.5?1:0));
 pen.font='500 '+(parseFloat(getComputedStyle(document.documentElement).fontSize)*.81)+'px '+ 'monospace';
 pen.textBaseline='middle';pen.textAlign='center';
 let last=-1000;
 for(let tick=Math.ceil(sec(view)*5/step-1e-6);tick<=sec(view+span)*5/step+1e-6;tick++){
  const t=tick*step/5, x=Math.round(xFor(t*sound.sr));
  const major=tick%5===0;
  pen.fillStyle=major?'#646970':'#44484e';pen.fillRect(x,top-(major?10:5),1,major?10:5);
  if(!major)continue;
  pen.fillStyle='#b8c3d018';pen.fillRect(x,top,1,h-top);
  const txt=t.toFixed(decimals)+'s',edge=pen.measureText(txt).width/2;
  const center=clamp(x,edge,w-edge);
  if(center-edge>last+5){pen.fillStyle='#a9aeb8';pen.fillText(txt,center,top*.42);last=center+edge}
 }
 pen.fillStyle='#8da3ab27';pen.fillRect(0,top,w,1);pen.fillRect(0,mid,w,1);
 const bins=Math.round(w*d), stride=span/bins;
 // Per-pixel min/max envelopes capture even very short transients.
 for(let j=0;j<bins;j++){
  const first=Math.floor(view+j*stride),end=Math.min(sound.n,Math.max(first+1,Math.floor(view+(j+1)*stride)));
  let min=0,max=0;
  for(const c of sound.channels)for(let i=first;i<end;i++){
   if(c[i]<min)min=c[i];if(c[i]>max)max=c[i];
  }
  const scale=(h-top)*.444/peak;
  pen.fillStyle=first>=edit.a&&first<edit.b?'#62ecc2':'#636976';
  pen.fillRect(j/d,mid-max*scale-.7,1/d+.22,(max-min)*scale+1.4);
 }
 function fadeCurve(key,edge,dir){
  if(!edit[key])return;
  const length=Math.min(x2-x1,frames(edit[key]/1000)*w/span);
  pen.beginPath();pen.moveTo(edge,mid);pen.lineTo(edge+dir*length,top+3);
  pen.lineTo(edge,top+3);pen.closePath();pen.fillStyle='#0b171a99';pen.fill();
  pen.beginPath();pen.moveTo(edge,mid);pen.lineTo(edge+dir*length,top+3);
  pen.lineWidth=1.5;pen.strokeStyle='#c6ffed';pen.stroke();
 }
 fadeCurve('fadeIn',x1,1);fadeCurve('fadeOut',x2,-1);
 wave.classList.toggle('tight',x2-x1<44);
 for(const [id,k,x] of [['left','a',x1],['right','b',x2]]){
  const handle=$(id);handle.hidden=x<-.01||x>w+.01;
  handle.style.left=x+'px';
  handle.setAttribute('aria-valuemin',time(k==='a'?0:edit.a+minLen()));
  handle.setAttribute('aria-valuemax',time(k==='a'?edit.b-minLen():sound.n));
  handle.setAttribute('aria-valuenow',time(edit[k]));
 }
 $('pan').hidden=span>=sound.n;
 if(!$('pan').hidden)$('pan').value=view/(sound.n-span)*1000;
 $('out').disabled=span===sound.n;$('in').disabled=span<=frames(.02);
 cursor();
}
function zoom(factor){
 const focus=pos>=view&&pos<=view+span?pos:view+span/2;
 const anchor=clamp((focus-view)/span,.2,.8);
 span=Math.min(sound.n,Math.max(frames(.02),Math.round(span*factor)));
 view=clamp(Math.round(focus-span*anchor),0,sound.n-span);draw();
}
$('pan').oninput=()=>{view=Math.round((sound.n-span)*$('pan').value/1000);draw()};
$('out').onclick=()=>zoom(2);$('in').onclick=()=>zoom(.5);$('fit').onclick=()=>zoom(Infinity);
function point(e){
 const x=e.clientX-wave.getBoundingClientRect().left;
 return clamp(Math.round(view+span*x/wave.clientWidth),0,sound.n);
}
function hit(e){
 const loc=point(e),dx=xFor(loc)-xFor(edit.a), dy=xFor(loc)-xFor(edit.b);
 if(e.target.closest('.handle')||Math.min(Math.abs(dx),Math.abs(dy))<11){
  if(Math.abs(dx-dy)<44&&e.target.closest('.handle')){
    return e.clientY-wave.getBoundingClientRect().top<($('left').offsetTop+wave.clientHeight)/2?'a':'b';
  }
  return Math.abs(dx)<Math.abs(dy)?'a':'b';
 }
 return loc>=edit.a&&loc<=edit.b?'move':'new';
}
wave.onpointerdown=e=>{
 if(drag||e.button!==0)return;
 pause();wave.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,at:point(e),type:hit(e),x:e.clientX,prev:edit,moved:false};
};
wave.onpointermove=e=>{
 if(!drag){const type=hit(e);wave.style.cursor=type==='new'?'crosshair':type==='move'?'grab':'ew-resize';return}
 if(e.pointerId!==drag.id||(!drag.moved&&Math.abs(e.clientX-drag.x)<2))return;
 drag.moved=true;
 const f=point(e),delta=f-drag.at,{a,b}=drag.prev;
 switch(drag.type){
 case 'a':edit={...edit,a:clamp(a+delta,0,b-minLen())};break;
 case 'b':edit={...edit,b:clamp(b+delta,a+minLen(),sound.n)};break;
 case 'move':{
  const start=clamp(a+delta,0,sound.n-(b-a));edit={...edit,a:start,b:start+b-a};break;
 }
 case 'new':{
  const start=Math.min(Math.min(drag.at,f),sound.n-minLen());
  edit={...edit,a:start,b:Math.max(start+minLen(),drag.at,f)};break;
 }
 }
 pos=edit.a;update();
};
wave.onlostpointercapture=e=>{
 if(!drag||e.pointerId!==drag.id)return;
 if(drag.moved)record(drag.prev);
 else pos=drag.type==='a'?edit.a:drag.type==='b'?edit.b:clamp(drag.at,edit.a,edit.b);
 drag=null;update();
};
for(const [id,key] of [['left','a'],['right','b']]){
 $(id).onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();nudge(key,(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1)*(e.shiftKey?10:1));
 };
}
function volume(){
 const value=Number($('volume').value);
 $('volume').style.setProperty('--vol',value+'%');
 $('mute').innerHTML=svg(value?'volume':'mute');
 $('mute').setAttribute('aria-label',value?'Mute':'Unmute');
 if(gain)gain.gain.setTargetAtTime(value/100,ctx.currentTime,.005);
}
let lastVolume=80;
$('volume').oninput=volume;
$('mute').onclick=()=>{
 if(+$('volume').value){lastVolume=$('volume').value;$('volume').value=0}
 else $('volume').value=lastVolume;
 volume();
};
function playIcon(){
 $('play').innerHTML=svg(source?'pause':'play');
 $('play').title=source?'Pause (Space)':'Play selection (Space)';
 $('play').setAttribute('aria-label',source?'Pause':'Play selection');
}
function frame(){
 const elapsed=Math.max(0,frames(ctx.currentTime-started));
 pos=edit.a+(loop?elapsed%(edit.b-edit.a):Math.min(elapsed,edit.b-edit.a));
}
function animate(){
 if(!source)return;
 frame();cursor();raf=requestAnimationFrame(animate);
}
function pause(){
 if(!source)return;
 frame();cancelAnimationFrame(raf);source.onended=null;source.stop();source.disconnect();source=null;playIcon();cursor();
}
function play(){
 if(source){pause();return}
 try{
  if(!ctx){
   ctx=new AudioContext();gain=ctx.createGain();gain.connect(ctx.destination);gain.gain.value=+$('volume').value/100;
  }
  if(ctx.state==='suspended')ctx.resume();
  if(pos>=edit.b||pos<edit.a)pos=edit.a;
  const tracks=cut(sound,edit),buffer=ctx.createBuffer(tracks.length,edit.b-edit.a,sound.sr);
  tracks.forEach((channel,i)=>buffer.copyToChannel(channel,i));
  const node=ctx.createBufferSource();node.buffer=buffer;node.loop=loop;node.connect(gain);
  node.onended=()=>{
   if(source!==node)return;
   node.disconnect();cancelAnimationFrame(raf);source=null;pos=edit.a;cursor();playIcon();
  };
  const offset=sec(pos-edit.a);
  started=ctx.currentTime-offset;node.start(0,offset);source=node;playIcon();animate();
 }catch(err){notify('Could not start playback. Try a shorter audio file.')}
}
$('play').onclick=play;
$('rewind').onclick=()=>{pause();pos=edit.a;cursor()};
$('loop').onclick=()=>{
 const playing=!!source;pause();loop=!loop;$('loop').setAttribute('aria-pressed',loop);
 if(playing)play();
};
$('save').onclick=()=>{
 try{
  const blob=new Blob([wav(cut(sound,edit),sound.sr)],{type:'audio/wav'});
  const a=document.createElement('a');a.download=sound.name.replace(/\.[^.]*$/,'')+'-trimmed.wav';
  a.href=URL.createObjectURL(blob);document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  notify('Exported '+time(edit.b-edit.a)+' s · 16-bit WAV');
 }catch(err){notify('Export failed. Try a shorter selection.')}
};
async function openFile(file){
 if(!file)return;
 pause();const token=++job;
 if(file.size>100*1024*1024){notify('Choose an audio file under 100 MB.');return}
 notify('Opening audio…',true);
 try{
  const next=await loadSound(file);if(token!==job)return;
  init(next);notify('');
 }catch(e){
  if(token===job)notify(e.message==='channels'?'Choose a mono or stereo sound.':'Could not decode this file. Try a WAV or MP3.');
 }
}
$('open').onclick=()=>$('file').click();
$('file').onchange=e=>{openFile(e.target.files[0]);e.target.value=''};
window.ondragover=e=>{e.preventDefault();if(e.dataTransfer.types.includes('Files'))$('drop').hidden=false};
window.ondragleave=e=>{if(!e.relatedTarget)$('drop').hidden=true};
window.ondrop=e=>{e.preventDefault();$('drop').hidden=true;openFile(e.dataTransfer.files[0])};
$('keys').onclick=()=>dialog.showModal();$('close').onclick=()=>dialog.close();
dialog.onclick=e=>{const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()};
document.addEventListener('keydown',e=>{
 if(dialog.open||drag||e.altKey||e.target.tagName==='INPUT')return;
 const key=e.key.toLowerCase();
 
 if(e.ctrlKey||e.metaKey){
  if(!['o','z','y'].includes(key))return;
  e.preventDefault();$(key==='o'?'open':key==='y'||e.shiftKey?'redo':'undo').click();return;
 }
 const id={' ':'play',home:'rewind',l:'loop',m:'mute','+':'in','=':'in','-':'out','0':'fit',e:'save','?':'keys'}[key];
 if(id){e.preventDefault();if(!e.repeat)$(id).click();return}
 if(key==='arrowleft'||key==='arrowright'){
  e.preventDefault();pause();pos=clamp(pos+(key==='arrowleft'?-1:1)*frames(.01),edit.a,edit.b);cursor();
 }else if(key==='i'||key==='o'){pause();setTime(key==='i'?'a':'b',pos)}
});
init(demoSound());
new ResizeObserver(draw).observe(wave);
