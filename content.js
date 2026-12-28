const $=id=>document.getElementById(id)
let english=false
const T=(es,en)=>english?en:es,L=x=>x.split('|')[+english]||x.split('|')[0],words=str=>str.split(';').map(L)
const stations=()=>words('Corte|Cutting;CNC de tapas|Flange CNC;Barrenado|Drilling;Duelas|Staves;Ensamble|Assembly;Apriete|Tightening;Inspección|Inspection')
const scNames=()=>words('Operación base|Baseline;Averías frecuentes|Frequent failures;Lotes pequeños|Small batches;Velocidad reducida|Reduced speed;Defectos de calidad|Quality issues;Suministro limitado|Limited supply;Mejora combinada|Combined improvement;Restricción en CNC|CNC constraint;Mis parámetros|My settings')
const scDesc=()=>words('Dos flujos alimentan el ensamble. Observe los inventarios y el OEE a la salida.|Two streams feed assembly. Monitor buffers and line OEE at the exit.;Menor tiempo entre fallas y reparaciones más largas.|More frequent failures and longer repairs.;Más cambios de orden y ajustes más largos.|More changeovers with longer setup times.;Más microparos y ciclos lentos.|More minor stops and slower cycles.;Aumentan los rechazos en arranque y en régimen.|Higher startup and steady-state reject rates.;Entregas pequeñas y menos espacio intermedio.|Smaller deliveries and less buffer space.;Menos averías, cambios más rápidos y mejor calidad.|Fewer breakdowns, quicker setups and improved quality.;El perfilado de las tapas limita el ensamble.|Flange machining constrains assembly.;Configuración personalizada para este turno.|Custom settings for this shift.')
const losses=()=>words('Averías y paros no planificados|Breakdowns and unplanned stops;Preparación y ajustes|Setup and adjustments;Microparos|Minor stops;Velocidad reducida y esperas|Reduced speed and waits;Defectos en producción|Process defects;Rechazos de arranque|Startup rejects')
const defects=()=>words('Tapas fuera de medida|Flange dimensions;Desalineación de barrenos|Hole misalignment;Duelas con separación|Stave gaps;Apriete no conforme|Torque out of specification')
const stateDict={work:'En marcha|Running',blocked:'Bloqueada|Blocked',starved:'Espera de piezas|Awaiting parts',supply:'Sin suministro|Material shortage',waitTech:'Espera de técnico|Awaiting technician',repair:'Avería|Breakdown',micro:'Microparo|Minor stop',setup:'Cambio de lote|Changeover',break:'Descanso|Break',ready:'Lista|Ready',end:'Fin de turno|Shift ended'}
const state=k=>L(stateDict[k]||stateDict.ready)
const eventDict={
SHIFT_START:'Inicio del turno con inventario intermedio|Shift starts with initial work in process',
ORDER:'Apertura de orden|Order started',SETUP:'Cambio de lote, en min|Changeover, min',BREAK:'Descanso excluido del plan|Break outside planned production',RESUME:'Fin del descanso|Break ended',TRUCK:'Entrega de madera y herrajes|Wood and hardware received',
COMPLETE:'Operación terminada|Operation completed',PASS:'Carrete conforme|Good reel',REJECT:'Rechazo en inspección|Inspection reject',FAIL:'Avería, reparación prevista en s|Failure, expected repair in seconds',UP:'Equipo disponible|Equipment restored',MICRO:'Interrupción breve en s|Minor stop in seconds',STOCK_HOLD:'Suministro suspendido 15 min|Supply held for 15 minutes',QUALITY_ALERT:'Riesgo de defectos elevado 15 min|Increased defect risk for 15 minutes',SLOW:'Ritmo reducido 15 min|Slower line for 15 minutes',END:'Cierre de turno|Shift closed',BLOCK:'Salida bloqueada|Output blocked',EMPTY:'Insumo no disponible|Input unavailable',STARVE:'Espera de componentes|Waiting for components',RESTART:'Producción reanudada|Production resumed',CREW:'Asignación de técnico|Technician dispatched',CHANGE:'Parámetro actualizado|Parameter changed',QC_START:'Muestra de arranque|Startup sample',ASSEMBLE:'Consumo de dos tapas, duelas y herrajes|Two flanges, staves and hardware consumed'}
const guideSteps=[
[0,'Plan de producción|Production plan','El turno empieza a las 06:00 con inventario inicial. Compare la meta con los minutos disponibles después del descanso.|The shift starts at 06:00 with opening stock. Compare the target to available minutes after the break.'],
[0,'Recepción de madera|Wood receiving','El almacén entrega unidades de madera y kits de herrajes. Pruebe una interrupción de 15 minutos y observe la cobertura del inventario.|Stock includes wood units and hardware kits. Try a 15-minute delivery hold and observe buffer coverage.'],
[0,'Corte de tableros|Panel cutting','Cada tablero preparado consume una unidad de madera. La sierra espera si la mesa del CNC se llena.|Each blank uses one wood unit. The saw waits when CNC staging fills.'],
[1,'Perfilado CNC|CNC routing','El CNC convierte un tablero en una tapa circular. Elija el escenario de restricción para seguir el efecto hasta el ensamble.|The CNC turns a blank into a circular flange. Try the CNC constraint scenario to see its effect downstream.'],
[2,'Barrenado|Drilling','Cada tapa recibe las perforaciones para el eje y los tirantes. Se requieren dos tapas por carrete.|A flange needs an arbor hole and tie-rod holes. Each reel uses two flanges.'],
[3,'Preparación de duelas|Stave preparation','Esta rama usa dos unidades de madera por juego. Ajuste la cantidad de duelas y compare su ciclo con el de las tapas.|This branch uses two wood units per kit. Vary the stave count and compare its cycle to flange production.'],
[4,'Sincronización|Synchronization','Observe las dos entradas. El ensamble requiere dos tapas, un juego de duelas y un kit de herrajes disponibles al mismo tiempo.|Assembly waits for two flanges, a stave set and a hardware kit at the same time.'],
[4,'Ensamble del tambor|Drum assembly','Las duelas forman el tambor entre las tapas. Una pieza en proceso no suma producción hasta terminar la inspección.|Staves form the drum between flanges. Work in process only counts after inspection.'],
[5,'Apriete de tirantes|Tie-rod tightening','Los tirantes fijan el conjunto. Provoque una avería aquí y mida cuánto tarda en agotarse la reserva de inspección.|Tie rods hold the reel together. Trigger a failure and check how long inspection can run on buffered stock.'],
[6,'Calidad de primera pasada|First-pass quality','Cada unidad inspeccionada recibe un folio. Una falla se contabiliza una vez como rechazo, aunque la pieza pudiera recuperarse después.|Each inspected unit receives an ID. Failed units remain rejects even if they could be repaired later.'],
[6,'Arranque y cambio|Startup and setup','Cambie de lote. La preparación reduce disponibilidad y los primeros carretes tienen su propia probabilidad de rechazo.|Change the batch. Setup reduces availability and early reels have a separate reject probability.'],
[6,'Microparos|Minor stops','Aplique un microparo en la salida. El tiempo de operación continúa y baja el rendimiento.|Apply a minor stop at the exit. Run time continues while performance falls.'],
[1,'Mantenimiento|Maintenance','Compare dos averías simultáneas con uno y dos técnicos. Las reparaciones se atienden desde la salida hacia el inicio.|Compare simultaneous failures with one and two technicians. Repairs prioritize downstream equipment.'],
[6,'Cierre y mejora|Review and improve','Revise las seis pérdidas en minutos y compare escenarios con las mismas semillas. Use el intervalo de la diferencia para evaluar el beneficio.|Review six losses in minutes and compare scenarios with matched seeds. Check the difference interval to evaluate the gain.']]
const definitions=`OEE|OEE|Efectividad global del equipo. Fracción del tiempo planificado convertida en producción conforme al ciclo ideal.|Overall equipment effectiveness. Share of planned time converted to first-pass good output at ideal speed.
Disponibilidad|Availability|Tiempo de operación dividido entre tiempo planificado.|Run time divided by planned production time.
Rendimiento|Performance|Tiempo ideal de todas las piezas dividido entre tiempo de operación.|Ideal time for total output divided by run time.
Calidad|Quality|Carretes buenos a la primera entre todos los inspeccionados.|First-pass good reels divided by total inspected reels.
Ciclo ideal|Ideal cycle time|Mejor tiempo sostenible de diseño por carrete. Es fijo durante el turno.|Best sustainable design time per reel. Fixed for each shift.
Ciclo real|Actual cycle|Tiempo observado de operación por unidad producida.|Observed operating time per completed unit.
Turno|Shift|Ventana de ocho horas de 06:00 a 14:00.|Eight-hour window from 06:00 to 14:00.
Tiempo planificado|Planned production time|Duración del turno menos intervalos sin producción programada.|Shift duration excluding periods with no production scheduled.
Tiempo de operación|Run time|Tiempo planificado menos paros de disponibilidad.|Planned time minus availability stops.
Tiempo neto|Net run time|Ciclo ideal multiplicado por unidades totales.|Ideal cycle multiplied by total units.
Tiempo productivo|Fully productive time|Ciclo ideal multiplicado por unidades buenas.|Ideal cycle multiplied by good units.
Seis grandes pérdidas|Six big losses|Dos categorías de pérdida por cada factor del OEE.|Two loss categories per OEE factor.
Microparo|Minor stop|Interrupción breve que afecta el rendimiento.|Short interruption charged to performance.
Avería|Breakdown|Falla que requiere intervención de mantenimiento.|Failure requiring maintenance intervention.
Cambio de lote|Changeover|Preparación entre órdenes dentro del tiempo planificado.|Setup between orders inside planned time.
SMED|SMED|Método para reducir tiempos de cambio de producto.|Method to reduce changeover duration.
TPM|TPM|Mantenimiento productivo total. Integra operación y mantenimiento.|Total productive maintenance. Involves operators and maintenance staff.
MTBF|MTBF|Tiempo medio operativo entre fallas de un equipo.|Mean operating time between equipment failures.
MTTR|MTTR|Tiempo medio de reparación. El modelo separa espera y servicio.|Mean time to repair. This model separates waiting from service.
FPY|FPY|Proporción aceptada al primer paso sin retrabajo.|First-pass yield without rework.
Merma|Scrap|Material descartado. Aquí se informan rechazos, sin asumir que todo se desecha.|Discarded material. The model reports rejects without assuming disposal.
Retrabajo|Rework|Corrección posterior que no recupera el FPY original.|Correction that does not restore first-pass yield.
Arranque|Startup|Primeras unidades de un lote o de la reanudación de inspección tras avería.|Early units of a batch or after an inspection breakdown.
Restricción|Constraint|Recurso cuya capacidad limita el flujo sostenido.|Resource that limits sustained throughput.
Bloqueo|Blocking|La salida está llena y el equipo no inicia otra pieza.|Output buffer is full and a new cycle cannot start.
Falta de alimentación|Starvation|No hay piezas suficientes para iniciar el ciclo.|Insufficient inputs to start the next cycle.
Inventario intermedio|Buffer|Existencias disponibles entre dos operaciones.|Stock available between operations.
WIP|WIP|Trabajo en proceso. Incluye material entre estaciones y piezas en máquina.|Work in process, including staged and in-machine parts.
Takt time|Takt time|Tiempo planificado dividido por la demanda de piezas buenas.|Planned time divided by demand for good units.
Ritmo de salida|Throughput|Unidades terminadas por unidad de tiempo.|Completed units per unit of time.
Lista de materiales|Bill of materials|Componentes requeridos para formar una unidad.|Components required to make one unit.
CNC|CNC|Control numérico computarizado. Aquí perfila las tapas.|Computer numerical control. Used here to route flanges.
Tapa o brida|Flange|Disco lateral del carrete. Se requieren dos.|Side disc of a reel. Two are required.
Duela|Stave|Tabla que forma parte del tambor central.|Board forming part of the central drum.
Tambor|Drum|Superficie cilíndrica entre ambas tapas.|Cylindrical surface between flanges.
Tirante|Tie rod|Elemento roscado que une las dos tapas.|Threaded member connecting the flanges.
Barreno|Bore|Perforación para el eje o los tirantes.|Hole for the arbor or tie rods.
MES|MES|Sistema de ejecución de manufactura. La bitácora emula sus eventos.|Manufacturing execution system. The log simulates its events.
Orden de producción|Work order|Lote de unidades asignado a la línea.|Batch of units assigned to the line.
Semilla|Seed|Valor que permite reproducir una secuencia aleatoria.|Value used to replay random draws.
Réplica|Replication|Turno independiente con una semilla distinta.|Independent shift with a different seed.
Números aleatorios comunes|Common random numbers|Se emparejan semillas entre alternativas para reducir ruido.|Scenarios share matched seeds to reduce comparison noise.
Intervalo de confianza|Confidence interval|Rango de estimación de la media bajo muestreo repetido. No predice un turno individual.|Range estimating a mean under repeated sampling. It does not predict one shift.
Diferencias pareadas|Paired differences|Se resta el resultado base a la alternativa para cada semilla.|Subtract the baseline result for each matched seed.
Ventana móvil|Rolling window|Indicador recalculado con los minutos recientes.|Indicator recomputed over recent minutes.
TEEP|TEEP|Efectividad sobre tiempo calendario. Se distingue del OEE del turno.|Effectiveness over calendar time, distinct from shift OEE.`.split('\n').map(s=>s.split('|'))
const references=[
['ISO 22400-2:2014','https://www.iso.org/standard/54497.html','Marco de indicadores para la gestión de operaciones de manufactura.|Manufacturing operations KPI framework.'],
['Muchiri & Pintelon (2008) · International Journal of Production Research','https://doi.org/10.1080/00207540601142645','Revisión académica del OEE y sus usos prácticos.|Academic review of OEE and practical applications.'],
['Vorne · Calculating OEE','https://www.oee.com/calculating-oee/','Fórmulas y ejemplo numérico de control.|Formulas and numerical benchmark.'],
['Vorne · Six Big Losses','https://www.oee.com/oee-six-big-losses/','Clasificación de pérdidas de disponibilidad, rendimiento y calidad.|Classification of availability, performance and quality losses.'],
['Anderson Forest Products · Wooden and plywood reels','https://afp-usa.com/5-main-uses-of-wooden-and-plywood-reels/','Ejemplo industrial de mecanizado CNC de tapas y perforaciones.|Industrial example of CNC flange machining and holes.'],
['Wood Manufacturing Cluster of Ontario · Reel Assembly for Nexans Fergus Plant (2019)','https://www.wmco.ca/wp-content/uploads/2019/02/2019-01-28-Reel-Assembly-for-Nexans-Fergus-Plant.pdf','Componentes y secuencia de ensamble con tapas, duelas y tirantes.|Flanges, staves and tie rods in reel assembly.'],
['NIST/SEMATECH · Two-sample t-test','https://www.itl.nist.gov/div898/handbook/eda/section3/eda353.htm','Fundamento de las diferencias pareadas.|Statistical basis of paired differences.']]
