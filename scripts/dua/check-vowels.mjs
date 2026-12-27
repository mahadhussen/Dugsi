// Compares every word of the duas with how the hadith collections vowel the same
// word between the same neighbours. A finding is a question for a person, not an
// error by itself: a different narration may differ. Run by hand, not in the tests:
//   node scripts/dua/check-vowels.mjs <folder>
// where the folder holds ara-*.min.json from github.com/fawazahmed0/hadith-api
// (bukhari, muslim, abudawud, tirmidhi, nasai, ibnmajah, malik; 40 MB).
import fs from "node:fs";
const S = process.argv[2].replace(/\/?$/, "/");
const DATA = new URL("../../lib/dua/data.json", import.meta.url);
const V='\u064b\u064c\u064d\u064e\u064f\u0650\u0651';
const parse=w=>{const L=[];for(const c of w.normalize('NFC').replace(/ٱ/g,'ا').replace(/آ/g,'ا').replace(/\u0670/g,'')){if(c>='\u064b'&&c<='\u0652'){if(L.length)L[L.length-1][1]+=c}else if(c>='\u0621'&&c<='\u064a'&&c!=='ـ')L.push([/[أإؤئء]/.test(c)?'ء':c==='ى'?'ي':c,''])}
 // move tanwin/fatha off a silent alif to the letter before
 for(let i=1;i<L.length;i++)if(L[i][0]==='ا'&&L[i][1]&&!L[i-1][1].match(/[\u064b-\u0650]/)){L[i-1][1]+=L[i][1];L[i][1]=''}
 return L};
const sk=L=>L.filter(x=>x[0]!=='ا'&&x[0]!=='ء').map(x=>x[0]).join('');
const vk=L=>L.map(([c,m])=>[c,[...new Set(m)].filter(x=>V.includes(x)).sort().join('')]);
// two vocalisations conflict only where both have marks
function conflict(a,b){a=a.filter(x=>x[0]!=='ا'&&x[0]!=='ء'||x[1]).filter(x=>x[0]!=='ا');b=b.filter(x=>x[0]!=='ا');const na=a.filter(x=>x[0]!=='ء'),nb=b.filter(x=>x[0]!=='ء');const r=[];
 for(let i=0;i<na.length;i++){const p=na[i][1],q=nb[i]?.[1]??'';const long=/[وي]/.test(na[i][0]);
  if(p===q)continue; const pv=p.replace('\u0651',''),qv=q.replace('\u0651','');
  if(pv!==qv&&pv&&qv){r.push(na[i][0]);continue}
  if(p.includes('\u0651')!==q.includes('\u0651')&&!(i<=1)){r.push(na[i][0]+'ّ');continue}
  if(!pv&&qv&&i<na.length-1&&!/[وي]/.test(na[i+1]?.[0])&&!long&&!(i<=1&&na[i][0]==='ل')){r.push('no sign on '+na[i][0]);}
 } return r}
const tok=t=>t.split(/[^\u0621-\u0652\u0670ٱـ]+/).map(w=>({w,L:vk(parse(w))})).map(x=>({...x,k:sk(x.L)})).filter(x=>x.L.length);
const idx=new Map();
for(const f of fs.readdirSync(S))for(const h of JSON.parse(fs.readFileSync(S+f)).hadiths){const T=tok(h.text);for(let i=0;i<T.length;i++){if(!/[\u064b-\u0650]/.test(T[i].w))continue;for(const key of [T[i-1]?.k+'<'+T[i].k+'>'+T[i+1]?.k, T[i-2]?.k+'|'+T[i-1]?.k+'<'+T[i].k, T[i].k+'>'+T[i+1]?.k+'|'+T[i+2]?.k]){let a=idx.get(key);if(!a)idx.set(key,a=[]);if(a.length<60)a.push([T[i].w,T[i].L,f.slice(0,3)+h.hadithnumber])}}}
let cov=0,tot=0;const out=[];const miss={};
for(const d of JSON.parse(fs.readFileSync(DATA))){if(d.kind==='guide')continue;for(const [n,t] of [['',d],['k',d.evening]]){if(!t||d.quran&&!n&&d.quran.length&&d.id!==206&&d.id!==207&&/ٱ/.test(d.ar))continue;const T=tok(t.ar);T.forEach((x,i)=>{tot++;const c=[...(idx.get(T[i-1]?.k+'<'+x.k+'>'+T[i+1]?.k)||[]),...(idx.get(T[i-2]?.k+'|'+T[i-1]?.k+'<'+x.k)||[]),...(idx.get(x.k+'>'+T[i+1]?.k+'|'+T[i+2]?.k)||[])];
 if(!c.length){(miss[d.id+n]??=[]).push(x.w);return}cov++;
 const rs=c.map(y=>conflict(x.L,y[1]));if(rs.some(r=>!r.length))return;const best=rs.map((r,j)=>[r.length,j]).sort((a,b)=>a[0]-b[0])[0][1];
 const alt=new Map();c.forEach(y=>alt.set(y[0],(alt.get(y[0])||0)+1));out.push(`${d.id}${n} …${T[i-1]?.w||''} [${x.w}] ${T[i+1]?.w||''}  ⇒ ${[...alt].sort((a,b)=>b[1]-a[1]).slice(0,3).map(a=>a.join('×')).join(' ')}  (${c[best][2]}) ${rs[best]}`)})}}
console.log(`${tot} words, ${cov} found in the collections`);console.log(out.join('\n'));
console.log('not found there (dua: words): '+Object.entries(miss).map(([k,v])=>k+': '+v.length).join(', '));
