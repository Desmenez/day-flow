import type { MiniApp } from '@/features/markdown/mini-app';
import type { Language } from '@/i18n/translate';

import { buildTool } from './tool-kit';

/** The mini apps of the ready-made templates. `tools.test.ts` uses each one. */

type Words = Record<Language, Record<string, string>>;

const SERVINGS: Words = {
  en: { one: '{n} serving', many: '{n} servings', less: 'Fewer servings', more: 'More servings' },
  th: { one: '{n} ที่', many: '{n} ที่', less: 'ลดจำนวนที่', more: 'เพิ่มจำนวนที่' },
};

/** Amounts for any number of people. */
export const servings = (
  language: Language,
  title: string,
  base: number,
  /** The name, the amount for `base` servings, and its unit. */
  items: [name: string, amount: number, unit: string][],
): MiniApp =>
  buildTool({
    title,
    language,
    data: { base, items },
    words: SERVINGS[language],
    body: `<div class="c r"><button id="less">−</button><div id="count" class="g x b" aria-live="polite"></div><button id="more">+</button></div>
<div id="list" class="l"></div>`,
    script: `
var state=load(),n=state.n||D.base;
function amount(x){
  if(x>=100)return show(Math.round(x/5)*5);
  if(x>=10)return show(Math.round(x));
  var q=Math.max(1,Math.round(x*4)),whole=Math.floor(q/4),part=['','¼','½','¾'][q%4];
  return (whole||!part?whole:'')+part;
}
function draw(){
  $('count').textContent=say(n===1?D.t.one:D.t.many,{n:n});
  $('less').disabled=n<=1;$('more').disabled=n>=20;
  $('list').textContent='';
  D.items.forEach(function(i){add($('list'),add(el('div','r'),el('span','g',i[0]),el('span','n',amount(i[1]*n/D.base)+(i[2]?' '+i[2]:''))))});
}
function change(by){n=Math.min(20,Math.max(1,n+by));save({n:n});draw()}
$('less').onclick=function(){change(-1)};$('more').onclick=function(){change(1)};
$('less').setAttribute('aria-label',D.t.less);$('more').setAttribute('aria-label',D.t.more);
draw();`,
  });

const TIMERS: Words = {
  en: {
    start: 'Start',
    pause: 'Pause',
    reset: 'Reset',
    done: 'Done!',
    hint: 'Keep this page open to hear the sound.',
  },
  th: {
    start: 'เริ่ม',
    pause: 'พัก',
    reset: 'เริ่มใหม่',
    done: 'ครบแล้ว!',
    hint: 'เปิดหน้านี้ไว้เพื่อให้ได้ยินเสียงเตือน',
  },
};

/** Several countdowns, each with its own button. */
export const timers = (
  language: Language,
  title: string,
  items: [name: string, minutes: number][],
): MiniApp =>
  buildTool({
    title,
    language,
    data: { items },
    words: TIMERS[language],
    body: `<div id="list" class="l"></div><p id="hint" class="m"></p>`,
    script: `
var state=load(),today=dayOf(new Date());
if(state.day!==today)state={day:today,runs:{}};
$('hint').textContent=D.t.hint;
var rows=D.items.map(function(item,at){
  var full=item[1]*60,time=el('div','n b'),go,row;
  function run(){return state.runs[at]||{left:full}}
  function left(){var r=run();return r.end?(r.end-Date.now())/1000:r.left}
  function draw(){
    var l=left(),r=run();
    if(r.end&&l<=0){state.runs[at]={left:0};save(state);beep(true);l=0;r=run()}
    time.textContent=l<=0?D.t.done:clock(l);
    time.style.color=l<=0?'var(--accent)':'';
    go.textContent=l<=0?D.t.reset:r.end?D.t.pause:D.t.start;
    go.className=r.end||l<=0?'':'p';
    go.setAttribute('aria-label',go.textContent+': '+item[0]);
  }
  go=btn('','p',function(){
    var l=left(),r=run();
    if(l<=0)delete state.runs[at];
    else state.runs[at]=r.end?{left:l}:{end:Date.now()+l*1000};
    save(state);beep(false);draw();
  });
  row=add(el('div','r'),add(el('div','g'),el('div','',item[0]),time),go);
  add($('list'),row);
  return draw;
});
function tick(){rows.forEach(function(draw){draw()})}
tick();setInterval(tick,250);`,
  });

const INTERVALS: Words = {
  en: {
    start: 'Start',
    pause: 'Pause',
    go: 'Continue',
    next: 'Next',
    again: 'Start again',
    then: 'Then: {name}',
    last: 'The last one',
    round: 'Round {n} of {all}',
    step: '{n} of {all}',
    done: 'Well done!',
    work: 'Work',
    rest: 'Rest',
    less: 'Shorter',
    more: 'Longer',
    total: '{time} in all',
  },
  th: {
    start: 'เริ่ม',
    pause: 'พัก',
    go: 'ทำต่อ',
    next: 'ถัดไป',
    again: 'เริ่มใหม่',
    then: 'ต่อไป: {name}',
    last: 'รายการสุดท้าย',
    round: 'รอบที่ {n} จาก {all}',
    step: '{n} จาก {all}',
    done: 'เก่งมาก!',
    work: 'ทำ',
    rest: 'พัก',
    less: 'สั้นลง',
    more: 'นานขึ้น',
    total: 'รวม {time}',
  },
};

