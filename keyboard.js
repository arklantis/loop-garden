const keyboardMap={a:0,w:1,s:2,e:3,d:4,f:5,t:6,g:7,y:8,h:9,u:10,j:11,k:12,o:13,l:14,p:15,';':16},physicalKeys={KeyA:'a',KeyW:'w',KeyS:'s',KeyE:'e',KeyD:'d',KeyF:'f',KeyT:'t',KeyG:'g',KeyY:'y',KeyH:'h',KeyU:'u',KeyJ:'j',KeyK:'k',KeyO:'o',KeyL:'l',KeyP:'p',Semicolon:';'};
let keyboardReady=false,keyboardRecording=false,keyboardOrigin=null,keyboardDraft=[],keyboardHeld=new Map(),keyboardRecordTimer=null,keyboardBpm=96,keyboardLength=16,keyboardPending=new Set(),keyboardEpoch=0;

function drawPiano(){
 const root=(+$('keyboardOctave').value+1)*12;
 const keys=$('pianoKeys');
 keys.replaceChildren();
 let white=0;
 for(let offset=0;offset<=24;offset++){
  const key=Object.keys(keyboardMap).find(key=>keyboardMap[key]===offset)||'midi'+offset;
  const pitch=root+offset, label=noteName(pitch);
  const black=[1,3,6,8,10].includes(offset%12);
  const button=document.createElement('button');
  button.dataset.pianoKey=key;
  button.dataset.midi=pitch;
  button.setAttribute('aria-label',label);
  button.title=label;
  if(black)button.className='black';
  button.style.setProperty('--key',white);
  if(!black)white++;
  if(offset%12===0)button.innerHTML='<small>'+label+'</small>';
  const shortcut=document.createElement('span');
  if(key.length===1)shortcut.textContent=key.toUpperCase();
  button.append(shortcut);
  button.onpointerdown=e=>{
   if(e.button!==0)return;
   e.preventDefault();
   button.focus({preventScroll:true});
   button.setPointerCapture(e.pointerId);
   pressPiano(key,pitch);
  };
  button.onclick=e=>{if(!e.detail){pressPiano(key,pitch);keyboardUp(key)}};
  button.onlostpointercapture=button.onpointercancel=button.onpointerup=()=>keyboardUp(key);
  keys.append(button);
 }
}
function pressPiano(key,pitch){
 if($('keyboardPanel').hidden||keyboardHeld.has(key)||keyboardPending.has(key))return;
 if($('liveTools').hidden){
  appendStep(pitch);
  document.querySelector('[data-midi="'+pitch+'"]')?.classList.add('down');
  preview(pitch);
 }else keyboardDown(key,pitch);
}
async function enableKeyboard(){keyboardReady=false;try{await initAudio([tracks[+$('editTrack').value].instrument]);keyboardReady=true;$('keyboardStatus').textContent='鍵盤已啟用：A 從 '+noteName((+$('keyboardOctave').value+1)*12)+' 開始。按鍵位置固定，不隨 Key 自動移動。';$('keyboardArm').blur()}catch(e){$('keyboardStatus').textContent=e.message}}
async function keyboardDown(key,pitch){if($('keyboardPanel').hidden)return;if(keyboardHeld.has(key)||keyboardPending.has(key))return;keyboardPending.add(key);const epoch=keyboardEpoch;try{const track=tracks[+$('editTrack').value];await initAudio([track.instrument]);if(epoch!==keyboardEpoch||!keyboardPending.has(key))return;keyboardReady=true;const start=ctx.currentTime;if(keyboardRecording&&keyboardOrigin===null){keyboardOrigin=start;keyboardRecordTimer=setTimeout(finishKeyboard,keyboardLength*60/keyboardBpm*1000)}let gate=ctx.createGain();gate.connect(ctx.destination);let sourceCount=sources.length;sound(ctx,gate,track.instrument,pitch,start+.01,20,.7,true,track.ensemble||1);keyboardHeld.set(key,{pitch,start,gate,nodes:sources.slice(sourceCount),record:keyboardRecording});document.querySelector(`[data-piano-key="${key}"]`)?.classList.add('down')}catch(e){$('keyboardStatus').textContent=e.message}finally{keyboardPending.delete(key)}}
function keyboardUp(key){document.querySelector(`[data-piano-key="${key}"]`)?.classList.remove("down");keyboardPending.delete(key);const held=keyboardHeld.get(key);if(!held)return;const end=ctx.currentTime;held.gate.gain.cancelScheduledValues(end);held.gate.gain.setValueAtTime(1,end);held.gate.gain.linearRampToValueAtTime(0,end+.06);setTimeout(()=>{held.nodes.forEach(n=>{try{n.stop()}catch{}});held.gate.disconnect()},90);if(held.record&&keyboardRecording&&keyboardOrigin!==null){const sec=60/keyboardBpm,start=Math.max(0,(held.start-keyboardOrigin)/sec),duration=Math.min((end-held.start)/sec,keyboardLength-start);if(duration>.02&&start<keyboardLength)keyboardDraft.push({pitch:held.pitch,start:+start.toFixed(6),duration:+duration.toFixed(6),velocity:.8})}keyboardHeld.delete(key);document.querySelector(`[data-piano-key="${key}"]`)?.classList.remove('down')}
function releaseKeyboard(){document.querySelectorAll('#pianoKeys .down').forEach(b=>b.classList.remove('down'));keyboardEpoch++;keyboardPending.clear();[...keyboardHeld.keys()].forEach(keyboardUp)}
function finishKeyboard(){$('keyboardResult').hidden=false;releaseKeyboard();keyboardRecording=false;clearTimeout(keyboardRecordTimer);keyboardRecordTimer=null;$('keyboardArm').disabled=false;$('keyboardStop').disabled=true;if($('keyboardQuantize').checked)keyboardDraft=keyboardDraft.map(n=>{let start=Math.min(keyboardLength-.5,Math.round(n.start*2)/2),end=Math.min(keyboardLength,Math.round((n.start+n.duration)*2)/2);return {...n,start,duration:Math.max(.5,end-start)}});keyboardDraft.sort((a,b)=>a.start-b.start);$('keyboardApply').disabled=!keyboardDraft.length;$('keyboardResult').textContent=keyboardDraft.length?keyboardDraft.map(n=>`${noteName(n.pitch)} @ ${n.start.toFixed(2)} 拍 / ${n.duration.toFixed(2)} 拍`).join('\n'):'尚未錄到音符。';$('keyboardStatus').textContent='錄製結束：'+keyboardDraft.length+' 個音，原作品尚未變動。'}
$('keyboardArm').onclick=async()=>{stop();releaseKeyboard();await enableKeyboard();if(!keyboardReady||$('keyboardPanel').hidden)return;keyboardRecording=true;keyboardOrigin=null;keyboardDraft=[];keyboardBpm=+$('bpm').value;keyboardLength=beats();$('keyboardArm').disabled=true;$('keyboardStop').disabled=false;$('keyboardApply').disabled=true;$('keyboardStop').blur();$('keyboardStatus').textContent='等待第一個按鍵；放開按鍵會記錄音長。完成後按結束。'};
$('keyboardStop').onclick=finishKeyboard;$('keyboardApply').onclick=()=>{if(!keyboardDraft.length)return;stop();const track=tracks[+$('editTrack').value];if(track.locked){$('keyboardStatus').textContent='目前軌道已鎖定，請先解鎖再採用。';return}if(track.instrument==='drums'){$('keyboardStatus').textContent='鍵盤譜目前為有音高的旋律，請先將此軌換成旋律樂器。';return}$('bpm').value=keyboardBpm;$('bpmText').textContent=keyboardBpm;$('bars').value=Math.max(+$('bars').value,keyboardLength/4);delete track.rowAccidentals;track.notes=structuredClone(keyboardDraft);track.locked=true;render();$('keyboardStatus').textContent='已採用鍵盤錄製並鎖定此軌；可再產生其他伴奏。'};
$('keyboardOctave').onchange=()=>{releaseKeyboard();drawPiano()};document.addEventListener('keydown',e=>{if($('keyboardPanel').hidden||document.querySelector('dialog[open]'))return;if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)||e.target.isContentEditable)return;const key=physicalKeys[e.code]||e.key.toLowerCase();if(e.code==='KeyZ'||e.code==='KeyX'){e.preventDefault();releaseKeyboard();$('keyboardOctave').value=Math.max(2,Math.min(5,+$('keyboardOctave').value+(e.code==='KeyX'?1:-1)));drawPiano();return}if(Object.hasOwn(keyboardMap,key)){e.preventDefault();pressPiano(key,(+$('keyboardOctave').value+1)*12+keyboardMap[key])}});document.addEventListener('keyup',e=>{const key=physicalKeys[e.code]||e.key.toLowerCase();if(Object.hasOwn(keyboardMap,key))keyboardUp(key)});window.addEventListener('blur',releaseKeyboard);document.addEventListener('visibilitychange',()=>{if(document.hidden){if(keyboardRecording)finishKeyboard();else releaseKeyboard()}});window.addEventListener('pagehide',()=>{releaseKeyboard();clearTimeout(keyboardRecordTimer)});$('stop').addEventListener('click',releaseKeyboard);drawPiano();
