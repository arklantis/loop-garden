// Studio state is optional in v1 JSON. The four tracks remain independently playable.
let harmonyChart=[], stepPhrase=null, sourceHash='', chordHash='', replacing=-1;
let melodyMode='rhythm',takeBank=null;
function updateArrangeControls(){
 const auto=$('mode').value==='auto';
 const locked=tracks[0].locked;
 $('melodyModes').hidden=auto||locked;
 $('alternate').disabled=!tracks[0].notes.length||tracks.slice(1).every(t=>t.locked);
 const generated=tracks.slice(1).some(t=>t.notes.length)||takeBank;
 $('generateLabel').textContent=$('fixedSeed').checked?'固定種子生成':generated?'重新生成':'生成 Loop';
 $('scaleMode').hidden=!auto&&!locked;
 $('scaleMode').textContent=locked?'主旋律已鎖定，解鎖後可重編節奏。':'依選音自動作曲';
 $('repeatPhrase').parentElement.hidden=auto||melodyMode==='develop';
 for(const button of document.querySelectorAll('[data-arrange]')){
  button.setAttribute('aria-pressed',String(button.dataset.arrange===melodyMode));
 }
 for(const id of ['density','rests'])$(id+'Value').value=$(id).value+'%';
}
function clearTakes(){
 takeBank=null;
 $('takes').hidden=true;
}
function takeKey(){
 // Mixer adjustments stay live across comparisons. Edits to notes and
 // changes to locks invalidate stale takes before a switch can overwrite them.
 return JSON.stringify([tracks.map(t=>[t.notes,t.locked,t.instrument,t.rowAccidentals]),harmonyChart]);
}
function paintTakes(){
 if(!takeBank||takeKey()!==takeBank.key)return clearTakes();
 $('takes').hidden=takeBank.list.length<2;
 for(const button of document.querySelectorAll('[data-take]')){
  const index=+button.dataset.take;
  button.hidden=index>=takeBank.list.length;
  button.setAttribute('aria-pressed',String(index===takeBank.selected));
 }
}
function selectTake(index){
 if(!takeBank||!takeBank.list[index]||takeKey()!==takeBank.key)return clearTakes();
 if(index===takeBank.selected){
  if(!playing)play();
  return;
 }
 const backing=playbackFromTrack===1;
 const beat=playing&&ctx?((ctx.currentTime-cycleStart)*+$('bpm').value/60+beats())%beats():0;
 stop();
 const selected=takeBank.list[index];
 for(const [i,track] of tracks.entries()){
  if(track.locked)continue;
  track.notes=structuredClone(selected.tracks[i].notes);
 }
 if(!tracks[1].locked)harmonyChart=structuredClone(selected.chart);
 takeBank.selected=index;
 takeBank.key=takeKey();
 replacing=-1;
 rememberSources();
 render();
 play(backing,-1,beat);
}
const snapshot=t=>JSON.stringify(t.notes);
const harmonyNotes=t=>JSON.stringify(t.notes.map(n=>[n.pitch,n.start]));
function rememberSources(){
 sourceHash=snapshot(tracks[0]);
 chordHash=harmonyNotes(tracks[1]);
}
function studioData(){
 return {harmonyChart,stepPhrase,melodyMode,fixedSeed:$('fixedSeed').checked,balanceSamples:$('balanceSamples').checked,repeatPhrase:$('repeatPhrase').checked};
}
function restoreStudio(p){
 clearTakes();
 $('balanceSamples').checked=p.balanceSamples===true;
 $('fixedSeed').checked=p.fixedSeed===true;
 melodyMode=['develop','rhythm'].includes(p.melodyMode)?p.melodyMode:'preserve';
 const validTones=tones=>Array.isArray(tones)&&tones.length>0&&tones.length<=12&&tones.every(n=>Number.isInteger(n)&&n>=0&&n<=11);
 const validChart=Array.isArray(p.harmonyChart)&&p.harmonyChart.length===p.bars&&
  p.harmonyChart.every(bar=>Array.isArray(bar)&&bar.length>0&&bar.length<=2&&bar.every(s=>
   s&&validTones([s.root])&&validTones(s.chord)&&[0,2].includes(s.from)&&[2,4].includes(s.to)&&s.from<s.to&&
   Array.isArray(s.pitches)&&s.pitches.length>0&&s.pitches.every(x=>Number.isInteger(x)&&x>=24&&x<=108)));
 harmonyChart=validChart?p.harmonyChart:[];
 const phrase=p.stepPhrase;
 // Re-timing changes starts, lengths and dynamics. Validate the independent
 // keyboard source as a score, then match pitches rather than those timings.
 stepPhrase=null;
 if(phrase&&Number.isFinite(phrase.end)&&phrase.end>=.25&&phrase.end<=beats()&&
    Array.isArray(phrase.notes)&&phrase.notes.length<=p.tracks[0].notes.length&&
    phrase.notes.every((n,i)=>n&&n.pitch===p.tracks[0].notes[i].pitch&&n.start+n.duration<=phrase.end+.00001)){
  try{
   validate({...p,tracks:[{...p.tracks[0],notes:phrase.notes},...p.tracks.slice(1)]});
   stepPhrase=phrase;
  }catch{ /* Keep the valid score when optional source metadata is corrupt. */ }
 }
 $('repeatPhrase').checked=p.repeatPhrase!==false;
 replacing=-1;
 rememberSources();
 setInputMethod(p.mode==='auto'?'auto':'keyboard');
}
function syncSources(){
 if(snapshot(tracks[0])!==sourceHash){stepPhrase=null;replacing=-1}
 if(harmonyNotes(tracks[1])!==chordHash)harmonyChart=[];
 rememberSources();
}
const undoList=[],redoList=[];
let previous='', restoring=false;
function historyButtons(){
 $('undo').disabled=!undoList.length;
 $('redo').disabled=!redoList.length;
}
function recordState(){
 if(restoring||(playing&&$('evolve').checked))return;
 const state=project();
 try{validate(state)}catch{return}
 const next=JSON.stringify(state);
 if(next===previous)return;
 if(previous){
  undoList.push(previous);
  if(undoList.length>50)undoList.shift();
  redoList.length=0;
 }
 previous=next;
 historyButtons();
}
function rewind(back){
 const from=back?undoList:redoList,to=back?redoList:undoList;
 if(!from.length)return;
 restoring=true;
 try{
  stop();
  const raw=from.at(-1);
  load(raw);
  to.push(previous);
  from.pop();
  previous=JSON.stringify(project());
  status(back?'已復原':'已重做');
  historyButtons();
 }finally{restoring=false}
}
function sourcePhrase(){
 if(stepPhrase)return structuredClone(stepPhrase);
 const notes=structuredClone(tracks[0].notes).sort((a,b)=>a.start-b.start);
 return {notes,end:Math.ceil(Math.max(0,...notes.map(n=>n.start+n.duration))*4)/4};
}
function storePhrase(phrase){
 stop();
 stepPhrase=phrase.end?phrase:null;
 replacing=-1;
 tracks[0].notes=structuredClone(phrase.notes);
 delete tracks[0].rowAccidentals;
 rememberSources();
 $('editTrack').value='0';
 render();
 status(tracks.slice(1).some(t=>t.notes.length)?'旋律已修改，按「重新生成」重新配樂。':'按琴鍵輸入旋律，再按「生成 Loop」。');
 $('phrase').scrollLeft=$('phrase').scrollWidth;
}
function appendStep(pitch){
 if(tracks[0].locked)return status('主旋律已鎖定，請按鎖頭解鎖。');
 const phrase=sourcePhrase();
 if(replacing>=0&&phrase.notes[replacing]&&pitch!=null){
  const n=phrase.notes[replacing];
  n.pitch=pitch;
  delete n.rowBase;
 }else{
  if(phrase.end>=beats())return status('小節已滿，可加長小節或點音名替換。');
  const duration=Math.min(+$('stepDuration').value,beats()-phrase.end);
  if(pitch!=null)phrase.notes.push({pitch,start:phrase.end,duration,velocity:.8});
  phrase.end+=duration;
 }
 storePhrase(phrase);
}
let suggestedTonality=null;
function refreshSuggestion(notes){
 suggestedTonality=arranger.suggestedKey(notes,+$('key').value,$('scale').value);
 const hint=$('keySuggestion');
 hint.hidden=!suggestedTonality;
 if(suggestedTonality){
  const {key,scale}=suggestedTonality;
  hint.querySelector('b').textContent=tonicNames[scale][key]+(scale==='minor'?'m':'');
 }
}
$('keySuggestion').onclick=()=>{
 if(!suggestedTonality)return;
 stop();
 oldKey=suggestedTonality.key;
 oldScaleMode=suggestedTonality.scale;
 $('key').value=oldKey;
 $('scale').value=oldScaleMode;
 selected=scale();
 clearTakes();
 drawKeys();
 drawPiano();
 render();
 status('已採用建議調性，原音高不變。按「生成 Loop」編配伴奏。');
};
function renderPhrase(){
 const {notes,end}=sourcePhrase();
 refreshSuggestion(notes);
 const target=$('phrase');
 target.replaceChildren();
 $('backspace').disabled=$('clearPhrase').disabled=!end||tracks[0].locked;
 $('example').hidden=end>0;
 if(!end){
  target.textContent='點擊上方琴鍵，或按 A S D F …';
  return;
 }
 let t=0;
 function rest(length){
  const label=document.createElement('span');
  label.textContent='𝄽 '+ +length.toFixed(2);
  target.append(label);
 }
 for(const [i,note] of notes.entries()){
  if(note.start>t+.01)rest(note.start-t);
  const b=document.createElement('button');
  b.textContent=noteName(note.pitch);
  b.title='點一下，再彈新音替換';
  b.setAttribute('aria-pressed',String(replacing===i));
  b.onclick=()=>{
   replacing=replacing===i?-1:i;
   for(const [j,btn] of target.querySelectorAll('button').entries())btn.setAttribute('aria-pressed',String(j===replacing));
   preview(note.pitch);
   status(replacing>=0?'彈新音替換，或再點一次取消。':'已取消選取');
  };
  target.append(b);
  t=Math.max(t,note.start+note.duration);
 }
 if(end>t+.01)rest(end-t);
}
function laneButton(title,icon,action,pressed){
 const b=document.createElement('button');
 b.title=title;
 b.setAttribute('aria-label',title);
 b.innerHTML=glyph(icon);
 if(pressed!=null)b.setAttribute('aria-pressed',String(pressed));
 b.onclick=action;
 return b;
}
function paintClip(button,t,index){
 const drum=t.instrument==='drums';
 button.replaceChildren();
 const pitches=t.notes.map(n=>n.pitch);
 const min=Math.min(...pitches),max=Math.max(...pitches);
 for(const n of t.notes){
  const block=document.createElement('i');
  const y=max>min?(max-n.pitch)/(max-min):.5;
  block.style.left=n.start/beats()*100+'%';
  block.style.width='max(3px, calc('+Math.min(beats()-n.start,drum?.18:n.duration)/beats()*100+'% - 2px))';
  block.style.top=(10+y*68)+'%';
  block.style.opacity=.55+n.velocity*.45;
  button.append(block);
 }
 if(!t.notes.length){
  const add=document.createElement('span');
  add.textContent=index===0?'＋ 點此畫旋律':'＋';
  button.append(add);
 }
}
function trackRow(t,i){
 const row=document.createElement('div');
 row.className='track';
 row.dataset.track=i;
 row.classList.toggle('muted',!!t.muted);
 const left=document.createElement('div');
 left.className='channel';
 const label=laneButton('音符編輯',['piano','guitar','bass','drum'][i],()=>openEditor(i));
 label.className='trackIcon';
 const group=document.createElement('div');
 group.className='voice';
 const name=document.createElement('button');
 name.textContent=t.name;
 name.onclick=label.onclick;
 const instrument=document.createElement('select');
 instrument.setAttribute('aria-label',t.name+'樂器');
 instrument.innerHTML=instrumentOptions(t.instrument);
 instrument.onchange=()=>{
  stop();
  t.instrument=instrument.value;
  render();
  preview(t.notes[0]?.pitch||60,t.instrument);
 };
 group.append(name,instrument);
 const volume=document.createElement('input');
 Object.assign(volume,{type:'range',min:0,max:1,step:.01,value:t.volume});
 volume.setAttribute('aria-label',t.name+'音量');
 volume.title=Math.round(t.volume*100)+'%';
 volume.oninput=()=>{
  t.volume=+volume.value;
  volume.title=Math.round(t.volume*100)+'%';
  updateMix();
 };
 const mute=laneButton('靜音','speaker',()=>{
  t.muted=!t.muted;
  updateMix();
  mute.innerHTML=glyph(t.muted?'mute':'speaker');
  mute.setAttribute('aria-pressed',String(!!t.muted));
  row.classList.toggle('muted',!!t.muted);
  recordState();
 },!!t.muted);
 mute.className='mute';
 const lock=laneButton('鎖定','unlock',()=>{
  clearTakes();
  t.locked=!t.locked;
  lock.innerHTML=glyph(t.locked?'lock':'unlock');
  lock.setAttribute('aria-pressed',String(!!t.locked));
  updateMix();
  renderPhrase();
  updateArrangeControls();
  recordState();
 },t.locked);
 lock.innerHTML=glyph(t.locked?'lock':'unlock');
 left.append(label,group,volume,mute,lock);
 const clip=document.createElement('button');
 clip.className='clip';
 clip.setAttribute('aria-label',t.name+' · 音符編輯');
 clip.title=t.name+' · 音符編輯';
 clip.onclick=label.onclick;
 paintClip(clip,t,i);
 row.append(left,clip);
 return row;
}
function chordChoices(){
 const tones=$('scale').value==='custom'?[...new Set(selected)].sort((a,b)=>a-b):scale();
 const choices=tones.map((root,i)=>({root,chord:[...new Set([root,tones[(i+2)%tones.length],tones[(i+4)%tones.length]])]}));
 if($('scale').value!=='custom'){
  for(let root=0;root<12;root++){
   for(const ints of [[0,4,7],[0,3,7],[0,4,7,10],[0,3,7,10],[0,4,7,11]]){
    const option={root,chord:ints.map(d=>(root+d)%12)};
    if(!choices.some(s=>triadName(s)===triadName(option)))choices.push(option);
   }
  }
 }
 return {tones,choices};
}
function changeChord(bar,index,choice){
 const wasPlaying=playing;
 const wasBacking=playbackFromTrack===1;
 stop();
 const before=harmonyChart[bar][index];
 const previous=harmonyChart[bar][index-1]||harmonyChart[bar-1]?.at(-1);
 const next=harmonyChart[bar][index+1]||harmonyChart[bar+1]?.[0]||($('loop').checked?harmonyChart[0][0]:null);
 const melody=tracks[0].notes.filter(n=>n.start<(bar+1)*4&&n.start+n.duration>bar*4);
 const section=resolveSection(choice,before.from,before.to,previous?.pitches,melody);
 tracks=writeHarmony(generationSettings(),bar,section,next,chordChoices().tones);
 harmonyChart[bar][index]=section;
 rememberSources();
 render();
 status(tracks[2].locked?'和弦已更新，低音已鎖定。':'已更新此處的和弦與低音。');
 if(wasPlaying)play(wasBacking);
 else for(const p of section.pitches)preview(p,tracks[1].instrument);
}
function paintMeasures(){
 const area=$('measure');
 area.replaceChildren();
 $('sequence').style.setProperty('--bars',+$('bars').value);
 const {choices}=chordChoices();
 for(let i=0;i<+$('bars').value;i++){
  const bar=document.createElement('div');
  const number=document.createElement('span');
  number.textContent=String(i+1).padStart(2,'0');
  bar.append(number);
  for(const [j,section] of (harmonyChart[i]||[]).entries()){
   const select=document.createElement('select');
   select.title='更換和弦';
   select.setAttribute('aria-label','更換和弦 '+(i+1)+' · '+(j+1));
   select.disabled=tracks[1].locked;
   const allowed=[section,...choices.filter(c=>triadName(c)!==triadName(section))];
   allowed.forEach((s,index)=>select.add(new Option(triadName(s),index)));
   select.onchange=()=>changeChord(i,j,allowed[+select.value]);
   bar.append(select);
  }
  area.append(bar);
 }
}
function refreshStudio(){
 syncSources();
 paintTakes();
 updateArrangeControls();
 renderPhrase();
 paintMeasures();
 $('tracks').replaceChildren(...tracks.map(trackRow));
 $('regenTrack').disabled=tracks[+$('editTrack').value].locked;
 recordState();
}
function render(){
 const i=+$('editTrack').value;
 $('editTrack').replaceChildren(...tracks.map((t,i)=>new Option(t.name,i)));
 $('editTrack').value=i;
 drawRoll();
}
