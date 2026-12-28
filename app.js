"use strict";
let sim=factory(defaults(0)),running=true,speed=1,tab=0,selected=1,scenario=0,filter=-2,runResults=[],experimentBusy=false,logMode=0,clockLast=performance.now(),carry=0,stamp=0,noticeUntil=0,logMessage='',selectedEvent=-1,helpIndex=0
const pct=(v,d=1)=>Number.isFinite(v)?(100*v).toFixed(d)+'%':'—',num=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—',mins=(v,d=1)=>num(v/60,d)+' min',pad=v=>String(v).padStart(2,'0'),clock=t=>pad(6+Math.floor(t/3600))+':'+pad(Math.floor(t/60)%60)+':'+pad(t%60),code=i=>'M'+pad(i+1),dot=(c,l)=>'<span><i style="background:'+c+'"></i>'+l+'</span>',tile=(l,v,s='')=>'<div class=tile><strong>'+v+'</strong><small>'+l+'</small>'+(s?'<small>'+s+'</small>':'')+'</div>',bar=(v,c='#2378bf')=>'<div class=bar><div style="background:'+c+';width:'+Math.max(0,Math.min(100,v*100||0))+'%"></div></div>',row=(l,v)=>'<div class=between><span>'+l+'</span><b>'+v+'</b></div>',button=(label,fn,cl='')=>'<button class="'+cl+'" onclick="'+fn+'">'+label+'</button>',table=(head,rows)=>'<table><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
function options(id,items,index){let el=$(id),k=index??Math.max(0,el.selectedIndex);el.innerHTML=items.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('');el.selectedIndex=k}
const navNames=()=>words('OEE;Parámetros|Parameters;Detalle|Details;Bitácora|Event log').map((x,i)=>i?x:'OEE')
const factors=()=>words('Disponibilidad|Availability;Desempeño|Performance;Calidad|Quality')
const colors=['#217ae0','#ef842a','#00a487']
function ring(values,size=120){return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 120 120">'+values.map((x,i)=>[0,1].map(j=>'<circle cx="60" cy="60" r="'+(54-13*i)+'" fill="none" stroke="'+(j?(values.length===1?'#ffae14':colors[i]):'#e0e9f1')+'" stroke-width="10" pathLength="100" stroke-dasharray="'+(j?Math.min(100,100*x||0):100)+' 100" transform="rotate(-90 60 60)"/>').join('')).join('')+'</svg>'}
const engine=i=>sim.machines[i]
function setLanguage(v){
 english=v;document.documentElement.lang=v?'en':'es'
 try{localStorage.setItem('oee-reels-locale',v?'en':'es')}catch{}
 for(let e of document.querySelectorAll('[data-t]'))e.textContent=L(e.dataset.t)
 for(let id of ['es','en']){$(id).className=id===document.documentElement.lang?'on':'';$(id).setAttribute('aria-pressed',!!$(id).className)}
 $('title').textContent=document.title=T('Simulador 3D de producción de carretes de madera','3D Wooden Reel Production Simulator')
 $('creator').textContent=T('Creador de esta versión académica · Dr. Juan Baldemar Garza Villegas','Creator of this academic version · Dr. Juan Baldemar Garza Villegas')
 $('byline').textContent=T('OEE tradicional y seis grandes pérdidas · Datos sintéticos · ','Traditional OEE and six big losses · Synthetic data · ')+$('creator').textContent
 $('rights').textContent=T('© 2026 Dr. Juan Baldemar Garza Villegas. Todos los derechos reservados. Se permite el uso de este sitio con fines académicos.','© 2026 Dr. Juan Baldemar Garza Villegas. All rights reserved. Academic use of this site is permitted.')
 options('preset',scNames(),scenario);$('preset').lastElementChild.disabled=true
 options('light',words('Por hora|By time;Amanecer|Dawn;Mediodía|Noon;Atardecer|Dusk;Noche|Night'))
 options('res',words('Automática|Auto;Alta|High;Media|Medium;Baja|Low'))
 options('color',words('Proceso|Process;Estado|Status'))
 options('labels',words('Estaciones|Stations;Todas|All;Ninguna|None'))
 options('period',words('Turno completo|Full shift;Últimos 60 min|Last 60 min'))
 let areas=[T('Vista general','Overview'),...stations()]
 options('zones',areas,focus+1);$('cams').innerHTML=areas.map((x,i)=>button(x,'viewAt('+(i-1)+')',i===focus+1?'on':'')).join('')
 $('keys').innerHTML=['work','blocked','starved','repair','micro','setup'].map(k=>dot(shades[k],state(k))).join('')
 $('stops').innerHTML=guideSteps.map((a,i)=>button((i+1)+'. '+L(a[1]),'tour('+i+')')).join('')
 if(stageIndex>=0)walkText()
 const checked=[...$('choices').querySelectorAll('input')].map(e=>e.checked)
 $('choices').innerHTML=scNames().map((x,i)=>'<label><input type=checkbox id=choice'+i+' '+((checked[i]??[0,1,4,6].includes(i))?'checked ':'')+(i===0?'disabled':'')+'>'+x+'</label>').join('')
 setSpeed(speed);setMethod();showTab(tab);if(!experimentBusy)drawResults();resize();refresh()
}
function setSpeed(v){speed=v;$('speeds').innerHTML=[1,2,5,15].map(k=>button(k+'×','setSpeed('+k+')',v===k?'on':'')).join('')}
function restart(cfg=sim.c){sim=factory(cfg);running=true;carry=0;stageIndex=-1;$('walk').hidden=true;filter=-2;noticeUntil=0;viewAt(-1);showTab(tab);refresh()}
function toggle(){if(sim.t>=dur)restart();else running=!running;refresh()}
function machineSelect(i,go=true){selected=i;if(go)viewAt(i);showTab(2)}
function showTab(n){
 tab=n;$('tabs').innerHTML=navNames().map((x,i)=>button(x,'showTab('+i+')',i===n?'on':'')).join('')
 let p=$('panel')
 if(n===0)p.innerHTML='<div id=live></div>'
 if(n===1)p.innerHTML=params()
 if(n===2)p.innerHTML='<select id=inspectStation onchange="machineSelect(this.selectedIndex)"></select><div class=row style="margin:9px 0">'+button(T('Seguir','Follow'),'track(1)')+button(T('Vista cercana','Close-up'),'track(2)')+button(T('General','Overview'),'viewAt(-1)')+'</div><div id=live></div>'
 if(n===3)p.innerHTML='<div class=row><select id=eventStation onchange="filter=this.selectedIndex-2;updatePanel()"></select><select id=eventType onchange="logMode=this.selectedIndex;updatePanel()"></select>'+button('CSV','exportLog()')+'</div><div id=live></div>'
 if(n===2)options('inspectStation',stations().map((x,i)=>code(i)+' · '+x),selected)
 if(n===3){options('eventStation',[T('Todas las estaciones','All stations'),T('Línea','Line'),...stations()],filter+2);options('eventType',words('Todos los eventos|All events;Paros|Stops;Producción|Production;Calidad|Quality;Logística|Logistics'),logMode)}
 if(n===1){options('actionStation',stations(),selected);$('actionStation').onchange=e=>selected=e.target.selectedIndex}
 p.scrollTop=0;updatePanel()
}
function track(mode){projection(false);viewAt(selected,mode);$('view').scrollIntoView({block:'start'})}
function eventText(e){return (L(eventDict[e.type]||e.type))+(e.info!==''?' · '+(e.type==='REJECT'?defects()[e.info]:e.info):'')}
function entries(records){return records.map(e=>'<div class=log><small>'+clock(e.t)+' · '+(e.i<0?'MES':code(e.i))+'</small> <b>'+e.type+'</b><br>'+eventText(e)+'</div>').join('')||T('Sin eventos con este filtro.','No matching events.')}
function selectedLogs(){let rx=[/.*/,/FAIL|UP|MICRO|SETUP|CREW|BREAK|RESUME|RESTART|SLOW/,/ORDER|PASS|COMPLETE|ASSEMBLE|SHIFT|END/,/REJECT|PASS|QUALITY|QC_/,/TRUCK|STARVE|STOCK|BLOCK|EMPTY/][logMode];return sim.log.filter(e=>(filter===-2||e.i===filter||stageIndex>=0&&e.i===-1)&&rx.test(e.type)).reverse()}
function updatePanel(){
 const s=sim,v=metric(s),n=stations(),c=s.c
 if(tab===1)return
 let out=$('live')
 if(tab===0){
 const worst=largest(v.loss)
 out.innerHTML='<div class="row nowrap">'+ring([v.A,v.P,v.Q])+'<div><b class=stat>'+pct(v.O)+'</b><br>'+T('OEE del turno','Shift OEE')+'<p class=muted>'+T('Meta ','Target ')+c.goal+'% · '+(isFinite(v.O)?((v.O*100-c.goal).toFixed(1)+' pp'):'—')+'</p></div></div><div class=tiles>'+[v.A,v.P,v.Q].map((x,i)=>tile(dot(colors[i],factors()[i]),pct(x))).join('')+'</div>'+table([T('Proceso','Process'),T('Estado','State'),T('Salida','Output'),T('Uso','Busy')],s.machines.map((m,i)=>[button(n[i],'machineSelect('+i+')','link'),dot(shades[m.state],state(m.state)),m.done,pct(m.work/s.planned,0)]))+'<p class=muted>'+T('Salida por estación en tableros, tapas, juegos o carretes. El OEE se mide al final de la línea.','Station counts are blanks, flanges, kits or reels. OEE is measured at the line exit.')+'</p><div class=notice><b>'+T('Principal pérdida del turno','Largest shift loss')+'</b><br>'+(v.loss[worst]>0?losses()[worst]+' · '+mins(v.loss[worst]):'—')+'</div><div class=soft>'+row(T('Disponible para operación','Planned production'),mins(v.plan))+row(T('Tiempo de operación','Run time'),mins(v.run))+row(T('Tiempo neto','Net run time'),mins(v.total*c.ideal))+row(T('Valor agregado','Fully productive'),mins(v.net))+'</div>'+button(T('Ver fórmulas','View formulas'),'help(2)','link')
 }else if(tab===2){
 let m=engine(selected),i=selected
 let explain=words('Un tablero por ciclo. Comparte madera con el corte de duelas.|One blank per cycle. Shares wood stock with stave cutting.;Convierte un tablero en una tapa. Se requieren dos por unidad terminada.|Makes one flange from a blank. Two are needed per reel.;Prepara el barreno central y los orificios de los tirantes.|Machines the central bore and tie-rod holes.;Prepara un juego de duelas por ciclo. El tiempo escala con su cantidad.|Cuts one set per cycle. Time scales with stave count.;Espera dos tapas, un juego de duelas y herrajes antes de iniciar.|Waits for a pair of flanges, a stave kit and hardware.;Fija las tapas al tambor mediante tirantes.|Secures flanges to the drum with tie rods.;Libera una unidad conforme o registra un rechazo. Aquí se cuenta la producción.|Passes or rejects one reel. This is the production count point.')
 out.innerHTML='<h3>'+n[i]+' · '+dot(shades[m.state],state(m.state))+'</h3><p>'+explain[i]+'</p>'+bar(m.phase,shades[m.state])+row(T('Avance de ciclo','Cycle progress'),pct(m.phase,0))+'<div class=tiles>'+tile(T('Unidades','Units'),m.done)+tile(T('Fallas','Failures'),m.fault)+tile(T('Ocupación','Busy'),pct(m.work/s.planned,0))+'</div>'+row(T('Ciclo nominal','Nominal cycle'),num(effectiveCycle(c,i))+' s')+row(T('Trabajo activo','Working'),mins(m.work))+row(T('Sin insumo','Starved'),mins(m.idle))+row(T('Bloqueo','Blocked'),mins(m.blocked))+row(T('Avería y espera','Failure and wait'),mins(m.repairTime))+row(T('Microparos','Minor stops'),mins(m.minorTime))+row(T('Reparación restante','Repair remaining'),mins(m.down))+row(T('Operador','Operator'),i<c.team?'OP-'+pad(i+1):T('Compartido','Shared'))+'<h3>'+T('Últimos eventos','Latest events')+'</h3>'+entries(s.log.filter(e=>e.i===i).slice(-9).reverse())
 }else out.innerHTML=entries(selectedLogs().slice(0,70))
}
const groups=[
['Demanda y materiales|Demand and materials',['target','Meta de carretes buenos|Good reel target',1,800],['goal','Meta OEE %|OEE target %',1,100],['stock','Unidades por entrega|Units per delivery',5,600],['supply','Intervalo de entrega (min)|Delivery interval (min)',5,480],['batch','Tamaño del lote|Batch size',5,600],['setup','Cambio y ajuste (min)|Changeover (min)',0,90]],
['Operación|Operations',['rate','Velocidad nominal %|Nominal speed %',40,100],['variation','Variación de ciclo ± %|Cycle variability ± %',0,35],['team','Operadores asignados|Dedicated operators',3,7],['tech','Técnicos|Technicians',1,4],['slats','Duelas por carrete|Staves per reel',8,32]],
['Mantenimiento|Maintenance',['mtbf','MTBF por equipo (min)|MTBF per machine (min)',10,10000],['mttr','MTTR (min)|MTTR (min)',1,90],['micro','Min entre microparos|Min between minor stops',2,500],['microSec','Microparo (s)|Minor stop (s)',1,119]],
['Calidad|Quality',['defect','Defectos en producción %|Process defects %',0,100],['startDef','Rechazos de arranque %|Startup rejects %',0,100],['ramp','Piezas de arranque|Startup units',0,30]],
['Ciclos nominales (s) por operación|Nominal operation cycles (s)',...list(7,i=>['cycle'+i,'',15,360])],
['Reinician el turno|Restart the shift',['ideal','Ciclo estándar de línea (s)|Standard line cycle (s)',30,360],['breakMin','Descanso planeado (min)|Planned break (min)',0,90],['capacity','Capacidad por reserva|Buffer capacity',2,30],['seed','Semilla|Seed',1,999999]]]
function valueOf(k){return k.startsWith('cycle')?sim.c.cycle[+k[5]]:sim.c[k]}
function params(){
 let actions=['fail','minor','repair','change','slow','bad','empty','truck']
 return '<strong>'+T('Intervenir en el turno','Intervene in shift')+'</strong><p>'+T('Las tres primeras acciones afectan la estación elegida. Las demás se aplican a la línea.','The first three actions affect the selected station. Others affect the line.')+'</p><select id=actionStation></select><div class=row style="margin-top:8px">'+words('Averiar|Trigger failure;Microparo|Minor stop;Reparar|Repair;Cambio de lote|Changeover;Bajar ritmo|Slow line;Más defectos|More defects;Retener material|Hold supply;Recibir material|Restock').map((t,i)=>button(t,"applyAction('"+actions[i]+"')")).join('')+'</div><div id=message aria-live=polite></div>'+groups.map(([title,...rows])=>'<h3 class=soft>'+L(title)+'</h3>'+rows.map(([k,l,min,max])=>'<div class=between><label for="f'+k+'">'+(l?L(l):stations()[+k[5]])+'</label><input id="f'+k+'" type=number min="'+min+'" max="'+max+'" step=1 value="'+valueOf(k)+'" onchange="edit(this)"></div>').join('')).join('')
}
function edit(input){
 let k=input.id.slice(1),v=Math.max(+input.min,Math.min(+input.max,Math.round(+input.value)))
 if(!input.value||!Number.isFinite(v))v=valueOf(k)
 input.value=v;if(valueOf(k)===v)return
 scenario=8;$('preset').selectedIndex=8
 if(k.startsWith('cycle'))sim.c.cycle[+k[5]]=v;else sim.c[k]=v
 if(k==='supply')sim.nextTruck=sim.t+v*60
 if(['capacity','breakMin','ideal','seed'].includes(k))restart()
 else sim.emit(-1,'CHANGE',k+' = '+v)
 refresh()
}
function applyAction(k){
 const ok=intervention(sim,k,selected)
 $('message').innerHTML='<p class=notice>'+clock(sim.t)+' · '+(ok?T('Intervención registrada.','Action recorded.'):T('Acción no disponible en el estado actual.','Unavailable in the current state.'))+'</p>'
 refresh()
}
function largest(values){return values.indexOf(Math.max(...values))}
function dashboard(){
 const s=sim,c=s.c,v=metric(s),r=metric(s,60),m=$('period').selectedIndex?r:v,n=stations()
 let text=s.t>=dur?T('Nuevo turno','New shift'):running?T('Pausa','Pause'):T('Continuar','Resume')
 $('play').textContent=text;$('demoplay').textContent=text
 $('note').innerHTML='<b>'+scNames()[scenario]+'</b>　'+scDesc()[scenario]+'　<b>'+clock(s.t)+' · '+num(s.t/3600)+' / 8 h</b>'
 $('hud').innerHTML='<div>'+clock(s.t).slice(0,5)+'<small>'+T('Orden ','Order ')+pad(s.order)+'</small></div>'+ring([r.O],44)+'<div>'+pct(r.O,1)+'<small>OEE · 60 min</small></div>'
 let fault=s.machines.find(m=>m.down>0)
 $('alert').className=fault&&s.t<dur?'warn':''
 $('alert').textContent=s.t>=dur?T('Turno terminado','Shift ended'):['break','setup'].includes(s.status)?state(s.status):fault?stations()[fault.i]+' · '+state(fault.state==='waitTech'?'waitTech':'repair')+' · '+mins(fault.down):state(s.status)+' · '+s.good+' '+T('conformes','good')
 $('tiles').innerHTML=[s.total,s.good,s.bad,s.rework,num(3600*s.total/s.run),num((dur-c.breakMin*60)/c.target)+' s'].map((x,i)=>tile(words('Procesados|Processed;Buenos a la primera|First-pass good;No conformes|Nonconforming;Para retrabajo|For rework;Carretes/h de operación|Reels/run hour;Takt de demanda|Demand takt')[i],x,i===3?T('Incluidos en rechazos','Included in rejects'):'')).join('')
 $('progress').innerHTML=row(T('Cumplimiento de la meta','Target attainment'),s.good+' / '+c.target+' · '+pct(s.good/c.target))+bar(s.good/c.target,'#008d76')
 $('loss').innerHTML=m.loss.map((x,i)=>row(dot(colors[Math.floor(i/2)],losses()[i]),mins(x)+' · '+pct(x/m.plan))+bar(x/m.plan,colors[Math.floor(i/2)])).join('')
 const windowLabel=clock(s.t-m.elapsed)+' – '+clock(s.t)
 const carrySign=m.carry<0?' − ':' + '
 $('balance').innerHTML='<strong>'+windowLabel+' · '+T('Tiempo disponible','Planned time')+' '+mins(m.plan,2)+'</strong> = '+mins(sum(m.loss),2)+' '+T('de pérdidas + ','lost + ')+mins(m.net,2)+' '+T('de valor agregado','fully productive')+carrySign+mins(Math.abs(m.carry),2)+' '+T('de saldo en proceso','in process balance')+' · OEE <b>'+pct(m.O,2)+'</b><br><small>'+T('El saldo es el avance final menos el inicial de la pieza en inspección, en minutos estándar. El OEE cuenta solo carretes terminados.','The balance is the change in progress of the reel under inspection, in standard minutes. OEE only counts completions.')+'</small>'+((m.O>1||m.P>1)?'<p>'+T('La ventana incluye piezas iniciadas antes del corte. La producción terminada puede superar la capacidad de este intervalo.','Completions include work started before the window. Output can exceed capacity for this interval.')+'</p>':'')
 const advice=words('Revise el historial de paros y la espera de suministro. Compare más técnicos o entregas frecuentes.|Review downtime and stockouts. Try extra technicians or frequent deliveries.;Compare el tamaño del lote y los minutos de preparación.|Compare batch size and setup time.;Reduzca la frecuencia o duración de interrupciones breves.|Reduce the frequency or duration of minor stops.;Revise ciclos y esperas entre estaciones.|Check cycle times and flow delays.;Revise el Pareto de defectos y simule una menor tasa de rechazo.|Check the defect Pareto and test a lower reject rate.;Compare el rechazo de las primeras piezas y la frecuencia de cambios.|Compare initial rejects and change frequency.')
 const idx=largest(m.loss)
 $('summary').innerHTML='<b>'+T('Dónde intervenir','Where to intervene')+'</b><br>'+(m.loss[idx]>0?advice[idx]:T('Sin pérdidas registradas en este intervalo.','No losses recorded in this interval.'))
 let trend=s.trend.map((o,i)=>[i+1,o]);trend.push([s.t/60,r.O])
 const scale=Math.max(1,...trend.map(x=>Number.isFinite(x[1])?x[1]:0))
 let path='',gap=true
 for(const [i,o] of trend){if(!Number.isFinite(o)){gap=true;continue}path+=(gap?'M':'L')+(45+i*449/480)+' '+(190-o*170/scale);gap=false}

 $('plot').innerHTML='<svg viewBox="0 0 510 223" role=img aria-label="OEE">'+[0,25,50,75,100].map(x=>'<path d="M45 '+(190-1.7*x)+'h449" stroke="#dde6ee"/><text x="1" y="'+(195-1.7*x)+'" font-size="14" fill="#405571">'+num(x*scale,0)+'%</text>').join('')+'<path d="M45 '+(190-1.7*c.goal/scale)+'h449" stroke="#00876b" stroke-width="1.6" stroke-dasharray="6 4"/><path stroke="#1768b4" stroke-width="2.6" fill="none" d="'+path+'"/>'+list(5,i=>'<text x="'+(43+i*109)+'" y="216" font-size="13" fill="#405571">'+pad(6+i*2)+':00</text>').join('')+'</svg>'+dot('#1768b4','OEE · 60 min')+'　'+dot('#00876b',T('Meta ','Target ')+c.goal+'%')
 $('buffers').innerHTML='<div class=boxlist>'+s.buffers.map((q,i)=>'<button onclick="goToStation('+i+')">'+n[i]+' · '+q+'/'+c.capacity+bar(q/c.capacity,q===0?'#c34732':q>=c.capacity?'#df941f':'#2679bd')+'<small>'+words('Tableros|Blanks;Tapas|Flanges;Tapas barrenadas|Drilled flanges;Juegos|Kits;Armados|Assembled;Apretados|Tightened')[i]+'</small></button>').join('')+'</div>'+row(T('Madera disponible · unidades','Wood available · units'),s.stock)+row(T('Kits de herrajes','Hardware kits'),s.hardware)+row(T('Duelas por juego','Staves per kit'),c.slats)
 let parts=words('En trabajo|Working;Bloqueo|Blocked;Sin insumo|Starved;Avería|Failure;Microparo|Minor stop;Ajustes|Setup'),palette=['#02947d','#cf8b25','#94aabd','#c84534','#e8ad33','#8d73c3']
 $('util').innerHTML='<div class=row>'+parts.map((v,i)=>dot(palette[i],v)).join('')+'</div>'+s.machines.map((m,i)=>'<div class=between>'+button(n[i],'goToStation('+i+')','link')+'<div style="flex:1" class=bar>'+[m.work,m.blocked,m.idle,m.repairTime,m.minorTime,s.stops[1]].map((v,k)=>'<div style="width:'+(v/(s.planned||1)*100)+'%;background:'+palette[k]+'" title="'+parts[k]+' · '+mins(v)+'"></div>').join('')+'</div><b>'+pct(m.work/s.planned,0)+'</b></div>').join('')
 const j=largest(s.lossByStation),cycles=c.cycle.map((x,i)=>effectiveCycle(c,i)*(i<3?2:1))
 $('problem').innerHTML='<b>'+T('Mayor ciclo nominal por carrete','Longest nominal cycle per reel')+' · '+n[largest(cycles)]+'</b> · '+num(Math.max(...cycles))+' s<br>'+T('Mayor paro no programado transmitido a la salida','Largest unplanned stop passed to output')+' · '+(s.lossByStation[j]?n[j]+' · '+mins(s.lossByStation[j]):'—')
 $('quality').innerHTML=list(4,i=>i).sort((a,b)=>s.defects[b]-s.defects[a]).map(i=>row(defects()[i],s.defects[i]+' · '+pct(s.defects[i]/s.bad,0))+bar(s.defects[i]/s.bad,'#e28832')).join('')+'<h3 style="margin-top:12px">'+T('Trazabilidad · últimos carretes','Traceability · latest reels')+'</h3>'
 $('pieces').innerHTML='<div class=trace>'+table(words('Folio|ID;Hora|Time;Orden|Order;Resultado|Result'),s.recent.slice(0,20).map(o=>['CR-'+o.id,clock(o.t),pad(o.order),o.reason<0?'OK':defects()[o.reason]]) )+'</div>'
 let jobs=sum(s.machines.map(m=>m.repairs)),service=sum(s.machines.map(m=>m.service||0)),work=sum(s.machines.map(m=>m.work)),down=sum(s.machines.map(m=>m.repairTime))
 $('reliability').innerHTML='<div class=tiles>'+tile(T('Averías','Failures'),s.events)+tile('MTBF',mins(work/s.events))+tile('MTTR¹',mins(service/jobs))+'</div><small>'+T('MTBF = segundos de trabajo de los siete equipos / fallas, convertido a minutos. ¹ MTTR considera solo el servicio de reparaciones terminadas.','MTBF = total equipment working seconds divided by failures, converted to minutes. ¹ MTTR uses completed service time only.')+'</small>'+row(T('Espera de técnico','Waiting for technician'),mins(down-service-sum(s.machines.map(m=>m.currentService||0))))+row(T('Técnicos disponibles en plantilla','Technicians on staff'),c.tech)
 $('faults').innerHTML=table(words('Equipo|Machine;Fallas|Failures;Paro|Down;Impacto en línea|Line impact'),s.machines.map((m,i)=>[n[i],m.fault,mins(m.repairTime),mins(s.lossByStation[i])]))+'<small>'+T('El impacto también incluye faltantes de material. Los paros de máquinas pueden coincidir. La línea solo pierde ese tiempo una vez.','Impact includes material shortages. Overlapping equipment stops only count once against the line.')+'</small>'
 drawSheet()
}
function goToStation(i){machineSelect(i);$('view').scrollIntoView({behavior:'smooth'})}
function formulaRows(s){
 const m=metric(s),c=s.c
 return [
 ['A',T('Tiempo del periodo transcurrido','Elapsed shift time'),mins(m.elapsed,2)],
 ['B',T('Paro planeado transcurrido','Scheduled break elapsed'),mins(m.elapsed-m.plan,2)],
 ['C',T('Disponible para operación','Planned production time')+' · A − B',mins(m.plan,2)],
 ['D1',T('Fallas y esperas por avería','Failure-related downtime'),mins(m.stops[0]-m.stops[3],2)],
 ['D2',T('Cambios de lote y ajustes','Changeovers and setup'),mins(m.stops[1],2)],
 ['D3',T('Falta de material o herrajes','Wood or hardware shortage'),mins(m.stops[3],2)],
 ['D',T('Tiempo muerto','Downtime')+' · D1 + D2 + D3',mins(m.plan-m.run,2)],
 ['E',T('Tiempo de operación','Run time')+' · C − D',mins(m.run,2)],
 ['F',factors()[0]+' · E / C',pct(m.A,2)],
 ['G',T('Carretes procesados','Total reels'),m.total],
 ['H',T('Ciclo estándar por carrete','Ideal cycle per reel'),num(c.ideal/60,4)+' min'],
 ['I',factors()[1]+' · G × H / E',pct(m.P,2)],
 ['J1',T('Defectuosos sin retrabajo','Rejects without rework'),s.bad-s.rework],
 ['J2',T('Destinados a retrabajo','Sent for rework'),s.rework],
 ['J',T('No conformes únicos','Unique rejects')+' · J1 + J2',m.bad],
 ['K',factors()[2]+' · (G − J) / G',pct(m.Q,2)],
 ['OEE','F × I × K',pct(m.O,2)]]
}
function drawSheet(){
 let s=sim,m=metric(s),rows=formulaRows(s)
 $('sheet').innerHTML='<p>'+T('Línea de carretes de madera · Turno de 06:00 a 14:00 · Corte ','Wooden reel line · 06:00–14:00 shift · As of ')+clock(s.t)+' · '+scNames()[scenario]+' · '+T('Semilla ','Seed ')+s.seed+'</p><div class=half>'+[rows.slice(0,9),rows.slice(9)].map((x,i)=>'<div><h3>'+(i?T('2/2 · Desempeño y calidad','2/2 · Performance and quality'):T('1/2 · Disponibilidad','1/2 · Availability'))+'</h3>'+table(['ID',T('Concepto','Measure'),T('Valor','Value')],x)+'</div>').join('')+'</div><div class=soft>'+T('Comprobación directa','Direct check')+' · ('+s.good+' × '+s.c.ideal+' s) / '+m.plan+' s = <b>'+pct(m.O,2)+'</b><br>'+T('Velocidad real / estándar','Actual / standard speed')+' · '+num(s.total*3600/m.run,2)+' / '+num(3600/s.c.ideal,2)+' = '+pct(m.P,2)+'<br><small>'+T('Se calcula sin redondear factores. El guion indica un denominador cero. Si hay plan y ninguna pieza buena, el OEE directo es cero.','Unrounded factors are used. Dashes indicate zero denominators. With planned time and no good output, direct OEE is zero.')+'</small></div><p class=muted>'+T('Referencia didáctica ATE 2023 · Disponibilidad > 90 %, desempeño > 95 %, calidad > 99 %, OEE de referencia 85 %. No es un requisito universal.','ATE 2023 teaching reference · Availability > 90%, performance > 95%, quality > 99%, reference OEE 85%. Not a universal requirement.')+'</p><small>'+ $('creator').textContent+' · ATE 2023 Instructor, pp. 6–9, 12–15</small>'
}
function refresh(){dashboard();updatePanel()}
function saveFile(name,url){let a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove()}
function saveCSV(name,rows){let blob=new Blob(['\ufeff'+rows.map(r=>r.map(x=>'"'+String(typeof x==='number'&&!isFinite(x)?'':x).replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});let url=URL.createObjectURL(blob);saveFile(name,url);setTimeout(()=>URL.revokeObjectURL(url),4000)}
function exportLog(){saveCSV('MES.csv',[words('Hora|Time;Equipo|Machine;Evento|Event;Detalle|Details'),...selectedLogs().map(e=>[clock(e.t),e.i===-1?'MES':stations()[e.i],e.type,eventText(e)])])}
function exportShift(){let s=sim,v=metric(s);saveCSV('OEE_'+clock(s.t).replaceAll(':','')+'.csv',[[scNames()[scenario],clock(s.t)],...formulaRows(s),[],['seconds','planned_s','run_s','total','good','ideal_s','A','P','Q','OEE'],[s.t,v.plan,v.run,s.total,s.good,s.c.ideal,v.A,v.P,v.Q,v.O],[],...losses().map((l,i)=>[l,v.loss[i],'s']),[],['WIP_delta_seconds',v.carry],[],['parameter','value'],...Object.entries(s.c),[],['station','units','busy_s','starved_s','blocked_s','down_s','micro_s'],...s.machines.map((m,i)=>[stations()[i],m.done,m.work,m.idle,m.blocked,m.repairTime,m.minorTime]),[],['reel','time','order','result'],...s.recent.map(o=>[o.id,clock(o.t),o.order,o.reason<0?'OK':defects()[o.reason]])])}
function interval(values){
 let N=values.length,mean=sum(values)/N,margin=({5:2.776,10:2.262,20:2.093,30:2.045})[N]*Math.sqrt(sum(values.map(x=>(x-mean)**2))/(N*(N-1)))
 return {mean,margin}
}
function expHead(){return [T('Escenario','Scenario'),T('Conformes','Good reels'),T('Procesados','Total'),T('OEE','OEE'),...factors(),T('Tiempo muerto (min)','Downtime (min)'),T('No conformes','Rejects'),T('Δ OEE (pp)','Δ OEE (pp)')]}
function drawResults(){
 let groups=runResults
 if(!groups.length){$('results').innerHTML='';return}
 let rows=groups.map(({idx,data})=>[scNames()[idx],...list(9,j=>{
 let vals=data.map((r,k)=>j===8?(r[2]-groups[0].data[k][2])*100:r[j])
 if(!idx&&j===8||!vals.every(Number.isFinite))return '—'
 let percent=j>=2&&j<=5,{mean,margin}=interval(vals),diff=j<8?interval(vals.map((v,k)=>v-groups[0].data[k][j])):null
 return (percent?pct(mean):num(mean))+' ± '+num(margin*(percent?100:1))+(idx&&diff&&Number.isFinite(diff.mean)?(diff.mean>diff.margin?' ▲':diff.mean< -diff.margin?' ▼':' ≈'):'')
 })])
 $('results').innerHTML='<div class=scroll>'+table(expHead(),rows)+'</div><p class=muted>'+groups.length*groups[0].data.length+T(' turnos · Media ± margen del IC 95 % con t de Student. ▲ y ▼ indican diferencias pareadas frente a la base cuyo intervalo excluye cero. ≈ no concluyente. Sin ajuste por comparaciones múltiples.',' shifts · Mean ± 95% Student t margin. ▲ and ▼ mark paired differences from baseline whose interval excludes zero. ≈ inconclusive. No multiple testing correction.')+'</p>'
}
async function experiment(){
 if(experimentBusy)return
 let indices=list(9,i=>i).filter(i=>$('choice'+i).checked),N=+$('reps').value,own={...sim.c,cycle:[...sim.c.cycle]},seed=own.seed,done=0
 $('csv').disabled=true;experimentBusy=true;$('run').disabled=true;runResults=[]
 try{
 for(let i of indices){
 let data=[]
 for(let k=0;k<N;k++){
 if(k%2===0){$('results').innerHTML='<progress max="'+N*indices.length+'" value="'+done+'"></progress> '+done+' / '+N*indices.length;await new Promise(resolve=>setTimeout(resolve,1))}
 let s=factory(i===8?own:defaults(i),true,seed+k)
 while(s.t<dur)step(s)
 validate(s);let v=metric(s)
 data.push([v.good,v.total,v.O,v.A,v.P,v.Q,(v.plan-v.run)/60,v.bad]);done++
 }
 runResults.push({idx:i,data,seed,params:i===8?own:defaults(i)})
 }
 drawResults();$('csv').disabled=false
 }catch(e){runResults=[];$('results').textContent=T('No se pudo verificar el balance.','Balance validation failed.');console.error(e)}finally{experimentBusy=false;$('run').disabled=false}
}
function expCSV(){saveCSV('Experimento_OEE.csv',[['scenario','replication','seed','good','total','OEE','availability','performance','quality','downtime_min','rejects','delta_OEE_pp','settings'],...runResults.flatMap(g=>g.data.map((r,k)=>[scNames()[g.idx],k+1,g.seed+k,...r,(r[2]-runResults[0].data[k][2])*100,JSON.stringify({...g.params,seed:g.seed+k})]))])}
function tour(i){
 if(i<0||i>=guideSteps.length){stageIndex=-1;$('walk').hidden=true;filter=-2;projection(false);showTab(0);return}
 stageIndex=i;selected=guideSteps[i][0];viewAt(selected);filter=selected;logMode=0;showTab(3);walkText();$('view').scrollIntoView({block:'start'})
}
function walkText(){
 let [i,t,b]=guideSteps[stageIndex]
 $('walk').hidden=false;$('walk').innerHTML='<b>'+(stageIndex+1)+'/14 · '+L(t)+'</b><p>'+L(b)+'</p><div class=row>'+button(T('Anterior','Previous'),'tour(stageIndex-1)')+button(T('Siguiente','Next'),'tour(stageIndex+1)','primary')+button(T('Salir','Exit'),'tour(-1)')+'</div>'
}
function setMethod(){
 $('method').innerHTML='<p>'+T('Este ejercicio simula una línea ficticia por pasos de un segundo. El turno va de 06:00 a 14:00 con un descanso previsto a las 10:00. El trabajo comienza con piezas en reserva y se interrumpe durante el descanso y los ajustes. Cada orden usa el mismo tipo de carrete. Los resultados incluyen piezas iniciadas antes del turno.','This teaching model advances in one-second steps. The 06:00–14:00 shift has a scheduled break at 10:00. It starts with buffered parts and pauses work during breaks and setups. Each order uses the same reel type. Output includes parts started before this shift.')+'</p><p>'+T('La inspección final marca el conteo y el reloj de salida. Solo se carga tiempo muerto a la línea cuando una avería o falta de material alcanza la salida, o durante un ajuste. Un ciclo aguas arriba más lento se registra como pérdida de desempeño. Los microparos están definidos por tipo de evento. Los faltantes breves por flujo normal no se cuentan como averías. No se promedian porcentajes de máquinas.','Final inspection is the count point and output clock. Failures and supply shortages count as line downtime only when they reach the exit. Setups always count. Slower upstream cycles reduce performance. Minor stops are defined by event type. Normal flow waits are not failures. Station percentages are never averaged.')+'</p><p>'+T('La velocidad 1× representa un minuto por segundo de pantalla. Una falla de apriete se destina a retrabajo y los otros tres tipos se clasifican como defectuosos sin retrabajo. Los tiempos, probabilidades, capacidades y meta son supuestos sintéticos editables. Los tiempos entre averías se modelan con probabilidad por segundo de actividad. Una reparación dura entre 65 % y 135 % del MTTR. Un puesto sin operador dedicado tarda 42 % más. El ciclo de salida no puede ser menor al estándar. Los eventos se simulan sin conexión a equipos reales. La vista 3D es una proyección esquemática, sin escala dimensional.','At 1×, one screen second represents one simulated minute. Torque defects go to rework and other defects are classified as non-rework rejects. Times, probabilities, capacities and targets are editable synthetic assumptions. Failure draws occur per working second. Repairs take 65–135% of MTTR. A shared operator adds 42% to the station cycle. Output cycles cannot be shorter than the standard. There is no live machine connection. The 3D projection is schematic, not to scale.')+'</p>'+button(T('Ver cálculos','View calculations'),'help(2)')
 $('sources').innerHTML='<h3 style="margin-top:14px">'+T('Fuentes y alcance','References and scope')+'</h3><ol><li><b>ATE 2023 Instructor · Overall Equipment Efficiency (OEE)</b> · '+T('Monterrey, enero de 2023. Material docente proporcionado. Láminas 3, 6–9 y 12–15 para fórmulas, pérdidas, referencias y formato de registro.','Monterrey, January 2023. Provided course material. Slides 3, 6–9 and 12–15 for formulas, losses, benchmarks and records.')+'</li>'+references.map(([name,url,note])=>'<li><a href="'+url+'" target="_blank" rel="noopener">'+name+'</a> · '+L(note)+'</li>').join('')+'</ol>'
}
function help(i){
 helpIndex=i;const headings=words('Guía de uso|User guide;Términos|Terms;Fórmulas|Formulas;Eventos MES|MES events;Derechos y uso académico|Rights and academic use;Materiales|Materials')
 $('helpTitle').textContent=headings[i];$('helpTabs').innerHTML=headings.map((t,j)=>button(t,'help('+j+')',i===j?'on':'')).join('')
 const body=$('helpBody'),c=sim.c,v=metric(sim)
 if(i===0)body.innerHTML='<h3>'+T('Primeros cinco minutos','First five minutes')+'</h3><ol>'+words('Inicie la base a 5× y pause al llegar a las 07:00.|Run at 5× and pause at 07:00.;Seleccione una estación. Compare su actividad con los inventarios entre equipos.|Select a station. Compare its activity to adjacent buffers.;En Parámetros elija CNC de tapas y pulse Averiar. Reanude el turno.|In Parameters select Flange CNC and trigger a failure. Resume the shift.;Revise el registro de eventos y los tiempos de falta de piezas. Cambie de turno completo a 60 minutos en el análisis de pérdidas.|Check events and material waiting times. Switch from shift to rolling losses.;Ejecute el experimento y exporte las réplicas en CSV.|Run the experiment and export a CSV.').map(t=>'<li>'+t+'</li>').join('')+'</ol><h3>'+T('Cámara y colores','Camera and colors')+'</h3><p>'+T('Arrastre para girar. En 2D arrastre para desplazar la vista. Use Mayús al arrastrar en 3D para desplazarla. Verde indica trabajo, ámbar bloqueo, gris espera y rojo avería. En Detalle, Seguir centra la cámara en la posición del operador. Escape cierra la demostración.','Drag to orbit. Pan by dragging in 2D or Shift-dragging in 3D. Green indicates work, amber blocking, gray waiting and red failure. In Details, Follow centers the camera at the operator. Escape closes demo mode.')+'</p><h3>'+T('Cinco ejercicios','Five exercises')+'</h3><ol>'+words('¿Qué equipo limita el flujo por carrete y por qué?|Which station limits reel throughput and why?;¿Cuántas tapas amortiguan cinco minutos de paro?|How many flanges cover five minutes of downtime?;¿Qué se recupera al reducir ajustes a la mitad?|What is recovered by halving setup time?;¿Aumentar la velocidad compensa el retrabajo?|Can speed offset rework?;¿Cuál alternativa mejora el OEE con una diferencia estadísticamente clara?|Which scenario yields a clear OEE improvement?').map(x=>'<li>'+x+'</li>').join('')+'</ol><p>'+T('Si la vista se mueve lentamente, seleccione calidad baja o plano 2D. Al reiniciar se elimina el turno visible. Exporte los datos antes de salir.','If animation slows, use low quality or 2D. Restart clears the visible shift. Export records before leaving.')+'</p>'
 if(i===1){
 body.innerHTML='<input type=search id=search placeholder="'+T('Buscar un término','Search terms')+'"><div id=matches></div>'
 const norm=x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 function find(){let q=norm($('search').value);$('matches').innerHTML=definitions.filter(row=>norm(row.join(' ')).includes(q)).map(a=>'<p class=soft><b>'+a[+english]+'</b><br>'+a[2+Number(english)]+'</p>').join('')||T('Sin coincidencias','No matches')}
 $('search').oninput=find;find()
 }
 if(i===2)body.innerHTML='<p>'+T('Corte del turno','Shift snapshot')+' · '+clock(sim.t)+'</p>'+table(['ID',T('Cálculo','Calculation'),T('Valor','Result')],formulaRows(sim))+'<p>'+T('Ciclo estándar × buenos / tiempo disponible','Ideal cycle × first-pass good / planned time')+' = '+c.ideal+' × '+v.good+' / '+v.plan+' = <b>'+pct(v.O,2)+'</b></p><p>'+T('Desempeño equivalente por velocidad real sobre estándar','Equivalent performance by actual over ideal rate')+' · '+num(v.total*3600/v.run)+' / '+num(3600/c.ideal)+' = '+pct(v.P,2)+'</p><p>'+T('Ejemplo de control del curso, lámina 9. Con 460 min disponibles, 60 de paro, 400 piezas, 8 rechazos y ciclo de 0.5 min, el OEE es 392 × 0.5 / 460 = 42.61 %.','Course benchmark, slide 9. With 460 planned minutes, 60 minutes down, 400 pieces, 8 rejects and a 0.5 min cycle, OEE is 392 × 0.5 / 460 = 42.61%.')+'</p>'
 if(i===3)body.innerHTML=Object.entries(eventDict).map(([k,x])=>'<p class=soft><b>'+k+'</b> · '+L(x)+'</p>').join('')
 if(i===4)body.innerHTML='<h3>'+$('creator').textContent+'</h3><p>'+$('rights').textContent+'</p><p>'+T('El aviso corresponde a esta versión del simulador. Los materiales de referencia pertenecen a sus respectivos titulares. Los supuestos requieren validación en planta.','This notice applies to this simulator version. Referenced works belong to their respective owners. Plant validation is required for model assumptions.')+'</p>'
 if(i===5)body.innerHTML='<h3>'+T('Un carrete terminado','One finished reel')+'</h3>'+row(T('Tapas barrenadas','Drilled flanges'),2)+row(T('Duelas de un juego','Staves in one kit'),c.slats)+row(T('Kit de herrajes','Hardware kit'),1)+row(T('Unidades de madera por carrete','Wood units per reel'),4)+'<p>'+T('La unidad de madera es una equivalencia de inventario. Cada tapa consume una unidad y cada juego de duelas consume dos. Los herrajes se descuentan al iniciar el ensamble. La distancia recorrida por el montacargas es ilustrativa.','A wood unit is an inventory equivalent. Each flange takes one unit and a stave kit takes two. Hardware is deducted at assembly start. Forklift travel is illustrative.')+'</p>'
 if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0
}
function frame(ms){
 let dt=Math.min(1,(ms-clockLast)/1000);clockLast=ms
 if(running&&!$('welcome').open&&!readingIntroGuide){
 carry+=dt*speed*60
 while(carry>=1&&sim.t<dur){step(sim);carry--}
 if(sim.t>=dur){running=false;validate(sim);refresh()}
 }
 if(ms-stamp>450){if(running)refresh();stamp=ms}
 if(ms-lastDraw>40)render(ms)
 requestAnimationFrame(frame)
}
$('play').onclick=$('demoplay').onclick=toggle
$('preset').onchange=e=>{scenario=e.target.selectedIndex;restart(defaults(scenario))}
$('restart').onclick=()=>restart()
$('demo').onclick=()=>demo(true);$('exit').onclick=()=>demo(false)
$('guide').onclick=()=>help(0);$('gloss').onclick=()=>help(1);$('route').onclick=()=>help(5);$('rightsBtn').onclick=()=>help(4);$('close').onclick=()=>$('modal').close()
$('es').onclick=()=>setLanguage(false);$('en').onclick=()=>setLanguage(true)
$('three').onclick=()=>projection(false);$('two').onclick=()=>projection(true);$('less').onclick=()=>magnify(.82);$('more').onclick=()=>magnify(1.22);$('home').onclick=()=>viewAt(-1)
$('photo').onclick=()=>saveFile('OEE.png',canvas.toDataURL());$('zones').onchange=e=>viewAt(e.target.selectedIndex-1)
$('res').onchange=resize;$('full').onclick=async()=>{try{await $('stage').requestFullscreen()}catch{demo(true)}}
$('period').onchange=refresh;$('run').onclick=experiment;$('csv').onclick=expCSV;$('download').onclick=exportShift
$('print').onclick=()=>{running=false;refresh();window.print()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('view').classList.contains('wide'))demo(false)})
let initial=false
try{initial=localStorage.getItem('oee-reels-locale')==='en'}catch{}
new ResizeObserver(resize).observe(canvas);setLanguage(initial);projection(false);requestAnimationFrame(frame)

let readingIntroGuide=false
function introLocale(){
 for(const id of ['welcomeEs','welcomeEn']){
 const active=(id==='welcomeEn')===english
 $(id).className=active?'on':''
 $(id).setAttribute('aria-pressed',active)
 }
 $('welcomeRights').textContent=$('rights').textContent
}
function welcomeOpen(){
 introLocale()
 $('welcome').showModal()
}
$('welcomeBtn').onclick=welcomeOpen
$('welcomeEs').onclick=()=>{setLanguage(false);introLocale()}
$('welcomeEn').onclick=()=>{setLanguage(true);introLocale()}
$('explore').onclick=()=>$('welcome').close()
$('openGuide').onclick=()=>{readingIntroGuide=true;$('welcome').close();help(0)}
$('modal').addEventListener('close',()=>{readingIntroGuide=false})
try{if(!localStorage.getItem('reels-welcome-v1')){welcomeOpen();localStorage.setItem('reels-welcome-v1','1')}}catch{if(!$('welcome').open)welcomeOpen()}
