const icons={
 undo:'M8 4 3 9l5 5M3 9h12a6 6 0 0 1 0 12H9',
 redo:'m16 4 5 5-5 5m5-5H9a6 6 0 0 0 0 12h6',
 folder:'M3 8V5q0-1 1-1h6l3 3h7q1 0 1 1v2M3 9h19l-2 10q0 1-2 1H4q-2 0-2-2V9Z',
 download:'M12 3v11m-5-5 5 5 5-5M4 15v5h16v-5',
 upload:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
 piano:'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM8 4v16M16 4v16M7 5v7h2V5M15 5v7h2V5',
 scale:'M4 18v-5m5 5V9m5 9V5m5 13V2',
 pen:'M4 20l1-5L17 3l4 4L9 19l-5 1ZM14 6l4 4',
 mic:'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6',
 code:'m7 7-5 5 5 5m10-10 5 5-5 5m-4-14-3 18',
 pause:'M9 6v12M15 6v12',record:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
 spark:'M10 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9Zm9-2v6m-3-3h6m-3 12v5m-2.5-2.5h5',
 erase:'M9 5h13v14H9l-7-7ZM12 9l6 6m-6 0 6-6',
 trash:'M3 6h18M9 3h6M6 6l1 15h10l1-15m-8 4v7m4-7v7',
 wave:'M2 10v4m4-8v12m4-15v18m4-14v10m4-12v14m4-10v6',
 sliders:'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 1 4 0 2 2 0 1 1-4 0m6 10a2 2 0 1 1 4 0 2 2 0 1 1-4 0',
 shuffle:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3',
 play:'M6 4v16l14-8Z',stop:'M5 5h14v14H5Z',
 loop:'m16 2 4 4-4 4M20 6H8q-5 0-5 5m5 11-4-4 4-4m-4 4h12q5 0 5-5',
 phones:'M3 17V12a9 9 0 1 1 18 0v5m-18-4h5v7H5q-2 0-2-3Zm18 0h-5v7h3q2 0 2-3Z',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3v.1',
 plus:'M5 12h14M12 5v14',close:'M5 5l14 14M5 19 19 5',
 speaker:'M3 9h4l5-4v14l-5-4H3ZM16 9q3 3 0 6m3-9q6 6 0 12',
 mute:'M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m-6 0 6-6',
 lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
 unlock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8-1m-4 9v2',
 bass:'M2 12h4l3-8 5 16 3-8h5',
 guitar:'m13 9 6-6 2 2-6 6q2 5-3 5c-1 6-7 6-9 2s0-6 4-7q1-4 6-2Zm-5 6 1 1m2-4 1 1',
 drum:'M3 10q9 4 18 0v8q-9 4-18 0Zm0 0q9-4 18 0M6 2l5 6m8-5-5 6m-9 3 4 7 3-6 4 6 3-7'
};
function glyph(name){
 return `<svg viewBox="0 0 24 24" width="18" height="18" fill="${['play','stop','record'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
}
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',glyph(el.dataset.icon)));

const dialog=()=>document.querySelector('dialog[open]');
function openDialog(id){
 if(dialog()?.id===id)return;
 if(dialog())dialog().close();
 $(id).querySelector('.message').textContent='';
 $(id).showModal();
 $(id).scrollTop=0;
}
function openEditor(i,tools=false){
 $('editTrack').value=i;
 $('artTo').value=beats();
 $('artFrom').value=0;
 openDialog('editor');
 $('performancePanel').open=tools;
 drawRoll();
 if(tools)$('performancePanel').scrollIntoView({block:'start'});
 else $('editor').scrollTop=0;
}
document.querySelectorAll('dialog').forEach(d=>{
 const close=laneButton('關閉','close',()=>dismiss(d));
 close.className='close';
 d.prepend(close);
 const message=document.createElement('div');
 message.className='message';
 message.setAttribute('role','status');
 d.append(message);
 d.oncancel=e=>{e.preventDefault();dismiss(d)};
 d.onclick=e=>{
  const r=d.getBoundingClientRect();
  if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dismiss(d);
 };
});
function dismiss(d){
 if(d===$('sourceDialog')){
  if(humRecorder?.state==='recording')finishHum();
  $('humAudio').pause();
  stop();
 }
 if(d===$('editor')) {
  if(!commitText())return;
  $('noteContext').hidden=true;
  if(audition>=0)stop();
 }
 d.close();
}
document.querySelectorAll('[data-dialog]').forEach(b=>b.onclick=()=>openDialog(b.dataset.dialog));
const sourcesUI={mic:'humPanel',file:'musicImportPanel',ai:'exchange'};
function setInputMethod(method){
 if(method in sourcesUI){
  Object.entries(sourcesUI).forEach(([k,id])=>$(id).hidden=k!==method);
  openDialog('sourceDialog');
  return;
 }
 if(method==='mouse'){openEditor(0);return}
 const auto=method==='auto';
 if(auto&&keyboardRecording)finishKeyboard();
 releaseKeyboard();
 $('mode').value=auto?'auto':'manual';
 $('scalePanel').hidden=!auto;
 $('keyboardPanel').hidden=auto;
 updateArrangeControls();
 document.querySelectorAll('[data-method]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.method===method)));
 syncTonality();
}
document.querySelectorAll('[data-method]').forEach(b=>b.onclick=()=>{
 setInputMethod(b.dataset.method);
 if(b.dataset.method==='auto')status('選音階或自行點選用音，生成整套 Loop。');
 if(b.dataset.method==='keyboard')status('按琴鍵輸入旋律，再按「生成 Loop」。');
});
for(const b of document.querySelectorAll('[data-take]'))b.onclick=()=>selectTake(+b.dataset.take);
for(const b of document.querySelectorAll('[data-arrange]'))b.onclick=()=>{
 if(b.dataset.arrange!=='preserve'&&tracks[0].locked)return status('請先解鎖主旋律，才能變更旋律或節奏。');
 melodyMode=b.dataset.arrange;
 updateArrangeControls();
 recordState();
 if(melodyMode==='rhythm')return status('保留音高與順序，每次生成都會重編節奏與伴奏。');
 status(melodyMode==='develop'?'已保留原句，從下一小節開始延伸。':'生成時會套用輸入的原始音高與節奏。');
};
for(const id of ['density','rests'])$(id).oninput=updateArrangeControls;
$('balanceSamples').onchange=()=>{
 if(playing)play(playbackFromTrack===1,audition);
};
$('alternate').onclick=()=>generate({backing:true});
$('regenTrack').onclick=()=>generate({only:+$('editTrack').value});
$('example').onclick=()=>{
 if(tracks[0].locked)return status('主旋律已鎖定，請按鎖頭解鎖。');
 const pool=$('scale').value==='custom'?selected:scale();
 const pitches=pool.map(p=>60+ +$('key').value+(p- +$('key').value+12)%12).sort((a,b)=>a-b);
 const end=4,notes=[[0,0,1],[2,1,.5],[4,1.5,1],[5,2.5,.5],[4,3,1]].map(([d,start,duration])=>
  ({pitch:pitches[d%pitches.length],start,duration,velocity:.8}));
 storePhrase({notes,end});
 generate();
};
$('insertRest').onclick=()=>appendStep(null);
$('backspace').onclick=()=>{
 const phrase=sourcePhrase();
 const last=phrase.notes.at(-1);
 const tail=last?last.start+last.duration:0;
 if(phrase.end-tail>.01)phrase.end=Math.max(tail,phrase.end- +$('stepDuration').value);
 else if(last){
  phrase.notes.pop();
  phrase.end=Math.max(last.start,...phrase.notes.map(n=>n.start+n.duration));
 }
 storePhrase(phrase);
};
$('clearPhrase').onclick=()=>storePhrase({notes:[],end:0});
$('liveMode').onclick=()=>{
 if(keyboardRecording)finishKeyboard();
 releaseKeyboard();
 const active=$('liveTools').hidden;
 $('liveTools').hidden=!active;
 $('stepTools').hidden=active;
 $('liveMode').setAttribute('aria-pressed',String(active));
 $('stepDuration').parentElement.hidden=$('insertRest').hidden=active;
 if(active){$('editTrack').value=$('recordTarget').value;drawRoll()}
};
$('mixTools').onclick=()=>openEditor(+$('editTrack').value,true);
$('playEditor').onclick=()=>{if(commitText())play()};
$('hearTrack').onclick=()=>{if(commitText())play(false,+$('editTrack').value)};
$('endPreview').onclick=stop;
$('undo').onclick=()=>rewind(true);
$('redo').onclick=()=>rewind(false);
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.repeat||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
 if(e.code==='Space'&&!dialog()&&!e.ctrlKey&&!e.altKey){
  e.preventDefault();
  $('play').click();
 }
 if((e.metaKey||e.ctrlKey)&&['KeyZ','KeyY'].includes(e.code)){
  e.preventDefault();rewind(e.code==='KeyZ'&&!e.shiftKey);
 }
 if(dialog()===$('editor')&&selectedRollNote&&['Delete','Backspace'].includes(e.key)){
  e.preventDefault();changeRollNote('delete');
 }
});
document.addEventListener('change',e=>{
 if(e.target.matches('input,select')&&!['uiLanguage','mode'].includes(e.target.id))recordState();
});
const openFile=$('file').onchange;
$('file').onchange=async e=>{
 if(!e.target.files.length)return;
 setInputMethod('ai');
 await openFile(e);
};
const loadComposition=load;
load=raw=>{
 loadComposition(raw);
 if(dialog()===$('sourceDialog'))dialog().close();
};
for(const [id,result] of [['applyHum','humStatus'],['keyboardApply','keyboardStatus']]){
 const handler=$(id).onclick;
 $(id).onclick=e=>{
  handler(e);
  if(window.uiSourceText($(result)).startsWith('已採用')){
   if(dialog()===$('sourceDialog'))dialog().close();
   setInputMethod('keyboard');
   status('已採用旋律，按「生成 Loop」編配其他音軌。');
  }
 };
}
$('velocity').oninput=()=>$('velocityOut').value=$('velocity').value;
function setTouch(range){
 const track=tracks[+$('editTrack').value];
 const from=+$('artFrom').value,to=+$('artTo').value;
 if(range&&(from<0||from>=to||to>beats()))return status('請輸入有效拍數範圍，結束拍不可超過作品長度。');
 const notes=track.notes.filter(n=>range?n.start>=from&&n.start<to:n===selectedRollNote);
 if(!notes.length)return status('請先選取音符或調整拍數範圍。');
 stop();
 for(const note of notes){
  note.touch=$('touch').value;
  note.velocity=+$('velocity').value/100;
 }
 drawRoll();
 if(!range)previewWrittenNote(track,notes[0]);
 status('演奏表情與力度已更新。');
}
$('applyRange').onclick=()=>setTouch(true);
$('applyTouch').onclick=()=>setTouch(false);
$('mode').value='manual';
setInputMethod('keyboard');
rememberSources();
render();
const blank=JSON.stringify(project());
$('resetProject').onclick=()=>{
 load(blank);$('version').textContent='';$('projectDialog').close();
 status('按琴鍵輸入旋律，再按「生成 Loop」。');
};

$('ensemble').onchange=()=>{stop();tracks[+$('editTrack').value].ensemble=+$('ensemble').value;recordState()};
$('recordTarget').onchange=()=>{$('editTrack').value=$('recordTarget').value;drawRoll()};

$('resetText').onclick=()=>showNoteText(renderedNoteText);
window.addEventListener('resize',()=>{
 if($('editor').open && $('noteEditor').value===renderedNoteText)drawRoll();
});
for(const id of ['keyboardOctave','stepDuration','key','scale','mood','genre','bars']){
 $(id).addEventListener('change',event=>event.target.blur());
}
