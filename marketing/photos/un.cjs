// Five swipe posts for unbundle. Every perk, price and condition is from data/catalogue.json, where its source and date are.
const L=require('./lib.cjs'),{fs,path,DIR,W,H,M,lines:ln,arrow,dots,rect,rng}=L;
const fig=n=>'data:font/woff2;base64,'+fs.readFileSync(path.join(process.env.FIG||path.join(DIR,'fig/package/files'),'figtree-latin-'+n+'-normal.woff2')).toString('base64');
const css=`@font-face{font-family:O;font-weight:600;src:url(${fig(700)})}@font-face{font-family:O;font-weight:500;src:url(${fig(500)})}body{margin:0}svg{display:block;font-family:O;font-weight:600;letter-spacing:-.018em}.m{font-weight:500;letter-spacing:-.004em}`;
const{t}=L,lines=ln,X=i=>i*W,P={},I='#10173a',S='#56608a',B='#2e4bff';
const IC=JSON.parse(fs.readFileSync(path.join(DIR,'icons-un.json')));
const icon=(n,cx,cy,z,f,a=0)=>`<g transform="translate(${cx} ${cy}) rotate(${a}) scale(${z/256}) translate(-128 -128)"><path d="${IC[n]}" fill="${f}"/></g>`;
const end=(x,h,sub,cols={})=>{const ink=cols.ink||I,soft=cols.soft||S;return lines(x+M,190,h,92,ink,1.08)+lines(x+M,190+h.length*99+24,sub,46,soft,1.32,'start','m')+rect(x+M,930,560,132,cols.btn||B,66)+t(x+M+280,1014,'unbundle.uk',52,cols.on||'#fff','middle')+t(x+M,1138,'Free. No sign-up. No bank linking.',42,ink,'start','m')};
const say=(i,h,l,z=88)=>lines(X(i)+M,176,h,z,I,1.08)+(l?lines(X(i)+M,176+(h.length-1)*z*1.08+76,l,44,S,1.32,'start','m'):'');
const DATE='Checked 8 December 2026. Conditions apply';
// 1. THE BELT. One account goes through the till.
P.belt=(()=>{const n=6,BG='#e6e2ff',T='#c9c1ff';let s=rect(0,0,n*W,H,BG);const y=1010;
 s+=rect(0,y,X(5),120,I)+Array.from({length:87},(_,i)=>`<path d="M${i*62} ${y+22}v76" stroke="#2b3566" stroke-width="5"/>`).join('');
 const it=(x,ic,a,b,w=300,h=300)=>rect(x-w/2,y-h-4,w,h,'#fff',34)+icon(ic,x,y-h/2-4,190,B)+t(x,y-h-82,a,42,I,'middle')+t(x,y-h-34,b,34,S,'middle','m');
 s+=say(0,['One bank account,','£19 a month.','What else is on','the belt?']);
 {const x=640;s+=rect(x-190,y-274,380,270,B,34)+rect(x-190,y-204,380,52,I)+rect(x-150,y-100,120,26,'#fff',13,'opacity=".85"')+t(x+150,y-58,'£19',54,'#fff','end')}s+=arrow(990,1268,I);
 const E=[[1,300,'device-mobile','Phone insurance','loss and theft too'],[1,790,'suitcase-rolling','Travel insurance','UK and abroad'],[2,290,'car-profile','Breakdown cover','at home too'],[2,790,'train-simple','A Railcard','every year, if eligible'],[3,290,'ticket','A cinema ticket','at Vue, every month'],[3,790,'bread','A Greggs treat','every week'],[4,290,'moped','Uber One','annual membership'],[4,790,'play','Ad-free YouTube','most videos']];
 E.forEach(([i,x,...r])=>s+=it(X(i)+x,...r));
 s+=say(1,['Two you’d usually','pay extra for.'])+say(2,['Two for getting','around.'])+say(3,['Two for a day off.'],['These ones come back every month','and every week.'])+say(4,['And two you might','already pay for.'],['Monzo Max comes with all eight.']);
 s+=end(X(5),['What’s on','your belt?'],['Tick the plans you already have and see','everything they include.']);
 return{n,s,src:[null,...Array(4).fill('Monzo Max, £19 a month. '+DATE),'Not affiliated with any of these companies.'],ink:I,soft:S}})();