type Interval = [name: string, seconds: number, kind?: 'rest'];

/** Goes through steps by itself, with a sound at each change. */
export const intervals = (
  language: Language,
  title: string,
  steps: Interval[],
  {
    rounds = 1,
    canChange = false,
  }: {
    rounds?: number;
    /** Lets the user change how long all work and all rest takes. */ canChange?: boolean;
  } = {},
): MiniApp =>
  buildTool({
    title,
    language,
    data: { steps, rounds, canChange },
    words: INTERVALS[language],
    body: `<div class="c x"><div id="where" class="m"></div>
<svg viewBox="0 0 200 200" width="200" height="200" aria-hidden="true"><circle cx="100" cy="100" r="88" fill="none" stroke="var(--line)" stroke-width="12"/><circle id="ring" cx="100" cy="100" r="88" fill="none" stroke="var(--accent)" stroke-width="12" stroke-linecap="round" stroke-dasharray="553" transform="rotate(-90 100 100)"/><text id="time" x="100" y="116" text-anchor="middle" font-size="46" font-weight="700" fill="var(--text)"></text></svg>
<div id="name" class="b" style="font-size:20px" aria-live="polite"></div><div id="then" class="m"></div></div>
<div class="r"><button id="go" class="p g"></button><button id="skip"></button></div><div id="set"></div>`,
    script: `
var set=load(),at=0,left=0,end=0,isDone=false,lastBeep=0;
function length(s){return D.canChange?(s[2]==='rest'?set.rest||s[1]:set.work||s[1]):s[1]}
var list=[];
for(var r=1;r<=D.rounds;r++)D.steps.forEach(function(s){list.push({step:s,round:r})});
if(D.rounds>1&&list[list.length-1].step[2]==='rest')list.pop();
function draw(){
  var now=list[at],all=length(now.step),l=end?(end-Date.now())/1000:left;
  $('where').textContent=D.rounds>1?say(D.t.round,{n:now.round,all:D.rounds}):say(D.t.step,{n:at+1,all:list.length});
  $('time').textContent=isDone?'✓':clock(l);
  $('ring').setAttribute('stroke-dashoffset',isDone?0:553*(1-Math.min(1,Math.max(0,l/all))));
  $('ring').setAttribute('stroke',now.step[2]==='rest'&&!isDone?'var(--blue)':'var(--accent)');
  var name=isDone?D.t.done:now.step[0];
  if($('name').textContent!==name)$('name').textContent=name;
  var next=list[at+1];
  $('then').textContent=isDone?'':next?say(D.t.then,{name:next.step[0]}):D.t.last;
  $('go').textContent=isDone?D.t.again:end?D.t.pause:left<all||at?D.t.go:D.t.start;
  $('skip').textContent=D.t.next;$('skip').disabled=isDone;
}
function reset(){at=0;end=0;isDone=false;left=length(list[0].step);draw()}
function forward(from){
  if(at===list.length-1){isDone=true;end=0;beep(true);return}
  at+=1;left=length(list[at].step);
  if(end)end=from+left*1000;
}
function tick(){
  if(!end)return;
  var moved=false;
  while(end&&Date.now()>=end){forward(end);moved=true}
  if(moved&&!isDone)beep(true);
  var l=Math.ceil((end-Date.now())/1000);
  if(end&&l<=3&&l!==lastBeep){beep(false)}
  lastBeep=l;draw();
}
$('go').onclick=function(){
  if(isDone){reset();return}
  if(end){left=(end-Date.now())/1000;end=0}else{end=Date.now()+left*1000;beep(false)}
  draw();
};
$('skip').onclick=function(){forward(Date.now());draw()};
if(D.canChange){
  var total=el('p','m x');
  var line=function(kind){
    var first=D.steps.filter(function(s){return (s[2]==='rest')===(kind==='rest')})[0];
    if(!first)return;
    var value=el('span','n');
    var change=function(by){set[kind]=Math.min(180,Math.max(5,(set[kind]||first[1])+by));save(set);reset();write()};
    var write=function(){value.textContent=clock(set[kind]||first[1]);var sum=0;list.forEach(function(i){sum+=length(i.step)});total.textContent=say(D.t.total,{time:clock(sum)})};
    var label=D.t[kind];
    add($('set'),add(el('div','r'),el('span','g',label),btn('−','s',function(){change(-5)},label+': '+D.t.less),value,btn('+','s',function(){change(5)},label+': '+D.t.more)));
    write();
  };
  total.style.margin='0';$('set').className='c l';$('set').style.marginTop='12px';line('work');line('rest');add($('set'),total);
}
reset();setInterval(tick,200);`,
  });

