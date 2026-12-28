"use strict";
// El tiempo se expresa en segundos. Cada réplica utiliza flujos de azar independientes.
const list=(n,f)=>Array.from({length:n},(_,i)=>f(i)),sum=a=>a.reduce((x,y)=>x+y,0)
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const base={seed:42,ideal:120,breakMin:30,target:180,batch:60,setup:10,capacity:6,rate:96,mtbf:420,mttr:9,micro:27,microSec:21,defect:3,startDef:12,ramp:4,tech:1,slats:16,variation:8,stock:180,supply:90,team:7,goal:85,unitCost:0,cycle:[48,51,49,99,113,94,90]}
const plans=[{}, {mtbf:95,mttr:15},{batch:24,setup:16},{rate:78,micro:8,microSec:36},{defect:12,startDef:28},{capacity:2,stock:90,supply:80},{mtbf:800,mttr:5,setup:5,defect:1,rate:100,tech:2,variation:3},{cycle:[48,78,49,99,113,94,90]}]
const defaults=i=>({...base,...plans[i],cycle:[...(plans[i]?.cycle||base.cycle)]})
const feeding=[[],[0],[1],[],[2,3],[4],[5]],counts=[[],[1],[1],[],[2,1],[1],[1]]
const dur=28800, zeros=()=>list(6,()=>0),vector=()=>[0,0,0,0,0,0,0,0,0,0,0,0]
function factory(settings,fast=false,seed=settings.seed){
 const c={...settings,cycle:[...settings.cycle]}, gen=i=>random((seed+1)*7919+i*104729)
 let s={c,fast,seed,hold:0,t:0,planned:0,run:0,good:0,rework:0,bad:0,launchBad:0,total:0,stops:zeros(),credit:0,history:[],trend:[],log:[],orders:[],order:1,orderQty:0,startLeft:c.ramp,qualityUntil:0,slowUntil:0,stop:0,stopCause:'',stock:c.stock,hardware:c.stock,woodUsed:0,hardwareUsed:0,woodIn:c.stock,hardwareIn:c.stock,nextTruck:c.supply*60,events:0,repair:0,setupLeft:0,pending:false,reason:0,causes:{},defects:[0,0,0,0],qc:gen(31),cause:gen(32),recent:[],buffers:[4,4,4,2,2,2].map(x=>Math.min(c.capacity,x)),machines:list(7,i=>({i,phase:0,job:false,done:0,work:0,idle:0,blocked:0,fault:0,repairs:0,repairTime:0,down:0,minor:0,minorTime:0,unattended:0,state:'ready',rand:gen(i),rng:gen(i+8),mr:gen(i+16),tick:0,why:'',batches:0})),lossByStation:list(7,()=>0)}
 s.initial=s.buffers.slice();s.startStock=c.stock
 s.emit=(i,type,info='')=>{if(!fast){s.log.push({t:s.t,i,type,info})}}
 s.emit(-1,'SHIFT_START');s.emit(-1,'ORDER',1);s.history[0]=snapshot(s)
 return s
}
// Keep an exact one-hour trailing window. Entries are cumulative at second boundaries.
const HORIZON=3600
function snapshot(s){return [s.t,s.planned,s.run,s.total,s.good,s.launchBad,...s.stops,s.machines[6].phase*s.c.ideal]}
function metric(s,ago=0){
 const begin=ago?Math.max(0,s.t-ago*60):0
 const prior=begin?s.history[begin%(HORIZON+1)]:null
 if(begin&&prior?.[0]!==begin)throw Error('Window unavailable')
 const [elapsed,plan,run,total,good,start,down,setup,micro,supply,waiting,unused,boundary]=snapshot(s).map((n,i)=>n-(prior?prior[i]:0))
 const stops=[down,setup,micro,supply,waiting,unused],ideal=s.c.ideal
 const A=plan?run/plan:NaN,P=run?total*ideal/run:NaN,Q=total?good/total:NaN,O=plan?good*ideal/plan:NaN
 // Earned standard seconds of the unfinished final inspection differ at the two ends.
 // Count only finished reels for OEE. Do not label the WIP change as a speed loss.
 const carry=Math.abs(boundary)<1e-7?0:boundary
 const speedLoss=run-total*ideal-micro-carry
 const loss=[down,setup,micro,Math.abs(speedLoss)<1e-7?0:speedLoss,(total-good-start)*ideal,start*ideal]
 return {elapsed,plan,run,total,good,start,bad:total-good,A,P,Q,O,loss,stops,net:good*ideal,carry}
}
function effectiveCycle(c,i,variation=1,slow=false){
 const adjusted=c.cycle[i]*(i===3?c.slats/16:1)*variation*100/c.rate*(slow?1.4:1)*(i<c.team?1:1.42)
 return Math.max(i===6?c.ideal:1,adjusted)
}
function failure(s,i,seconds){
 let m=s.machines[i];if(m.down)return false
 m.down=seconds;m.state="repair";m.currentService=0;m.fault++;s.events++;s.emit(i,'FAIL',seconds);return true
}
function intervention(s,key,i){
 if(s.t>=dur)return false
 let m=s.machines[i],c=s.c
 if(key==='fail')return failure(s,i,60*c.mttr)
 if(key==='minor'){if(m.minor||m.down)return false;m.minor=c.microSec;m.state='micro';s.emit(i,'MICRO',m.minor)}
 if(key==='change'){if(s.setupLeft||s.pending)return false;s.pending=true}
 if(key==='bad'){s.qualityUntil=s.t+900;s.emit(6,'QUALITY_ALERT')}
 if(key==='slow'){s.slowUntil=s.t+900;s.emit(i,'SLOW')}
 if(key==='empty'){s.emit(0,'STOCK_HOLD');s.hold=s.t+900}
 if(key==='truck'){s.hold=0;truck(s)}
 if(key==='repair'){if(!m.down)return false;m.down=1}
 return true
}
function truck(s){s.stock+=s.c.stock;s.hardware+=s.c.stock;s.woodIn+=s.c.stock;s.hardwareIn+=s.c.stock;s.emit(-1,'TRUCK',s.c.stock)}
function inspect(s){
 let c=s.c,launch=s.startLeft>0,prob=launch?c.startDef:c.defect
 const bad=s.qc()*100<Math.min(100,prob+(s.t<=s.qualityUntil?22:0))
 let reason=bad?Math.floor(s.cause()*4):-1
 s.total++;s.orderQty++
 if(bad){if(reason===3)s.rework++;s.bad++;if(launch)s.launchBad++;s.defects[reason]++;s.emit(6,'REJECT',reason)}
 else{s.good++;s.emit(6,'PASS',s.total)}
 if(launch){s.startLeft--;s.emit(6,"QC_START",s.total)}
 if(!s.fast){s.recent.unshift({id:s.total,t:s.t,order:s.order,reason,launch});}
 if(s.orderQty>=c.batch)s.pending=true
}
function step(s){
 if(s.t>=dur)return
 let t=s.t++,c=s.c,b=s.buffers,M=s.machines
 if(t>=s.nextTruck){truck(s);s.nextTruck+=c.supply*60}
 let rest=t>=14400&&t<14400+c.breakMin*60
 if(t===14400&&rest)s.emit(-1,'BREAK')
 if(t===14400+c.breakMin*60&&c.breakMin)s.emit(-1,'RESUME')
 if(!rest){
 s.planned++
 if(s.pending){s.pending=false;s.setupLeft=c.setup*60;s.emit(-1,'SETUP',c.setup);s.orders.push([s.order,s.orderQty]);s.order++;s.orderQty=0;s.startLeft=c.ramp;if(!s.setupLeft)s.emit(-1,'ORDER',s.order)}
 if(s.setupLeft){s.stops[1]++;s.setupLeft--;s.status='setup';for(let m of M)m.state='setup';if(!s.setupLeft)s.emit(-1,'ORDER',s.order)}
 else{
 let tech=c.tech
 for(let i=6;i>=0;i--){
 let m=M[i],old=m.state
 if(m.down){if(!s.fast&&tech>0&&old!=='repair')s.emit(i,'CREW')
 m.state=tech>0?'repair':'waitTech';m.repairTime++;if(tech>0){tech--;m.currentService++;m.down--;if(!m.down){m.service=(m.service||0)+m.currentService;m.currentService=0;m.repairs++;s.emit(i,'UP');if(i===6)s.startLeft=c.ramp}}continue}
 if(m.minor){m.state='micro';m.minor--;m.minorTime++;continue}
 if(i<6&&b[i]>=c.capacity&&!m.job){m.blocked++;m.state='blocked';if(old!==m.state)s.emit(i,'BLOCK');continue}
 if(!m.job){
 if((i===0||i===3)&&(s.stock<(i===0?1:2)||t<s.hold)||i===4&&!s.hardware){m.idle++;m.state='supply';if(old!==m.state)s.emit(i,'EMPTY');continue}
 let inputs=feeding[i],ok=true
 for(let j=0;j<inputs.length;j++)if(b[inputs[j]]<counts[i][j]){ok=false;break}
 if(!ok){m.missing=inputs.find((v,j)=>b[v]<counts[i][j]);m.idle++;m.state='starved';if(old!==m.state)s.emit(i,'STARVE');continue}
 for(let j=0;j<inputs.length;j++)b[inputs[j]]-=counts[i][j]
 if(i===0||i===3){let k=i===0?1:2;s.stock-=k;s.woodUsed+=k}
 if(i===4){s.emit(i,"ASSEMBLE");s.hardware--;s.hardwareUsed++}
 m.job=true;m.phase=0;m.factor=1+(m.rand()-.5)*c.variation/50
 }
 if(m.rng()<1/(60*c.mtbf)){failure(s,i,Math.max(1,Math.round(c.mttr*60*(.65+.7*m.rng()))));m.state=tech>0?'repair':'waitTech';m.repairTime++;if(tech>0){tech--;m.currentService++;m.down--}continue}
 if(m.mr()<1/(60*c.micro)){m.minor=c.microSec-1;m.state='micro';m.minorTime++;s.emit(i,'MICRO',c.microSec);continue}
 if(old!=='work'&&old!=='ready')s.emit(i,'RESTART');m.state='work';m.work++
 const cycle=effectiveCycle(c,i,m.factor,t<s.slowUntil)
 m.phase+=1/cycle
 if(m.phase>=1-1e-9){
 m.job=false;m.done++;m.phase=0;m.tick=s.t
 if(i<6){b[i]++;s.emit(i,'COMPLETE',m.done)}else inspect(s)
 }
 }
 let line=M[6],root=6
 while(M[root].state==='starved'&&feeding[root].length){root=M[root].missing}
 s.reason=root;s.status=line.state==='starved'?M[root].state:line.state
 if(line.state==='work'||line.state==='micro'){s.run++;if(line.state==='micro')s.stops[2]++}
 else if(line.state==='starved'&&!['repair','waitTech','supply'].includes(M[root].state)){
 s.run++;if(M[root].state==='micro')s.stops[2]++;else s.stops[4]++
 }else{s.stops[0]++;s.lossByStation[root]++;if(M[root].state==='supply')s.stops[3]++}
 if(line.state==='starved')s.status='starved'
 }
 }else{for(let m of M)m.state='break';s.status='break'}
 if(!s.fast){
 s.history[s.t%(HORIZON+1)]=snapshot(s)
 if(s.t%60===0)s.trend.push(metric(s,60).O)
 if(s.t===dur)s.emit(-1,'END')
 }
}
function validate(s){
 let v=metric(s),M=s.machines,fed=i=>M[i].done+Number(M[i].job)
 const ok=s.buffers.every((n,i)=>n>=0&&n<=s.c.capacity&&s.initial[i]+M[i].done-n===fed(i===2?4:i+1)*(i===2?2:1))
 const planned=s.t-Math.max(0,Math.min(s.t-14400,60*s.c.breakMin))
 const stationsOK=M.every(m=>m.blocked+m.idle+m.work+m.repairTime+m.minorTime+s.stops[1]===planned&&
  (m.service||0)+(m.currentService||0)<=m.repairTime&&m.repairs+Number(m.down>0)===m.fault)
 if(!stationsOK||planned!==s.planned||sum(s.lossByStation)!==s.stops[0]||sum(s.defects)!==s.bad||
 s.rework!==s.defects[3]||sum(M.map(m=>m.fault))!==s.events||s.woodUsed!==fed(0)+2*fed(3)||s.hardwareUsed!==fed(4)||
 s.orders.reduce((n,r)=>n+r[1],s.orderQty)!==s.total)throw Error('Station ledger')
 if(!ok||s.woodIn!==s.woodUsed+s.stock||s.hardwareIn!==s.hardware+s.hardwareUsed||s.total!==s.good+s.bad||s.total!==M[6].done||Math.abs(sum(v.loss)+v.net+v.carry-v.plan)>1e-7||v.loss.some(x=>!Number.isFinite(x)||x<0)||v.P>1.000001||v.O>1.000001||s.run+s.stops[0]+s.stops[1]!==s.planned||s.total&&Math.abs(v.O-v.A*v.P*v.Q)>1e-8)throw Error('OEE / WIP')
 return true
}
