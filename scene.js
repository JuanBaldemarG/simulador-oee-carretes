const canvas=$('floor'),g=canvas.getContext('2d')
const places=[[5,7],[13,7],[21,7],[12,20],[28,13],[36,13],[43.5,13]],paths=[[[7,7],[11,7]],[[15,7],[19,7]],[[23,7],[28,7],[28,11]],[[14,20],[28,20],[28,15]],[[30,13],[34,13]],[[38,13],[41.5,13]]]
const shades={work:'#069d80',blocked:'#c78016',starved:'#6f8296',supply:'#be4d38',waitTech:'#d43932',repair:'#d43932',micro:'#dc8314',setup:'#835cc4',break:'#657283',ready:'#427bc5',end:'#334e70'}
let width,height,zoom=1,angle=.22,elev=.77,center=[24,14],flat=false,focus=-1,drag=null,targets=[],unit,followMode=0,viewTime=0,lastDraw=0,stageIndex=-1,hover=-1
function resize(){
 width=canvas.clientWidth;height=canvas.clientHeight
 let d=[Math.min(devicePixelRatio,1.6),2,1.25,.85][$('res').selectedIndex]||1
 canvas.width=width*d;canvas.height=height*d;g.setTransform(d,0,0,d,0,0)
}
function viewAt(i,mode=0){
 focus=i;followMode=mode;center=i<0?[24,14]:places[i].slice()
 angle=flat?0:.22;elev=flat?Math.PI/2:mode===2?.34:.77;zoom=i<0?1:mode===2?4:2.65
 $('zones').selectedIndex=i+1
 for(let [k,e] of [...$('cams').children].entries())e.className=k===i+1?'on':''
}
function projection(f){flat=f;viewAt(-1);$('three').className=f?'':'on';$('two').className=f?'on':''}
function magnify(k){zoom=Math.max(.72,Math.min(6,zoom*k))}
function demo(v){
 if(document.fullscreenElement&&!v)document.exitFullscreen()
 $('view').classList.toggle('wide',v);document.body.style.overflow=v?'hidden':'';projection(false);resize();if(v&&width<height)zoom=1.03
}
function travel(i,time){
 let [x,y]=places[i],m=sim.machines[i],d=i===3?-1:1
 let task=m.state==='work'?Math.sin(time*.95+i)*.63:0
 return [x+task+(i===4?1.84:0),y+d*(i===3?2.7:2.55)]
}
canvas.onwheel=e=>{e.preventDefault();magnify(e.deltaY>0?.89:1.12)}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.offsetX,e.offsetY,angle,elev,...center,e.shiftKey||flat||e.button===2];followMode=0}
canvas.onpointermove=e=>{
 if(!drag)return
 let dx=e.offsetX-drag[0],dy=e.offsetY-drag[1]
 if(drag[6])center=[drag[4]-(dx*Math.cos(angle)+dy*Math.sin(angle)/Math.sin(elev))/unit,drag[5]+(dx*Math.sin(angle)-dy*Math.cos(angle)/Math.sin(elev))/unit]
 else{angle=drag[2]+dx*.006;elev=Math.max(.28,Math.min(1.47,drag[3]+dy*.005))}
}
canvas.onpointercancel=()=>drag=null
canvas.onpointerup=e=>{if(drag&&Math.hypot(e.offsetX-drag[0],e.offsetY-drag[1])<7){
 let matches=targets.map(([x,y,i])=>[Math.hypot(e.offsetX-x,e.offsetY-y),i]).sort((a,b)=>a[0]-b[0])
 if(matches[0]&&matches[0][0]<Math.max(31,unit*2.4)){selected=matches[0][1];if($('view').classList.contains('wide'))viewAt(selected);else showTab(2)}
 }drag=null}