const CARDS: Words = {
  en: {
    flip: 'Show the answer',
    again: 'Again',
    know: 'I know it',
    left: '{n} left',
    done: 'You know them all today!',
    restart: 'Practise again',
    front: 'New word',
    back: 'Meaning',
    add: 'Add',
    all: 'All words',
    remove: 'Remove',
    empty: 'Add your first word below.',
  },
  th: {
    flip: 'ดูคำตอบ',
    again: 'อีกครั้ง',
    know: 'จำได้แล้ว',
    left: 'เหลือ {n} คำ',
    done: 'วันนี้จำได้ครบแล้ว!',
    restart: 'ฝึกอีกรอบ',
    front: 'คำใหม่',
    back: 'ความหมาย',
    add: 'เพิ่ม',
    all: 'คำทั้งหมด',
    remove: 'ลบ',
    empty: 'เพิ่มคำแรกด้านล่าง',
  },
};

/** Words to turn over. The user can add their own. */
export const cards = (
  language: Language,
  title: string,
  words: [front: string, back: string][],
): MiniApp =>
  buildTool({
    title,
    language,
    data: { words },
    words: CARDS[language],
    body: `<div class="c x"><div id="left" class="m"></div><div id="front" class="b" style="font-size:28px;padding:18px 0 6px"></div><div id="back" style="min-height:34px" aria-live="polite"></div></div>
<div id="keys" class="r"></div>
<form id="form" class="c" style="margin-top:12px"><div class="r"><input id="f" maxlength="80"><input id="b" maxlength="80"></div><button id="add" class="p" style="width:100%;margin-top:10px"></button></form>
<details><summary id="all" style="padding:12px 0"></summary><div id="list" class="l"></div></details>`,
    script: `
var state=load(),today=dayOf(new Date()),isOpen=false;
if(!state.words)state.words=D.words;
if(state.day!==today){state.day=today;state.known=[]}
var queue=state.words.filter(function(w){return state.known.indexOf(w[0])<0});
$('f').placeholder=D.t.front;$('b').placeholder=D.t.back;$('f').setAttribute('aria-label',D.t.front);$('b').setAttribute('aria-label',D.t.back);$('add').textContent=D.t.add;$('all').textContent=D.t.all;
function draw(){
  var now=queue[0],keys=$('keys');keys.textContent='';
  $('left').textContent=now?say(D.t.left,{n:queue.length}):'';
  $('front').textContent=now?now[0]:state.words.length?D.t.done:D.t.empty;
  $('back').textContent=now&&isOpen?now[1]:'';
  if(now&&!isOpen)add(keys,btn(D.t.flip,'p g',function(){isOpen=true;draw()}));
  else if(now)add(keys,btn(D.t.again,'g',function(){queue.push(queue.shift());isOpen=false;draw()}),btn(D.t.know,'p g',function(){state.known.push(queue.shift()[0]);isOpen=false;save(state);draw()}));
  else if(state.words.length)add(keys,btn(D.t.restart,'g',function(){state.known=[];queue=state.words.slice();save(state);draw()}));
  $('list').textContent='';
  state.words.forEach(function(w,at){add($('list'),add(el('div','r'),add(el('div','g'),el('div','b',w[0]),el('div','m',w[1])),btn('✕','s',function(){state.words=state.words.filter(function(_w,i){return i!==at});queue=queue.filter(function(q){return q!==w});isOpen=false;save(state);draw()},D.t.remove+': '+w[0])))});
}
$('form').onsubmit=function(event){
  event.preventDefault();
  var f=$('f').value.trim(),b=$('b').value.trim();
  if(!f||!b)return;
  var word=[f,b];state.words=state.words.concat([word]).slice(-400);queue.push(word);$('f').value='';$('b').value='';save(state);draw();
};
draw();`,
  });

const FOCUS: Words = {
  en: {
    focus: 'Focus',
    rest: 'Break',
    start: 'Start',
    pause: 'Pause',
    go: 'Continue',
    stop: 'Reset',
    min: '{n} min',
    today: 'Today: {n} of {all}',
    task: 'What are you working on?',
    hint: 'Keep this page open to hear the sound.',
  },
  th: {
    focus: 'โฟกัส',
    rest: 'พัก',
    start: 'เริ่ม',
    pause: 'หยุดชั่วคราว',
    go: 'ทำต่อ',
    stop: 'เริ่มใหม่',
    min: '{n} นาที',
    today: 'วันนี้ {n} จาก {all}',
    task: 'กำลังทำอะไรอยู่',
    hint: 'เปิดหน้านี้ไว้เพื่อให้ได้ยินเสียงเตือน',
  },
};