// 2. THE TRIP. Three things go wrong between home and the beach.
P.trip=(()=>{const n=6,SKY='#cfe9ff',G='#a9d8ff';let s=rect(0,0,n*W,H,SKY);
 const road=1080;s+=rect(0,road,X(2)+700,H-road,'#9fd0f7')+rect(0,road,X(2)+700,16,I)+rect(X(2)+700,road,X(4)-X(2)-700,H-road,G)+rect(X(4),road,W,H-road,'#ffe3b0');
 {const p=[[X(2)+640,road-90],[X(3)+200,660],[X(4)+300,700],[X(4)+760,road-150]];s+=`<path d="M${p[0]}C${X(2)+900} ${road-120} ${X(3)-60} 720 ${X(3)+300} 640S${X(4)+300} 620 ${X(4)+640} ${road-130}" fill="none" stroke="#fff" stroke-width="10" stroke-dasharray="2 30" stroke-linecap="round"/>`}
 s+=say(0,['Your bag’s packed.','What could possibly','go wrong?'])+icon('house-simple',300,road-170,380,I)+icon('suitcase-rolling',660,road-112,250,B)+arrow(990,1268,I);
 s+=say(1,['The car won’t start.'],['You need breakdown cover.'])+icon('car-profile',X(1)+540,road-150,470,I)+[0,1,2].map(i=>`<circle cx="${X(1)+770+i*46}" cy="${road-330-i*58}" r="${24+i*12}" fill="#fff"/>`).join('');
 s+=say(2,['You drop your phone','at the gate.'],['You need phone insurance.'])+icon('device-mobile',X(2)+330,road-176,330,I,-24)+`<path d="M${X(2)+290} ${road-266}l40 60-44 30 62 74" fill="none" stroke="${SKY}" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/>`+icon('airplane-takeoff',X(2)+850,road-210,250,B);
 s+=say(3,['Your suitcase flies','somewhere else.'],['You need travel insurance.'])+icon('airplane',X(3)+330,650,300,B,84)+icon('suitcase-rolling',X(3)+790,900,260,I,26)+[0,1,2].map(i=>`<path d="M${X(3)+690+i*50} ${700-i*8}v-70" stroke="#fff" stroke-width="12" stroke-linecap="round"/>`).join('');
 s+=say(4,['Nine UK bank','accounts come with','all three.'],['The cheapest is £12.50 a month.'])+icon('umbrella',X(4)+330,road-190,420,B)+icon('tree-palm',X(4)+800,road-210,430,I);
 s+=end(X(5),['Is yours','one of them?'],['Pick your account and see what it already','covers.']);
 return{n,s,src:[null,...Array(3).fill('Cover has limits. Check your own policy'),'Cheapest: Chase Protect, ages 18 to 69. Checked 8 December 2026','Not affiliated with any of these companies.'],ink:I,soft:S}})();
// 3. THE MAP. Seven ways to one service.
P.lines=(()=>{const n=6,BG='#fff1f4';let s=rect(0,0,n*W,H,BG);
 const C=['#ff4f6d','#00a88f','#7a3cff','#ff9a1f','#0f9bff','#10173a','#e33fb0'],N=[[1,'NOW Entertainment'],[1,'Sky Ultimate TV'],[2,'Vodafone Together'],[2,'Vodafone TV Essential'],[3,'BT TV Entertainment Plus'],[3,'BT TV Full Works'],[3,'EE TV Full Works']];
 const hubx=X(4)+760,y=k=>560+k*92;
 N.forEach(([i,a,b],k)=>{const sx=X(0)+M+20,x=X(i)+(k%2||i==4?0:0)+150,yy=y(k);s+=`<path d="M${sx} ${yy}H${hubx-320+k*10}C${hubx-170} ${yy} ${hubx-150} 840 ${hubx} 840" fill="none" stroke="${C[k]}" stroke-width="26" stroke-linecap="round"/>`});
 N.forEach(([i,a,b],k)=>{const yy=y(k),x=X(i)+130;s+=`<circle cx="${x}" cy="${yy}" r="29" fill="#fff" stroke="${I}" stroke-width="12"/>`+rect(x+52,yy-36,a.length*22.8+62,72,C[k],20)+t(x+52+30,yy+14,a,42,'#fff')});
 s+=`<circle cx="${hubx}" cy="840" r="112" fill="#fff" stroke="${I}" stroke-width="20"/>`+t(hubx,826,'HBO',48,I,'middle')+t(hubx,880,'Max',48,I,'middle');
 s+=say(0,['How many ways are','there to get','HBO Max?'],null)+arrow(990,1268,I);
 s+=say(1,['With a TV','subscription.'],['Two of them include it.']);
 s+=say(2,['From your phone','company.'],['Together needs three phone lines or more.']);
 s+=say(3,['With your broadband','company’s TV.'],['Three more.']);
 s+=say(4,['Seven plans in all.'],['All of them give you a version with ads.','Do you already have one?']);
 s+=rect(X(5),0,W,H,BG)+end(X(5),['Look up your','own plan.'],['Seven ways to HBO Max, and the same kind','of list for everything else.']);
 return{n,s,src:[null,...Array(4).fill('Plans that include it in the UK. '+DATE),'Not affiliated with any of these companies.'],ink:I,soft:S}})();
