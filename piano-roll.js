let selectedRollNote=null,rollTrack=-1;
function stepWidth(){return Math.max(10,Math.floor((($('rollWrap').clientWidth||950)-48)/(beats()*4)))}
function touchUI(){
 if(!selectedRollNote)return;
 $('touch').value=selectedRollNote.touch||'normal';
 $('velocityOut').value=$('velocity').value=Math.max(1,Math.round(selectedRollNote.velocity*100));
}

function rollLabel(){touchUI();const tr=tracks[+$('editTrack').value];if(!tr.notes.includes(selectedRollNote))selectedRollNote=null;$('selectedNoteLabel').textContent=selectedRollNote?`${rollNoteName(selectedRollNote)} · 第 ${+selectedRollNote.start.toFixed(3)} 拍 · 長 ${+selectedRollNote.duration.toFixed(3)} 拍${selectedRollNote.articulation==='pizzicato'?' · 撥弦':''}`:'右鍵音符可選取；拖右端調整音長';['noteDown','noteUp','noteShorter','noteLonger','noteDelete'].forEach(id=>$(id).disabled=!selectedRollNote)}
function selectRollNote(note){selectedRollNote=note;drawCompactRoll()}
function contextRoll(e,note){e.preventDefault();e.stopPropagation();selectRollNote(note);$('noteContext').hidden=false;$('noteContext').style.left=Math.min(e.clientX,window.innerWidth-150)+'px';$('noteContext').style.top=Math.min(e.clientY,window.innerHeight-220)+'px'}
function changeRollNote(action){const tr=tracks[+$('editTrack').value];if(!selectedRollNote||!tr.notes.includes(selectedRollNote))return;keepEditedMelody();stop();if(action==='delete'){tr.notes=tr.notes.filter(n=>n!==selectedRollNote);selectedRollNote=null}else if(action==='up'||action==='down'){selectedRollNote.pitch=Math.max(24,Math.min(108,selectedRollNote.pitch+(action==='up'?1:-1)));delete selectedRollNote.rowBase;if(tr.instrument!=='drums'){let root=(+$('rollOctave').value+1)*12;if(selectedRollNote.pitch<root||selectedRollNote.pitch>root+12)$('rollOctave').value=Math.max(1,Math.min(6,Math.floor(selectedRollNote.pitch/12)-1))}preview(selectedRollNote.pitch,tr.instrument)}else selectedRollNote.duration=Math.min(beats()-selectedRollNote.start,Math.max(.0625,selectedRollNote.duration*(action==='shorter'?.5:2)));$('noteContext').hidden=true;drawCompactRoll()}
function rollNoteName(n){if(Number.isInteger(n.rowBase)&&Math.abs(n.pitch-n.rowBase)<=1)return rowPitchName(n.rowBase,n.pitch-n.rowBase);return noteName(n.pitch)}
function rowShift(track,base){if(track.rowAccidentals?.[base]!==undefined)return track.rowAccidentals[base];const row=track.notes.filter(n=>n.rowBase===base);return row.length&&row.every(n=>n.pitch===row[0].pitch)?row[0].pitch-base:signatureShift(base)}
function rowPitchName(base,shift){const name=names[base%12]+(Math.floor(base/12)-1),octave=name.slice(-1),letter=name.slice(0,-1);return letter+(shift===1?'♯':shift===-1?'♭':'')+octave}
function cycleRowPitch(base){const tr=tracks[+$('editTrack').value];stop();const old=rowShift(tr,base),choices=[0,5].includes(base%12)?[0,1]:[4,11].includes(base%12)?[0,-1]:[0,1,-1],next=choices[(Math.max(0,choices.indexOf(old))+1)%choices.length];tr.rowAccidentals={...(tr.rowAccidentals||{}),[base]:next};let count=0;for(const n of tr.notes){const natural=tonalBase(n.pitch);if((n.rowBase??natural)===base){n.rowBase=base;n.pitch=base+next;count++}}if(count)keepEditedMelody();drawCompactRoll();preview(base+next,tr.instrument);status('整列已改為 '+rowPitchName(base,next)+'，更新 '+count+' 個音；新增音符也沿用。')}
function editorPitches(tr,root,compact){
 if(tr.instrument==='drums')return [42,38,36];
 if($('rollDisplay').value==='fit' && tr.notes.length){
  const pitches=tr.notes.map(n=>n.pitch);
  const low=Math.max(24,Math.floor(Math.min(...pitches)/12)*12);
  const high=Math.min(108,Math.max(low+12,Math.ceil(Math.max(...pitches)/12)*12));
  return Array.from({length:high-low+1},(_,i)=>high-i);
 }
 return (compact?[12,11,9,7,5,4,2,0]:Array.from({length:13},(_,i)=>12-i)).map(p=>root+p);
}
function drawCompactRoll(){refreshStudio();syncPerformance();const index=+$('editTrack').value,tr=tracks[index];$('ensemble').value=tr.ensemble||1;if(index!==rollTrack){rollTrack=index;selectedRollNote=null;if(tr.notes.length){const pitches=tr.notes.map(n=>n.pitch).sort((a,b)=>a-b),median=pitches[Math.floor(pitches.length/2)];$('rollOctave').value=Math.max(1,Math.min(6,Math.floor(median/12)-1))}}const drum=tr.instrument==='drums',root=(+$('rollOctave').value+1)*12,compact=$('rollDisplay').value==='compact',pitches=editorPitches(tr,root,compact),steps=beats()*4,naturalFloor=p=>{if(!compact||drum)return p;return tonalBase(p)},rowOf=n=>compact&&!drum&&Number.isInteger(n.rowBase)?n.rowBase:naturalFloor(n.pitch),visible=tr.notes.filter(n=>pitches.includes(rowOf(n)));$('roll').style.gridTemplateColumns=`46px repeat(${steps},${stepWidth()}px)`;$('roll').innerHTML='';$('roll').classList.add('compact-roll');for(const pitch of pitches){const label=document.createElement(drum||!compact?'div':'button');label.className='pitch sticky-pitch';const shift=rowShift(tr,pitch);label.textContent=drum?{36:'大鼓',38:'小鼓',42:'鈸'}[pitch]:compact?rowPitchName(pitch,shift):noteName(pitch);if(compact&&!drum){label.title=[0,5].includes(pitch%12)?'整列切換：原音 → 升半音 → 原音':[4,11].includes(pitch%12)?'整列切換：原音 → 降半音 → 原音':'整列切換：原音 → 升半音 → 降半音 → 原音';label.onclick=()=>cycleRowPitch(pitch)}$('roll').append(label);for(let step=0;step<steps;step++){const c=document.createElement('div'),starts=visible.filter(n=>rowOf(n)===pitch&&Math.floor((n.start+.000001)*4)===step),tails=visible.some(n=>rowOf(n)===pitch&&n.start<step/4&&n.start+n.duration>step/4);c.className='cell'+(tails?' tail':'')+(step%16===0?' bar':'');c.dataset.step=step;c.onclick=()=>{if(starts.length){selectRollNote(starts[0]);return}const covering=visible.find(n=>rowOf(n)===pitch&&n.start<step/4&&n.start+n.duration>step/4);if(covering){selectRollNote(covering);return}stop();const n={pitch:pitch+(compact&&!drum?rowShift(tr,pitch):0),...(compact&&!drum?{rowBase:pitch}:{}),start:step/4,duration:Math.min(+$('duration').value,beats()-step/4),velocity:.8};tr.notes.push(n);keepEditedMelody();selectRollNote(n);preview(n.pitch,tr.instrument)};for(const n of starts){const chip=document.createElement('button');chip.className='note-chip'+(n===selectedRollNote?' selected':'')+(n.pitch!==pitch?' accidental':'');chip.textContent=drum?'●':rollNoteName(n);chip.title=`${noteName(n.pitch)} · ${n.start.toFixed(3)} 拍 / ${n.duration.toFixed(3)} 拍`;chip.onclick=e=>{e.stopPropagation();selectRollNote(n);previewWrittenNote(tr,n)};chip.style.left=((n.start*4-step)*stepWidth())+'px';chip.style.width=Math.max(9,n.duration*stepWidth()*4-2)+'px';const handle=document.createElement('span');handle.className='note-resize';handle.title='拖曳改音長；點一下選取音符';handle.textContent='⋮';handle.onpointerdown=e=>resizeRollNote(e,n,chip,handle);handle.onclick=e=>{e.stopPropagation();selectRollNote(n)};chip.append(handle);chip.oncontextmenu=e=>contextRoll(e,n);c.append(chip)}c.oncontextmenu=e=>{const n=starts[0]||visible.find(n=>rowOf(n)===pitch&&n.start<step/4&&n.start+n.duration>step/4);if(n)contextRoll(e,n);else e.preventDefault()};$('roll').append(c)}}rollLabel();$('rollHint').textContent=`目前 ${pitches.length} 列。${tr.notes.length-visible.length>0?'有 '+(tr.notes.length-visible.length)+' 個音在其他八度，切換上方八度可見。':''}${compact&&!drum?'左側音名固定。點音名整列切換：C/F 不降，E/B 不升，其餘可升可降；升降音以琥珀色標示。':''}`;showNoteText(tr.notes.slice().sort((a,b)=>a.start-b.start).map(n=>`${rollNoteName(n).replace('♯','#').replace('♭','b')}@${+n.start.toFixed(6)}/${+n.duration.toFixed(6)}${n.articulation?':'+n.articulation:''}`).join(' '))}
function drawRoll(){drawCompactRoll()}$('editTrack').onchange=drawCompactRoll;$('rollOctave').onchange=()=>{if($('rollDisplay').value==='fit')$('rollDisplay').value='chromatic';selectedRollNote=null;drawCompactRoll()};$('rollDisplay').onchange=drawCompactRoll;for(const [id,action]of Object.entries({noteDown:'down',noteUp:'up',noteShorter:'shorter',noteLonger:'longer',noteDelete:'delete'}))$(id).onclick=()=>changeRollNote(action);document.querySelectorAll('[data-note-action]').forEach(button=>button.onclick=()=>changeRollNote(button.dataset.noteAction));document.addEventListener('click',e=>{if(!$('noteContext').contains(e.target))$('noteContext').hidden=true});window.addEventListener('scroll',()=>$('noteContext').hidden=true,true);