/** Time to focus and time for a break, one after the other. Counts them for today. */
export const focus = (language: Language, title: string, goal: number): MiniApp =>
  buildTool({
    title,
    language,
    data: { goal, choices: [15, 25, 50] },
    words: FOCUS[language],
    body: `<input id="task" maxlength="120"><div class="c x" style="margin-top:12px"><div id="mode" class="b" aria-live="polite"></div><div id="time" class="big"></div><div class="bar" style="margin-top:8px"><i id="bar"></i></div></div>
<div class="r"><button id="go" class="p g"></button><button id="stop"></button></div>
<div id="choices" class="r" style="margin:12px 0"></div><div class="r"><div id="dots" class="g" aria-hidden="true"></div><div id="count" class="m"></div></div><p id="hint" class="m"></p>`,
    script: `
var state=load(),today=dayOf(new Date()),isRest=false,end=0,left;
if(state.day!==today){state.day=today;state.done=0;state.task=''}
state.minutes=state.minutes||25;
$('task').value=state.task||'';$('task').placeholder=D.t.task;$('task').setAttribute('aria-label',D.t.task);
$('task').oninput=function(){state.task=$('task').value;save(state)};
$('stop').textContent=D.t.stop;$('hint').textContent=D.t.hint;
function full(){return (isRest?(state.minutes>=50?10:5):state.minutes)*60}
left=full();
function draw(){
  var l=end?(end-Date.now())/1000:left;
  $('mode').textContent=isRest?D.t.rest:D.t.focus;$('time').textContent=clock(l);
  $('bar').style.width=100*(1-l/full())+'%';$('bar').style.background=isRest?'var(--blue)':'';
  $('go').textContent=end?D.t.pause:left<full()?D.t.go:D.t.start;
  $('count').textContent=say(D.t.today,{n:state.done,all:D.goal});
  $('dots').textContent=new Array(Math.max(D.goal,state.done)+1).join('.').split('').map(function(_dot,i){return i<state.done?'●':'○'}).join(' ');
  $('dots').style.color='var(--accent)';
}
function choices(){
  $('choices').textContent='';
  D.choices.forEach(function(m){var b=btn(say(D.t.min,{n:m}),'g s'+(m===state.minutes?' p':''),function(){state.minutes=m;save(state);isRest=false;end=0;left=full();choices();draw()});b.setAttribute('aria-pressed',m===state.minutes);add($('choices'),b)});
}
$('go').onclick=function(){if(end){left=(end-Date.now())/1000;end=0}else{end=Date.now()+left*1000;beep(false)}draw()};
$('stop').onclick=function(){isRest=false;end=0;left=full();draw()};
setInterval(function(){
  if(!end)return;
  if(Date.now()>=end){if(!isRest){state.done+=1;save(state)}isRest=!isRest;end=0;left=full();beep(true)}
  draw();
},250);
choices();draw();`,
  });

const BREATHING: Words = {
  en: { start: 'Start', stop: 'Stop', ready: 'Sit comfortably', count: 'Breaths: {n}' },
  th: { start: 'เริ่ม', stop: 'หยุด', ready: 'นั่งให้สบาย', count: 'หายใจแล้ว {n} รอบ' },
};

/** A circle that grows and shrinks with the breath. */
export const breathing = (
  language: Language,
  title: string,
  patterns: { name: string; steps: [text: string, seconds: number, size: 'large' | 'small'][] }[],
): MiniApp =>
  buildTool({
    title,
    language,
    data: { patterns },
    words: BREATHING[language],
    body: `<div id="names" class="r w" style="margin-bottom:12px"></div>
<div style="height:240px;position:relative;display:flex;align-items:center;justify-content:center"><div id="ball" style="position:absolute;width:210px;height:210px;border-radius:50%;background:var(--accent);opacity:.25;transform:scale(.5)"></div><div class="x" style="position:relative"><div id="text" class="b" style="font-size:20px" aria-live="polite"></div><div id="time" class="big"></div></div></div>
<div id="count" class="m x" style="min-height:21px;margin-bottom:12px"></div><button id="go" class="p" style="width:100%"></button>`,
    script: `
var state=load(),step=-1,end=0,breaths=0;
var isStill=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
state.pattern=state.pattern||0;
function pattern(){return D.patterns[state.pattern]||D.patterns[0]}
function names(){
  $('names').textContent='';
  D.patterns.forEach(function(p,i){var b=btn(p.name,'g s'+(i===state.pattern?' p':''),function(){state.pattern=i;save(state);stop();names()});b.setAttribute('aria-pressed',i===state.pattern);add($('names'),b)});
}
function stop(){step=-1;end=0;breaths=0;$('ball').style.transition='transform .4s';$('ball').style.transform='scale(.5)';$('text').textContent=D.t.ready;$('time').textContent='';$('count').textContent='';$('go').textContent=D.t.start}
function next(from){
  var steps=pattern().steps;
  if(step===steps.length-1)breaths+=1;
  step=(step+1)%steps.length;
  var now=steps[step];
  end=from+now[1]*1000;
  $('text').textContent=now[0];$('count').textContent=say(D.t.count,{n:breaths});
  if(!isStill){$('ball').style.transition='transform '+now[1]+'s ease-in-out';$('ball').style.transform='scale('+(now[2]==='large'?1:0.5)+')'}
}
$('go').onclick=function(){if(end)stop();else{$('go').textContent=D.t.stop;next(Date.now())}};
setInterval(function(){
  if(!end)return;
  if(Date.now()-end>2000){stop();return}
  if(Date.now()>=end)next(end);
  $('time').textContent=Math.max(1,Math.ceil((end-Date.now())/1000));
},100);
stop();names();`,
  });