const dark='#263f54',navy='#145487',teal='#118a95',orange='#ffac23',white='#f2f7fa',gray='#9aaec0',wood='#e9ab5f',tan='#ffd18b',edge='#975427'
function render(ms){
 let delta=Math.min(.1,(ms-lastDraw)/1000);lastDraw=ms
 if(running&&sim.status!=='break')viewTime+=delta*Math.sqrt(speed)
 let tm=viewTime
 if(followMode&&focus>=0)center=travel(focus,tm)
 let a=Math.cos(angle),b=Math.sin(angle),c=Math.sin(elev),d=Math.cos(elev),A=Math.abs(a),B=Math.abs(b)
 unit=zoom*Math.min(width/(51*A+32*B),(height-58)/((51*B+32*A)*c+6*d))
 const u=unit,project=(x,y,z=0)=>[width*.5+((x-center[0])*a-(y-center[1])*b)*u,height*.53+(((x-center[0])*b+(y-center[1])*a)*c-(z-1.5)*d)*u]
 const polygon=(pts,col,stroke)=>{g.beginPath();for(let point of pts)g.lineTo(...point);g.closePath();g.fillStyle=col;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=.65;g.stroke()}}
 function plane(x,y,w,h,col,z=0){polygon([project(x,y,z),project(x+w,y,z),project(x+w,y+h,z),project(x,y+h,z)],col)}
 function line(x,y,z,X,Y,Z,col,r=.07){g.beginPath();g.moveTo(...project(x,y,z));g.lineTo(...project(X,Y,Z));g.lineWidth=Math.max(.55,u*r);g.strokeStyle=col;g.stroke()}
 function box(x,y,z,w,h,l,col){
 let X=x+(b>=0?w:0),Y=y+(a>=0?h:0)
 if(!flat){let side=[project(X,y,z),project(X,y+h,z),project(X,y+h,z+l),project(X,y,z+l)],front=[project(x,Y,z),project(x+w,Y,z),project(x+w,Y,z+l),project(x,Y,z+l)]
 polygon(side,col);polygon(side,'#0c213c64');polygon(front,col);polygon(front,'#04172a29')}
 plane(x,y,w,h,col,z+l)
 }
 function dot(x,y,z,r,col){g.beginPath();g.arc(...project(x,y,z),Math.max(.45,r*u),0,7);g.fillStyle=col;g.fill()}
 function badge(text,x,y,z,col,bg,font=.65){
 let [X,Y]=project(x,y,z),f=Math.min(17,Math.max(width<600?9:11,font*u))
 g.textAlign='center';g.textBaseline='middle';g.font='bold '+f+'px Arial'
 if(bg){let w=g.measureText(text).width;g.fillStyle=bg;g.beginPath();g.roundRect(X-w/2-5,Y-f*.77,w+10,f*1.54,4);g.fill()}
 g.fillStyle=col;g.fillText(text,X,Y)
 }
 function disk(x,y,z,r,col,side=false,stroke){
 const v=Math.abs(side?a*d:c)
 let [X,Y]=project(x,y,z)
 g.beginPath()
 if(side){for(let j=0;j<32;j++){let k=j*Math.PI/16;g.lineTo(...project(x+Math.cos(k)*r,y,z+Math.sin(k)*r))}g.closePath()}
 else g.ellipse(X,Y,r*u,Math.max(.15,r*u*v),0,0,7)
 g.fillStyle=col;g.fill();if(stroke){g.lineWidth=.8;g.strokeStyle=stroke;g.stroke()}
 }
 function flange(x,y,z,r,side=true,drill=true,rotation=0){
 let dy=side?(a>0?1:-1)*r*.13:0,Z=side?z:z+.12*r
 disk(x,y,z,r,edge,side)
 disk(x,y+dy,Z,r,tan,side,edge)
 const point=(v,w)=>{let xx=v*Math.cos(rotation)-w*Math.sin(rotation),yy=w*Math.cos(rotation)+v*Math.sin(rotation);return [x+xx,y+dy+(side?0:yy),Z+(side?yy:0)]}
 for(let i=-3;i<=3;i++){let k=i*r*.255,lim=Math.sqrt(r*r-k*k);line(...point(-lim,k),...point(lim,k),'#b97639',.025*r)}
 if(drill){disk(...point(0,0),r*.166,edge,side);disk(...point(0,0),r*.111,dark,side)
 for(let i=0;i<6;i++){let k=i*1.0472;disk(...point(Math.cos(k)*r*.52,Math.sin(k)*r*.52),r*.044,dark,side)}}
 }
 function reel(x,y,z,r,rot=0){
 let k=a>0?1:-1
 flange(x,y-k*r*.67,z+r,r,true,true,rot)
 for(let j=0;j<16;j++){let p=j*Math.PI/8+rot;line(x+Math.cos(p)*r*.54,y-r*.67,z+r+Math.sin(p)*r*.54,x+Math.cos(p)*r*.54,y+r*.67,z+r+Math.sin(p)*r*.54,j%2?wood:edge,.21*r)}
 flange(x,y+k*r*.67,z+r,r,true,true,rot)
 }
 function boards(x,y,z,n,w=3.4,h=1.8){for(let j=0;j<n;j++){box(x-w/2,y-h/2,z+j*.18,w,h,.15,j%2?wood:tan);if(j===n-1)for(let k=1;k<5;k++)line(x-w/2,y-h/2+k*h/5,z+n*.18,x+w/2,y-h/2+k*h/5,z+n*.18,edge,.026)}}
 function person(x,y,col,walking,hat=orange){
 disk(x+.1,y+.1,.01,.44,'#20314b28')
 let v=walking?.16*Math.sin(8*tm):0
 for(let k of [-1,1]){line(x+k*.13,y,.77,x+k*.16+v*k,y+.02,.15,navy,.19);box(x+k*.16+v*k-.1,y-.09,.02,.21,.32,.12,dark)}
 box(x-.25,y-.16,.72,.5,.34,.69,col);box(x-.258,y-.171,.94,.516,.36,.12,white)
 for(let k of [-1,1])line(x+k*.3,y,1.32,x+k*.34-v*k,y-.2,.83,navy,.15)
 dot(x,y,1.58,.226,'#b97751');disk(x,y,1.75,.32,hat);dot(x,y,1.82,.226,hat)
 }
 const q=[],add=(x,y,fn,extra=0)=>q.push([x*b+y*a+extra,fn])
 targets=[];g.fillStyle='#ced9e4';g.fillRect(0,0,width,height)
 plane(-.2,.4,49.4,28.9,'#a5b5c4');box(0,0,-.5,49,28,.5,'#eef2f5')
 for(let i=1;i<49;i+=2)plane(i,0,.026,28,'#d3dee6')
 for(let i=1;i<28;i+=2)plane(0,i,49,.026,'#d3dee6')
 if(!flat&&a>0){box(0,-.32,0,49,.35,3.5,'#f6f8fa');box(0,0,0,49,.14,.87,navy)
 for(let k=1;k<49;k+=1.5)box(k,0,.8,.055,.11,2.7,'#b8c8d5')
 for(let k of [6,16,26,36,45]){box(k-1.85,0,1.5,3.7,.17,1.47,'#86b7cf');box(k,0,1.5,.075,.19,1.47,white)}}
 if(!flat&&b>0){box(-.3,0,0,.32,28,3.5,white);box(0,0,0,.13,28,.87,navy)}
 for(let [x,y,w,h,col] of [[.55,1.1,23.5,9.2,'#d7e5f0'],[.55,16,20.5,7.9,'#e9e2d5'],[24.3,9.5,15.3,7.6,'#d7e9e8'],[40,9.5,8.45,7.6,'#d4ebdd'],[32,19,16.2,5.5,'#d5e1ed'],[31.7,1.4,16.6,6.5,'#e2e4e9']])plane(x,y,w,h,col)
 for(let [x,y,w,h] of [[.8,11.2,22,.12],[.8,14.8,22,.12],[.8,24.7,47.4,.12],[.8,27.2,47.4,.12],[30,17.7,18,.12]])plane(x,y,w,h,'#e9ac36')
 for(let k=1;k<48;k+=2)plane(k,25.9,1,.12,'#fff')
 for(let i=0;i<7;i++){let [x,y]=places[i],m=sim.machines[i]
 plane(x-2.17,y-1.7,4.85,3.98,'#203d5d2b')
 if($('heat').checked){let a=(m.blocked+m.idle+m.repairTime+m.minorTime)/(sim.planned||1);plane(x-2.8,y-2.5,5.6,5,'rgba(233,73,20,'+Math.min(.9,a*1.6)+')')}
 if(selected===i&&tab===2||focus===i){plane(x-2.52,y-1.96,5.04,3.92,'#ffcc47');plane(x-2.4,y-1.84,4.8,3.68,'#ffedbd')}
 }
 for(let i=0;i<paths.length;i++){
 let path=paths[i],m=sim.machines[i]
 for(let k=1;k<path.length;k++){
 let [x,y]=path[k-1],[X,Y]=path[k],w=X-x,h=Y-y,n=Math.hypot(w,h)
 for(let v of [-.82,.82])line(x+(h?v:0),y+(w?v:0),.72,X+(h?v:0),Y+(w?v:0),.72,dark,.17)
 for(let j=0;j<=n*2;j++){let r=x+w*j/(n*2),v=y+h*j/(n*2);line(r-(h?.78:0),v-(w?.78:0),.7,r+(h?.78:0),v+(w?.78:0),.7,gray,.32)}
 }
 let n=sim.buffers[i]
 for(let j=0;j<Math.min(n,3);j++){let f=(j+.7-.55*Math.max(0,1-(sim.t-m.tick)/24))/Math.min(3,n),v=(path.length-1)*f,k=Math.floor(v),r=v-k,[X,Y]=path[k],x=X+(path[k+1][0]-X)*r,y=Y+(path[k+1][1]-Y)*r
 add(x,y,()=>{if(i===0||i===3)boards(x,y,.8,2,1.18,1.4);else if(i<3)flange(x,y,.8,.69,false,i!==1);else reel(x,y,.77,.66)})}
 }
 for(let i=0;i<3;i++)for(let j=0;j<2;j++){let x=3.4+i*5.2,y=18.9+j*2.35;if(i!==2)add(x,y,()=>boards(x,y,.06,Math.min(8,Math.ceil(sim.stock/24)),4.3))}
 for(let k=0;k<6;k++){let x=3.1+k*3.55;add(x,2.8,()=>boards(x,2.8,0,Math.min(6,Math.ceil(sim.stock/30)),3.15,1.55))}
 for(let k=0;k<5;k++)add(33+k*3.12,4.7,()=>{let x=33+k*3.12;box(x-1.15,3,.05,2.3,2.8,.22,'#a16d45');for(let j=0;j<3;j++)flange(x,4.38,.3+j*.24,1.12,false)})
 for(let i=0;i<Math.min(10,sim.good%11);i++){let x=33.8+i%5*3,y=20+Math.floor(i/5)*2.58;add(x,y,()=>reel(x,y,.15,1.21))}
 for(let k=0;k<3;k++)add(18+k*2.1,22.45,()=>{let x=17.1+k*2.1;box(x,21.6,0,1.73,1.55,.99,navy);box(x+.1,21.7,1,1.5,1.35,.06,gray);for(let j=0;j<5;j++)line(x+.18+j*.31,21.78,1.1,x+.18+j*.31,22.93,1.1,dark,.12)})
 for(let i=0;i<7;i++){
 let [x,y]=places[i],m=sim.machines[i],active=m.state==='work',move=active?Math.sin(tm*4):0,st=shades[m.state],body=[$('color').selectedIndex===0?[navy,navy,navy,teal,teal,navy,'#188763'][i]:st][0]
 add(x,y,()=>{
 box(x-1.95,y-1.42,0,3.9,2.84,.86,body);box(x-2,y-1.46,.85,4,2.92,.15,gray)
 if(i<4){
 if(i===0||i===3)boards(x,y,1,1,3.5,2.1)
 else flange(x,y,1,1.23,false,i===2)
 for(let j of [-1,1]){box(x+j*1.69-.13,y-1.25,1,.26,.3,1.94,white);box(x+j*1.69-.13,y+1,1,.26,.3,1.94,white);box(x+j*1.69-.13,y-1.23,2.94,.26,2.53,.23,navy)}
 let v=y+move*.77;box(x-1.87,v-.17,2.78,3.74,.34,.42,body)
 box(x+move*.83-.44,v-.38,2.1,.88,.76,1.39,orange);box(x+move*.83-.15,v-.16,1.16,.3,.32,1,dark)
 if(i===0||i===3)disk(x+move*.83,v,1.67,.56,gray,true,dark)
 if(i===2)for(let k of [-.58,.58])line(x+k,v,2.7,x+k,v,1.19,navy,.12)
 }else{
 if(i===4){box(x-1.75,y-1.19,1,.29,2.38,2.25,orange);box(x+1.45,y-1.19,1,.29,2.38,2.25,orange)}
 if(i===5||i===6){for(let k of [-1.79,1.66])box(x+k,y-.26,1,.22,.53,2.97,body);box(x-1.8,y-.26,3.86,3.7,.53,.32,i===5?orange:teal)}
 if(m.job||m.state==='blocked')reel(x,y,1,1.26,active?tm*.54:0)
 if(i===6&&active)line(x-1.52,y+.98,2.4+move,x+1.52,y+.98,2.4+move,'#20fd92',.07)
 }
 box(x+1.49,y+1.12,.9,.66,.62,1.48,white);box(x+1.57,y+1.75,1.62,.48,.08,.53,dark)
 line(x+1.73,y+1.35,2.35,x+1.73,y+1.35,3.35,dark,.1);dot(x+1.73,y+1.35,3.4,.22,st)
 })
 if(i<sim.c.team){
 let [px,py]=travel(i,tm)
 if($('presence').checked)disk(px,py,.05,2.35,'#fff9ac7d')
 add(px,py,()=>person(px,py,'#ffab0d',active))
 }
 }
 for(let i=0;i<sim.c.tech;i++){
 let m=sim.machines.filter(x=>x.state==='repair').reverse()[i],x=m?places[m.i][0]-1.42:16+i*1.4,y=m?places[m.i][1]+2.1:17.4
 add(x,y,()=>person(x,y,'#3185c2',!!m,white))
 }
 let truckX=2+((tm*2)%42),y=25.94
 add(truckX,y,()=>{let x=truckX;box(x-1.19,y-.68,.27,2.2,1.36,.88,orange);for(let dx of [-.78,.68])for(let v of [-.64,.64])dot(x+dx,y+v,.34,.35,dark)
 box(x-.45,y-.59,1.18,1.11,1.16,.86,'#7290a0');box(x-.57,y-.64,2.04,1.36,1.28,.13,dark)
 for(let v of [-.54,.54])box(x+1.02,y+v,.12,.13,.11,2.58,dark)
 if(sim.good>=10)reel(x+2,y,.21,.76);else boards(x+2,y,.21,4,1.47,1.44)})
 q.sort((l,r)=>l[0]-r[0]).forEach(item=>item[1]())
 const display=$('labels').selectedIndex
 if(display!==2&&width>550){
 badge(T('MADERA','LUMBER'),10.7,.6,3.9,navy)
 badge(T('TAPAS','FLANGES'),39,.6,3.9,navy)
 badge(T('HERRAJES','HARDWARE'),20,24,0,navy)
 badge(T('PRODUCTO TERMINADO','FINISHED REELS'),40.3,24.1,0,navy)
 }
 for(let i=0;i<7;i++){
 let [x,y]=places[i],m=sim.machines[i],h=flat?0:3.75
 targets.push([...project(x,y,h*.45),i])
 if(display!==2){
 let name=width<610&&zoom<1.5?code(i):stations()[i]
 let k=i===3?y+4.1:i===4?y-1:y-2.1
 badge(name,x,k,h,'white',shades[m.state],.7);targets.push([...project(x,k,h),i])
 if(display===1||m.down)badge(m.down?Math.ceil(m.down/60)+' min':state(m.state),x,y+2.1,1.45,'white',m.down?'#b02926':dark)
 }
 }
 if(display!==2&&width>610)paths.forEach((path,i)=>{let [x,y]=path[0],p=path[1];badge(sim.buffers[i]+'/'+sim.c.capacity,(x+p[0])/2-(i===2?1:0),(y+p[1])/2+(i===2?-.85:.72),.1,dark,'#ffffffeb',.54)})
 let intensity=+($('intensity').value)/100,brightness=[.94+.1*Math.sin(sim.t/12000),.85,1,.79,.61][$('light').selectedIndex]||1
 canvas.style.filter='brightness('+brightness*intensity+')'
}