function setRollDuration(value){
  $('duration').value=String(value);
  if(selectedRollNote){keepEditedMelody();stop();selectedRollNote.duration=Math.min(value,beats()-selectedRollNote.start);drawCompactRoll()}
  document.querySelectorAll('[data-duration]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.duration===value)));
}
document.querySelectorAll('[data-duration]').forEach(b=>b.onclick=()=>setRollDuration(+b.dataset.duration));
function resizeRollNote(e,n,chip,handle){
  if(e.button!==0)return;
  e.preventDefault();e.stopPropagation();stop();selectedRollNote=n;rollLabel();
  const x=e.clientX,initial=n.duration;let moved=false;
  handle.setPointerCapture(e.pointerId);
  handle.onpointermove=ev=>{
    if(Math.abs(ev.clientX-x)<3&&!moved)return;
    if(!moved)keepEditedMelody();
    moved=true;
    n.duration=Math.min(beats()-n.start,Math.max(.25,Math.round((initial+(ev.clientX-x)/(stepWidth()*4))*4)/4));
    chip.style.width=Math.max(9,n.duration*stepWidth()*4-2)+'px';rollLabel();
  };
  const finish=ev=>{ev.stopPropagation();handle.onpointermove=null;handle.onpointerup=null;handle.onpointercancel=null;drawCompactRoll()};
  handle.onpointerup=finish;handle.onpointercancel=finish;
}