const WATER: Words = {
  en: {
    count: '{n} of {all} glasses',
    ml: '{n} ml',
    add: 'One glass',
    undo: 'Take one back',
    goal: 'Goal for a day',
    less: 'Fewer',
    more: 'More',
    week: 'The last 7 days',
    done: 'Goal reached!',
  },
  th: {
    count: '{n} จาก {all} แก้ว',
    ml: '{n} มล.',
    add: 'ดื่ม 1 แก้ว',
    undo: 'เอาออก 1 แก้ว',
    goal: 'เป้าหมายต่อวัน',
    less: 'น้อยลง',
    more: 'มากขึ้น',
    week: '7 วันล่าสุด',
    done: 'ครบเป้าแล้ว!',
  },
};

/** Glasses of water today, and in the last week. */
export const water = (language: Language, title: string, goal: number, ml: number): MiniApp =>
  buildTool({
    title,
    language,
    data: { goal, ml },
    words: WATER[language],
    body: `<div class="c x"><div id="glasses" style="font-size:24px;line-height:1.5" aria-hidden="true"></div><div id="count" class="b" style="font-size:20px" aria-live="polite"></div><div id="ml" class="m"></div><div class="bar" style="margin-top:10px"><i id="bar"></i></div></div>
<div class="r"><button id="undo">−</button><button id="add" class="p g"></button></div>
<div class="r" style="margin:12px 0"><span id="goal" class="g"></span><button id="less" class="s">−</button><span id="all" class="n"></span><button id="more" class="s">+</button></div>
<div id="title" class="m"></div><div id="week" class="r" style="align-items:flex-end;height:96px;gap:6px"></div>`,
    script: `
var state=load();
state.goal=state.goal||D.goal;state.days=state.days||{};
function today(){return dayOf(new Date())}
function change(by){
  var day=today();state.days[day]=Math.min(30,Math.max(0,(state.days[day]||0)+by));
  Object.keys(state.days).sort().slice(0,-400).forEach(function(d){delete state.days[d]});
  save(state);draw();
}
function goal(by){state.goal=Math.min(20,Math.max(1,state.goal+by));save(state);draw()}
function draw(){
  var n=state.days[today()]||0;
  $('glasses').textContent='';
  for(var i=0;i<Math.max(n,state.goal);i++){var drop=el('span','','💧');if(i>=n)drop.style.cssText='opacity:.25;filter:grayscale(1)';add($('glasses'),drop)}
  $('count').textContent=say(D.t.count,{n:n,all:state.goal});
  $('ml').textContent=say(D.t.ml,{n:show(n*D.ml)})+(n>=state.goal?' · '+D.t.done:'');
  $('bar').style.width=Math.min(100,100*n/state.goal)+'%';$('all').textContent=state.goal;$('undo').disabled=n===0;
  $('week').textContent='';
  for(var back=6;back>=0;back--){
    var d=new Date();d.setDate(d.getDate()-back);
    var v=state.days[dayOf(d)]||0,bar=el('div');
    bar.style.cssText='border-radius:6px;background:var('+(v>=state.goal?'--accent':'--blue')+');height:'+(4+56*Math.min(1,v/state.goal))+'px';
    var name=d.toLocaleDateString(D.locale,{weekday:'narrow'});
    add($('week'),add(el('div','g x m'),bar,document.createTextNode(name)));
  }
}
$('add').textContent=D.t.add;$('goal').textContent=D.t.goal;$('title').textContent=D.t.week;
$('undo').setAttribute('aria-label',D.t.undo);$('less').setAttribute('aria-label',D.t.goal+': '+D.t.less);$('more').setAttribute('aria-label',D.t.goal+': '+D.t.more);
$('add').onclick=function(){change(1)};$('undo').onclick=function(){change(-1)};$('less').onclick=function(){goal(-1)};$('more').onclick=function(){goal(1)};
draw();`,
  });

