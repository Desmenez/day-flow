import type { Language } from '@/i18n/translate';
import type { MiniApp } from '@/features/markdown/mini-app';

/**
 * What the mini apps of the ready-made templates share. Each one becomes a complete page inside
 * the text of a template, like one that an assistant wrote, so a template also works after it was
 * shared or exported. Changing this code never changes templates that are already in the Library.
 */

/** Uses the colours that `mini-app-page.ts` sets. */
const STYLE = `
.c{background:var(--card);border-radius:18px;padding:14px;margin:0 0 12px}
.r{display:flex;align-items:center;gap:10px}.w{flex-wrap:wrap}.g{flex:1;min-width:0;overflow-wrap:anywhere}
.m{color:var(--muted);font-size:14px}.b{font-weight:700}.x{text-align:center}
.big{font-size:46px;line-height:1.15;font-weight:700;text-align:center;font-variant-numeric:tabular-nums}
.n{font-variant-numeric:tabular-nums;font-weight:600}
button{flex-shrink:0;min-height:48px;min-width:48px;border:0;border-radius:24px;padding:4px 18px;background:var(--line);color:var(--text);font-weight:600}
button.p{background:var(--accent);color:var(--on-accent)}button.s{padding:4px 10px}button:disabled{opacity:.4}
input,textarea{min-height:48px;width:100%;min-width:0;border:1px solid var(--line);border-radius:14px;padding:8px 12px;background:var(--card);color:var(--text)}
.bar{height:10px;border-radius:5px;background:var(--line);overflow:hidden}.bar i{display:block;height:100%;width:0;border-radius:5px;background:var(--accent)}
.l>*+*{border-top:1px solid var(--line)}.l>*{padding:8px 0}`;

/** Every page starts with these. "D" has its data, and "D.t" its words. */
const SCRIPT = `
function $(id){return document.getElementById(id)}
function el(tag,name,text){var e=document.createElement(tag);if(name)e.className=name;if(text!==undefined)e.textContent=text;return e}
function add(to){for(var i=1;i<arguments.length;i++)to.appendChild(arguments[i]);return to}
function btn(text,name,run,label){var b=el('button',name,text);b.type='button';b.onclick=run;if(label)b.setAttribute('aria-label',label);return b}
function load(){try{return JSON.parse(localStorage.getItem('state'))||{}}catch(e){return {}}}
function save(state){try{localStorage.setItem('state',JSON.stringify(state))}catch(e){}}
function dayOf(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
function shortDay(day){return new Date(day+'T12:00').toLocaleDateString(D.locale,{day:'numeric',month:'short'})}
function clock(s){s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+('0'+s%60).slice(-2)}
function num(x){var n=parseFloat(String(x).replace(/,/g,''));return isFinite(n)?n:0}
function show(n){return n.toLocaleString(D.locale,{maximumFractionDigits:2})}
function say(text,values){return text.replace(/[{]([a-z]+)[}]/g,function(all,name){return values[name]})}
var sound;
function beep(isLong){try{sound=sound||new (window.AudioContext||window.webkitAudioContext)();var o=sound.createOscillator(),v=sound.createGain(),t=sound.currentTime,n=isLong?0.7:0.18;o.frequency.value=isLong?880:620;v.gain.setValueAtTime(0.3,t);v.gain.exponentialRampToValueAtTime(0.001,t+n);o.connect(v);v.connect(sound.destination);o.start(t);o.stop(t+n)}catch(e){}}
`;

type Tool = {
  title: string;
  language: Language;
  /** What the script finds in "D". */
  data: Record<string, unknown>;
  /** What the script finds in "D.t". */
  words: Record<string, string>;
  body: string;
  script: string;
};

export function buildTool({ title, language, data, words, body, script }: Tool): MiniApp {
  // Years in Thai are Buddhist by default, and only days and months are shown.
  const values = { ...data, t: words, locale: language === 'th' ? 'th-TH' : 'en-GB' };
  const json = JSON.stringify(values).replace(/</g, '\\u003c');
  const code = `<style>${STYLE}</style>
${body.trim()}
<script>(function(){
var D=${json};${SCRIPT}${script.trim()}
})();</script>`;
  return { title, code };
}
