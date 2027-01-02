// What every swipe post is drawn with. A post is one long drawing, cut into slides, so that something carries on across each edge.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const DIR=__dirname,FONTS=process.env.FONTS||path.join(DIR,'../films/fonts');
const A=JSON.parse(fs.readFileSync(path.join(DIR,'animals.json'))),F=n=>'data:font/ttf;base64,'+fs.readFileSync(path.join(FONTS,'Onest-'+n+'.ttf')).toString('base64');
const css=`@font-face{font-family:O;font-weight:600;src:url(${F('SemiBold')})}@font-face{font-family:O;font-weight:500;src:url(${F('Medium')})}body{margin:0}svg{display:block;font-family:O;font-weight:600;letter-spacing:-.022em}.m{font-weight:500;letter-spacing:-.005em}`;
const W=1080,H=1350,M=90;
const t=(x,y,s,z,f,a='start',c='')=>`<text x="${x}" y="${y}" font-size="${z}" fill="${f}" text-anchor="${a}" class="${c}">${s}</text>`;
const lines=(x,y,list,z,f,lead=1.13,a='start',c='')=>list.map((s,i)=>t(x,y+i*z*lead,s,z,f,a,c)).join('');
const animal=(n,x,y,h,f,flip)=>{const g=A[n],[x0,y0,x1,y1]=g.b,k=h/2100;return`<g transform="translate(${x},${y}) scale(${flip?-k:k},${-k}) translate(${-(x0+x1)/2},${-y0})"><path d="${g.d}" fill="${f}"/></g>`};
const mark=(x,y,f,dot,z=34,a='end')=>`<text x="${x}" y="${y}" font-size="${z}" fill="${f}" text-anchor="${a}"><tspan>openv</tspan><tspan fill="${dot}">o</tspan><tspan>tes.uk${z>40?'/quiz':''}</tspan></text>`;
const dots=(P,r,f)=>`<path d="${P.map(p=>`M${p[0].toFixed(2)} ${p[1].toFixed(2)}h.01`).join('')}" stroke="${f}" stroke-width="${2*r}" stroke-linecap="round" fill="none"/>`;
const sun=(n,R,cx,cy,from=0,tot=n)=>Array.from({length:n-from},(_,i)=>{const k=i+from,r=R*Math.sqrt((k+.5)/tot),a=(k+.5)*2.399963;return[cx+r*Math.cos(a),cy+r*Math.sin(a)]});
const arrow=(x,y,f)=>`<path d="M${x-62} ${y}h60m-24-24l24 24l-24 24" stroke="${f}" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const pill=(x,y,w,s,bg,f,z=44,h=104)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h/2}" fill="${bg}"/>`+t(x+w/2,y+h/2+z*.35,s,z,f,'middle');

const rng=q=>()=>(q=(q*16807)%2147483647)/2147483647;
const rect=(x,y,w,h,f,r=0,more='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${more}/>`;
// The last slide: one real question from a quiz on the site. c: {bg,ink,soft,card,cardInk,cardSoft,hot,hotInk}
const ask=(x,c,head,card,opts,name)=>{let s=lines(x+M,172,head,84,c.ink),y=172+(head.length-1)*95+75,h=card.h;
 s+=rect(x+M,y,900,h,c.card,36)+card.draw(x+M+44,y)+pill(x+M,y+h+34,438,opts[0],c.hot,c.hotInk)+pill(x+M+462,y+h+34,438,opts[1],c.hot,c.hotInk);
 return s+t(x+M,1040,name,46,c.ink)+t(x+M,1098,'Free, like our other two quizzes.',38,c.soft,'start','m')+mark(x+M,1250,c.ink,c.dot||c.hot,58,'start')};
const vote=(c,small,q,z=60)=>({h:210+q.length*z*1.16,draw:(x,y)=>t(x,y+68,small,36,c.cardSoft,'start','m')+lines(x,y+142,q,z,c.cardInk,1.16)+t(x,y+142+q.length*z*1.16+14,'What did MPs say?',36,c.cardSoft,'start','m')});
const pair=(c,a,n,b)=>({h:400,draw:(x,y)=>t(x,y+70,a,37,c.cardSoft,'start','m')+t(x,y+146,n+' names',62,c.cardInk)+`<path d="M${x} ${y+200}h812" stroke="${c.cardSoft}" stroke-opacity=".35" stroke-width="3"/>`+t(x,y+270,b,37,c.cardSoft,'start','m')+t(x,y+346,'? names',62,c.cardInk)});
const WORDS={};
async function draw(P,{out='out',font=css,foot=1278,size=26}={}){const want=process.argv.slice(2),b=await chromium.launch(),jobs=Object.entries(P).filter(([k])=>!want.length||want.includes(k));
 const one=async()=>{const p=await b.newPage({viewport:{width:1440,height:1800}});for(let j;j=jobs.shift();){const[k,o]=j;fs.mkdirSync(path.join(DIR,out,k),{recursive:true});
  for(let i=0;i<o.n;i++){let s=o.s;if(o.src[i])s+=t(i*W+M,foot,o.src[i],size,(o.softs||[])[i]||o.soft,'start','m');await p.setContent(`<style>${font}</style><svg xmlns="http://www.w3.org/2000/svg" width="1440" height="1800" viewBox="${i*W} 0 ${W} ${H}">${s}</svg>`);await p.evaluate(()=>document.fonts.ready);
   const over=await p.evaluate(([i,W])=>[...document.querySelectorAll('text:not(.free)')].map(e=>[e.textContent,e.getBBox()]).filter(([,r])=>{const c=r.x+r.width/2;return Math.floor(c/W)==i&&(r.x+r.width>i*W+W-60||r.x<i*W+50)}).map(x=>x[0]),[i,W]);if(over.length)console.log(k,i+1,'too wide:',over);
   WORDS[k]=WORDS[k]||[];WORDS[k][i]=await p.evaluate(([i,W,F])=>[...document.querySelectorAll('text')].map(e=>{const r=e.getBoundingClientRect();return[e.textContent.trim(),r.x+r.width/2,r.y+r.height/2,r.height]}).filter(([t,x,y])=>t&&x>0&&x<1440&&y<F).sort((a,b)=>Math.abs(a[2]-b[2])>14?a[2]-b[2]:a[1]-b[1]).map(x=>x[0]).join(' '),[i,W,foot*4/3-40]);
   await p.screenshot({path:path.join(DIR,out,k,(i+1)+'.jpg'),type:'jpeg',quality:96})}}};
 await Promise.all([one(),one(),one()]);await b.close();if(!want.length)fs.writeFileSync(path.join(DIR,out,'words.json'),JSON.stringify(WORDS,null,1))}
module.exports={fs,path,DIR,W,H,M,A,F,css,t,lines,animal,mark,dots,sun,arrow,pill,rng,rect,ask,vote,pair,draw};