const READING: Words = {
  en: {
    book: 'Name of the book',
    pages: 'Pages in the book',
    page: 'I am on page',
    daily: 'Pages a day',
    save: 'Save',
    left: '{n} pages left',
    ends: 'Finished around {day}',
    today: 'Today: {n} pages',
    done: 'You finished the book!',
    first: 'Fill in the pages to see when you will finish.',
  },
  th: {
    book: 'ชื่อหนังสือ',
    pages: 'จำนวนหน้าทั้งหมด',
    page: 'อ่านถึงหน้า',
    daily: 'อ่านวันละกี่หน้า',
    save: 'บันทึก',
    left: 'เหลือ {n} หน้า',
    ends: 'น่าจะจบประมาณ {day}',
    today: 'วันนี้อ่านไป {n} หน้า',
    done: 'อ่านจบเล่มแล้ว!',
    first: 'กรอกจำนวนหน้าเพื่อดูว่าจะอ่านจบเมื่อไร',
  },
};

/** Where the reader is in a book, and when it will be finished. */
export const reading = (language: Language, title: string, daily: number): MiniApp =>
  buildTool({
    title,
    language,
    data: { daily },
    words: READING[language],
    body: `<div class="c x"><div id="share" class="big"></div><div class="bar" style="margin:8px 0"><i id="bar"></i></div><div id="text" class="b" aria-live="polite"></div><div id="more" class="m"></div></div>
<div id="fields"></div>`,
    script: `
var state=load(),today=dayOf(new Date());
state.daily=state.daily||D.daily;state.log=state.log||{};
function field(name,isText){
  var label=el('label','m',D.t[name]),input=el('input');
  if(!isText){input.type='number';input.min=0;input.inputMode='numeric'}
  input.id=name;input.value=state[name]===undefined?'':state[name];
  input.oninput=function(){
    var before=num(state.page);
    state[name]=isText?input.value.slice(0,120):input.value===''?'':Math.max(0,Math.round(num(input.value)));
    if(name==='page'&&!(today in state.log)){state.log[today]=before;Object.keys(state.log).sort().slice(0,-60).forEach(function(d){delete state.log[d]})}
    save(state);draw();
  };
  label.style.display='block';label.style.marginBottom='10px';add($('fields'),add(label,input));
}
function draw(){
  var all=num(state.pages),page=Math.min(num(state.page),all),left=all-page;
  $('share').textContent=(all?Math.floor(100*page/all):0)+'%';$('bar').style.width=(all?100*page/all:0)+'%';
  var end=new Date();end.setDate(end.getDate()+Math.ceil(left/Math.max(1,num(state.daily))));
  $('text').textContent=!all?D.t.first:left<=0?D.t.done:say(D.t.left,{n:show(left)});
  var read=today in state.log?Math.max(0,num(state.page)-state.log[today]):0;
  $('more').textContent=[all&&left>0?say(D.t.ends,{day:shortDay(dayOf(end))}):'',read?say(D.t.today,{n:read}):''].filter(Boolean).join(' · ');
}
field('book',true);field('page');field('pages');field('daily');draw();`,
  });

const LOG: Words = {
  en: {
    add: 'Save today',
    now: 'Latest',
    change: 'Since the start',
    value: 'Today',
    remove: 'Remove',
    empty: 'Your first number will be here.',
  },
  th: {
    add: 'บันทึกวันนี้',
    now: 'ล่าสุด',
    change: 'ตั้งแต่เริ่ม',
    value: 'วันนี้',
    remove: 'ลบ',
    empty: 'ตัวเลขแรกจะอยู่ตรงนี้',
  },
};

/** One number for each day, with a line. */
export const log = (language: Language, title: string, unit: string): MiniApp =>
  buildTool({
    title,
    language,
    data: { unit },
    words: LOG[language],
    body: `<div class="c"><div id="facts" class="r x"></div><svg id="line" viewBox="0 0 300 110" width="100%" aria-hidden="true"></svg></div>
<form id="form" class="r"><input id="value" type="number" step="any" inputmode="decimal"><span id="unit" class="m"></span><button id="add" class="p" style="white-space:nowrap"></button></form>
<div id="list" class="l" style="margin-top:12px"></div>`,
    script: `
var state=load();state.days=state.days||{};
$('unit').textContent=D.unit;$('add').textContent=D.t.add;$('value').placeholder=D.t.value;$('value').setAttribute('aria-label',D.t.value+' ('+D.unit+')');
function fact(name,text){return add(el('div','g'),el('div','m',name),el('div','b',text))}
function draw(){
  var days=Object.keys(state.days).sort(),values=days.map(function(d){return state.days[d]});
  $('facts').textContent='';$('line').innerHTML='';$('list').textContent='';
  if(!days.length){add($('facts'),el('div','g m',D.t.empty));$('line').style.display='none';return}
  var last=values[values.length-1],change=last-values[0];
  add($('facts'),fact(D.t.now,show(last)+' '+D.unit),fact(D.t.change,(change>0?'+':'')+show(change)+' '+D.unit));
  $('line').style.display=days.length>1?'':'none';
  var shown=values.slice(-60),low=Math.min.apply(null,shown),high=Math.max.apply(null,shown),height=high-low||1;
  var points=shown.map(function(v,i){return [8+284*i/Math.max(1,shown.length-1),98-86*(v-low)/height]});
  $('line').innerHTML='<polyline fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="'+points.join(' ')+'"/><circle r="5" fill="var(--accent)" cx="'+points[points.length-1][0]+'" cy="'+points[points.length-1][1]+'"/>';
  days.slice(-7).reverse().forEach(function(d){add($('list'),add(el('div','r'),el('span','g m',shortDay(d)),el('span','n',show(state.days[d])+' '+D.unit),btn('✕','s',function(){delete state.days[d];save(state);draw()},D.t.remove+': '+shortDay(d))))});
}
$('form').onsubmit=function(event){
  event.preventDefault();
  var v=num($('value').value);if(!(v>0))return;
  state.days[dayOf(new Date())]=v;Object.keys(state.days).sort().slice(0,-400).forEach(function(d){delete state.days[d]});
  $('value').value='';$('value').blur();save(state);draw();
};
draw();`,
  });