// 4. WHO AM I? One subscription, a clue at a time. Each slide lifts a cloth a little higher.
P.who=(()=>{const n=7,BG='#d8f7e6',D='#0c3b2a',So='#3d6f5b';let s=rect(0,0,n*W,H,BG);
 const sy=(i,h,l)=>lines(X(i)+M,176,h,88,D,1.08)+(l?lines(X(i)+M,176+(h.length-1)*95+76,l,44,So,1.32,'start','m'):'');
 // a shelf that runs the whole way
 s+=rect(0,1120,X(6),18,D);const box=(x,ic,z=380)=>rect(x-230,1120-460,460,460,'#fff',40)+icon(ic,x,1120-230,z*.78,B);
 const q=(x,k)=>rect(x-230,1120-460,460,460,B,40)+t(x,1120-160,'?',300,'#fff','middle');
 s+=sy(0,['One subscription.','Five clues.','What is it?'])+q(540)+arrow(990,1268,D);
 [['£8.99 a month.',['Or £95 if you pay for the year.'],'coins'],['You can play games','on me.',null,'game-controller'],['I come with songs.',['Over 100 million, but only on shuffle.'],'music-notes'],['I get you into a','takeaway club.',['Another company’s, at no cost for a year.'],'moped']].forEach((c,i)=>{const h=c.length==4?[c[0],c[1]]:[c[0]],l=c.length==4?c[2]:c[1];s+=sy(i+1,h,l)+box(X(i+1)+540,c[c.length-1])});
 s+=sy(5,['Last one: I bring','parcels too.'],['Got it?'])+box(X(5)+540,'package');
 s+=end(X(6),['Amazon Prime.'],['It’s not only for parcels. See what else your','own plans include.'],{ink:D,soft:So,btn:D});
 return{n,s,src:[null,...Array(5).fill(DATE),'Not affiliated with any of these companies.'],ink:D,soft:So}})();
// 5. SWITCHES. Extras that stay off until you claim them.
P.switch=(()=>{const n=6,OFF='#cdd5f5',BG='#eef1ff',Y=B,W2=I,So=S;let s=rect(0,0,n*W,H,BG);
 s+=`<path d="M0 860H${X(5)+40}" stroke="#cdd5f5" stroke-width="14"/><path d="M${X(1)+540} 860H${X(5)+40}" stroke="${Y}" stroke-width="14"/>`;
 const sw=(i,on)=>{const x=X(i)+260;return rect(x,720,560,280,on?Y:OFF,140)+`<circle cx="${on?x+420:x+140}" cy="860" r="108" fill="#fff"/>`};
 const sy=(i,h,l)=>lines(X(i)+M,176,h,88,W2,1.08)+(l?lines(X(i)+M,176+(h.length-1)*95+76,l,44,So,1.32,'start','m'):'');
 s+=sy(0,['These extras come','with your plan. But','only if you switch','them on.'])+sw(0,0)+arrow(990,1268,W2);
 s+=sy(1,['A Railcard, every year'],['Monzo Max and Perks. You claim it yourself','each year, if you’re eligible.']).replace('font-size="88"','font-size="80"')+sw(1,1)+icon('train-simple',X(1)+430,860,170,'#fff');
 s+=sy(2,['A year of Disney+'],['Uber One, paid yearly. Claim by 24 May 2027.','Not if you have Disney+ now or have claimed','before.'])+sw(2,1)+icon('film-slate',X(2)+430,860,160,'#fff');
 s+=sy(3,['Calm Premium'],['The Platinum Card from Amex, £650 a year.','You enrol in its Experiences app.'])+sw(3,1)+icon('moon-stars',X(3)+430,860,160,'#fff');
 s+=sy(4,['A year of Deliveroo','Plus'],['Silver level. You can get it at no cost if you','have Amazon Prime.'])+sw(4,1)+icon('moped',X(4)+430,860,170,'#fff');
 s+=rect(X(5),0,W,H,BG)+end(X(5),['What’s still off','on yours?'],['Tick the plans you already have and see','every extra, with how to get it.'],{ink:W2,soft:So,btn:B});
 return{n,s,src:[null,...Array(4).fill(DATE),'Not affiliated with any of these companies.'],ink:W2,soft:So}})();
L.draw(P,{out:'out-un',font:css});