const BUDGET: Words = {
  en: {
    limit: 'I can spend',
    sum: 'Planned: {n}',
    left: '{n} left',
    over: '{n} too much',
    name: 'What',
    price: 'Amount',
    add: 'Add',
    remove: 'Remove',
  },
  th: {
    limit: 'งบทั้งหมด',
    sum: 'รวมแล้ว {n}',
    left: 'เหลือ {n}',
    over: 'เกินไป {n}',
    name: 'รายการ',
    price: 'จำนวนเงิน',
    add: 'เพิ่ม',
    remove: 'ลบ',
  },
};

/** What things cost, and what is left. */
export const budget = (
  language: Language,
  title: string,
  limit: number,
  items: [name: string, amount: number][],
): MiniApp =>
  buildTool({
    title,
    language,
    data: { limit, items },
    words: BUDGET[language],
    body: `<div class="c"><label class="r"><span id="name" class="g"></span><input id="limit" type="number" inputmode="decimal" min="0" style="width:130px;text-align:right"></label><div id="left" class="big" style="margin-top:8px" aria-live="polite"></div><div class="bar" style="margin:8px 0"><i id="bar"></i></div><div id="sum" class="m x"></div></div>
<div id="list" class="l"></div><form id="form" class="r" style="margin-top:8px"><input id="what" class="g" maxlength="60"><button class="p" id="add"></button></form>`,
    script: `
var state=load();
if(!state.items){state.items=D.items;state.limit=D.limit}
$('name').textContent=D.t.limit;$('limit').value=state.limit;$('add').textContent=D.t.add;$('what').placeholder=D.t.name;$('what').setAttribute('aria-label',D.t.name);
function sum(){
  var all=0;state.items.forEach(function(i){all+=i[1]});
  var left=state.limit-all;
  $('left').textContent=say(left<0?D.t.over:D.t.left,{n:show(Math.abs(left))});$('left').style.color=left<0?'var(--danger)':'';$('left').style.fontSize='30px';
  $('sum').textContent=say(D.t.sum,{n:show(all)});
  $('bar').style.width=(state.limit?Math.min(100,100*all/state.limit):all?100:0)+'%';$('bar').style.background=left<0?'var(--danger)':'';
}
function list(){
  $('list').textContent='';
  state.items.forEach(function(item,at){
    var input=el('input');input.type='number';input.min=0;input.inputMode='decimal';input.value=item[1]||'';input.placeholder='0';input.style.cssText='width:110px;text-align:right';
    input.setAttribute('aria-label',D.t.price+': '+item[0]);
    input.oninput=function(){item[1]=Math.max(0,num(input.value));save(state);sum()};
    add($('list'),add(el('div','r'),el('span','g',item[0]),input,btn('✕','s',function(){state.items.splice(at,1);save(state);list();sum()},D.t.remove+': '+item[0])));
  });
}
$('limit').oninput=function(){state.limit=Math.max(0,num($('limit').value));save(state);sum()};
$('form').onsubmit=function(event){event.preventDefault();var what=$('what').value.trim();if(!what||state.items.length>=100)return;state.items.push([what,0]);$('what').value='';save(state);list();sum()};
list();sum();`,
  });

const MEALS: Words = {
  en: {
    breakfast: 'Breakfast',
    lunch: 'Lunch',
    dinner: 'Dinner',
    count: '{n} of 21 meals planned',
    clear: 'Start a new week',
    sure: 'Tap again to clear all',
  },
  th: {
    breakfast: 'มื้อเช้า',
    lunch: 'มื้อกลางวัน',
    dinner: 'มื้อเย็น',
    count: 'วางแผนแล้ว {n} จาก 21 มื้อ',
    clear: 'เริ่มสัปดาห์ใหม่',
    sure: 'แตะอีกครั้งเพื่อล้างทั้งหมด',
  },
};

/** Three meals for each day of a week. */
export const meals = (language: Language, title: string): MiniApp =>
  buildTool({
    title,
    language,
    data: {},
    words: MEALS[language],
    body: `<div id="days" class="r" style="gap:4px;margin-bottom:12px"></div><div id="fields" class="c"></div>
<div class="bar"><i id="bar"></i></div><p id="count" class="m x"></p><button id="clear" style="width:100%"></button>`,
    script: `
var state=load(),day=(new Date().getDay()+6)%7,isSure=false;
state.meals=state.meals||{};
function nameOf(i,form){return new Date(2024,0,1+i,12).toLocaleDateString(D.locale,{weekday:form})}
function sum(){
  var n=Object.keys(state.meals).filter(function(k){return state.meals[k].trim()}).length;
  $('count').textContent=say(D.t.count,{n:n});$('bar').style.width=100*n/21+'%';$('clear').disabled=!n;$('clear').textContent=isSure?D.t.sure:D.t.clear;
}
function draw(){
  $('days').textContent='';$('fields').textContent='';
  for(var i=0;i<7;i++)(function(i){
    var b=btn(nameOf(i,'narrow'),i===day?'p':'',function(){day=i;isSure=false;draw()},nameOf(i,'long'));
    b.style.cssText='flex:1;min-width:0;padding:0';b.setAttribute('aria-pressed',i===day);add($('days'),b);
  })(i);
  add($('fields'),el('div','b',nameOf(day,'long')));
  ['breakfast','lunch','dinner'].forEach(function(meal){
    var key=day+meal,label=el('label','m',D.t[meal]),input=el('input');
    input.id=meal;input.maxLength=100;input.value=state.meals[key]||'';
    input.oninput=function(){state.meals[key]=input.value;isSure=false;save(state);sum()};
    label.style.cssText='display:block;margin-top:8px';add($('fields'),add(label,input));
  });
  sum();
}
$('clear').onclick=function(){if(!isSure){isSure=true;sum();return}isSure=false;state.meals={};save(state);draw()};
draw();`,
  });

const TOPICS: Words = {
  en: {
    name: 'New topic',
    add: 'Add',
    ready: 'Ready: {n}%',
    next: 'Study first: {name}',
    all: 'You know all of it well!',
    scale: '1 = new to me, 5 = I can explain it',
    rate: '{name}: {n} of 5',
    remove: 'Remove',
  },
  th: {
    name: 'หัวข้อใหม่',
    add: 'เพิ่ม',
    ready: 'พร้อมแล้ว {n}%',
    next: 'ควรอ่านก่อน: {name}',
    all: 'เข้าใจดีทุกหัวข้อแล้ว!',
    scale: '1 = ยังไม่รู้เรื่อง, 5 = อธิบายได้',
    rate: '{name}: {n} จาก 5',
    remove: 'ลบ',
  },
};

/** How well the user knows each topic, and which one to study first. */
export const topics = (language: Language, title: string, names: string[]): MiniApp =>
  buildTool({
    title,
    language,
    data: { names },
    words: TOPICS[language],
    body: `<div class="c x"><div id="ready" class="b" style="font-size:22px"></div><div class="bar" style="margin:8px 0"><i id="bar"></i></div><div id="next" aria-live="polite"></div></div>
<p id="scale" class="m"></p><div id="list" class="l"></div><form id="form" class="r" style="margin-top:8px"><input id="name" maxlength="80"><button id="add" class="p"></button></form>`,
    script: `
var state=load();
if(!state.topics)state.topics=D.names.map(function(name){return [name,1]});
$('scale').textContent=D.t.scale;$('name').placeholder=D.t.name;$('name').setAttribute('aria-label',D.t.name);$('add').textContent=D.t.add;
function draw(){
  var sum=0,weak;
  state.topics.forEach(function(p){sum+=p[1]-1;if(p[1]<5&&(!weak||p[1]<weak[1]))weak=p});
  var ready=state.topics.length?Math.round(100*sum/(4*state.topics.length)):0;
  $('ready').textContent=say(D.t.ready,{n:ready});$('bar').style.width=ready+'%';
  $('next').textContent=weak?say(D.t.next,{name:weak[0]}):state.topics.length?D.t.all:'';
  $('list').textContent='';
  state.topics.forEach(function(p,at){
    var marks=el('div','r');marks.style.gap='4px';marks.style.marginTop='6px';
    for(var n=1;n<=5;n++)(function(n){var b=btn(String(n),n<=p[1]?'p':'',function(){p[1]=n;save(state);draw()},say(D.t.rate,{name:p[0],n:n}));b.style.cssText='flex:1;min-width:0;padding:0';add(marks,b)})(n);
    add($('list'),add(el('div'),add(el('div','r'),el('span','g b',p[0]),btn('✕','s',function(){state.topics.splice(at,1);save(state);draw()},D.t.remove+': '+p[0])),marks));
  });
}
$('form').onsubmit=function(event){event.preventDefault();var name=$('name').value.trim();if(!name||state.topics.length>=60)return;state.topics.push([name,1]);$('name').value='';save(state);draw()};
draw();`,
  });
