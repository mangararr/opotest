const DATA_INDEX = "datos/categorias.json";
const STORAGE_KEY = "mitest_historial_v1";
let tests = [];
let testActual = null;
let preguntasActuales = [];
let respuestas = {};
let indicePregunta = 0;
let ultimoResultado = null;

const $ = id => document.getElementById(id);
const pantallas = ["pantallaInicio","pantallaPreparacion","pantallaTest","pantallaResultado","pantallaHistorial"];
function mostrar(id){pantallas.forEach(p=>$(p).classList.toggle("hidden",p!==id));window.scrollTo({top:0,behavior:"smooth"});}
function escapar(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function cargarCatalogo(){
  try{
    const r=await fetch(DATA_INDEX); if(!r.ok) throw new Error("No se pudo leer datos/categorias.json");
    const catalogo=await r.json(); tests=[];
    for(const cat of catalogo.categorias||[]){
      for(const item of cat.tests||[]) tests.push({...item,categoria:cat.nombre,ruta:`datos/${item.archivo}`});
    }
    $("contadorTests").textContent=`${tests.length} tests`;
    renderCatalogo(catalogo.categorias||[]);
  }catch(e){$("listaCategorias").innerHTML=`<div class="panel">No se pudo cargar el catálogo. Comprueba que existe <code>${DATA_INDEX}</code> y que el JSON es válido.</div>`;console.error(e);}
  renderResumenInicio();
}
function renderCatalogo(categorias){
  $("listaCategorias").innerHTML=categorias.map(cat=>`<article class="category-card"><h3>${escapar(cat.nombre)}</h3>${(cat.tests||[]).map(t=>`<div class="test-card"><div><strong>${escapar(t.nombre)}</strong><small>${escapar(t.descripcion||"Test de práctica")}</small></div><button class="button button-primary" data-test="${escapar(t.id)}">Abrir</button></div>`).join("")}</article>`).join("");
  $("listaCategorias").querySelectorAll("[data-test]").forEach(b=>b.addEventListener("click",()=>prepararTest(b.dataset.test)));
}
async function prepararTest(id){
  const meta=tests.find(t=>t.id===id); if(!meta)return;
  try{
    const r=await fetch(meta.ruta);if(!r.ok)throw new Error("No se pudo cargar el archivo");
    const data=await r.json();
    if(!Array.isArray(data.preguntas)||!data.preguntas.length)throw new Error("El test no contiene preguntas.");
    testActual={...data,...meta};
    $("tituloPreparacion").textContent=data.titulo||meta.nombre;
    $("descripcionPreparacion").textContent=data.descripcion||meta.categoria;
    const p=data.penalizacion||{activa:false,valor:0};
    $("infoPenalizacion").textContent=p.activa?`Este test penaliza ${p.valor} punto(s) por cada respuesta incorrecta. La puntuación mínima será 0.`:"Este test no aplica penalización por respuestas incorrectas.";
    mostrar("pantallaPreparacion");
  }catch(e){alert(`No se pudo abrir el test: ${e.message}`);}
}
function iniciarTest(){
  let pool=[...testActual.preguntas];
  const cantidad=$("cantidadPreguntas").value;
  if(cantidad!=="todas")pool=pool.slice(0,Number(cantidad));
  preguntasActuales=pool;respuestas={};indicePregunta=0;
  $("etiquetaModo").textContent=$("modoTest").value==="examen"?"Modo examen":"Modo estudio";
  mostrar("pantallaTest");renderPregunta();
}
function renderPregunta(){
  const p=preguntasActuales[indicePregunta],total=preguntasActuales.length;
  $("progresoTexto").textContent=`Pregunta ${indicePregunta+1} de ${total}`;
  $("progresoPorcentaje").textContent=`${Math.round((indicePregunta)/total*100)}%`;
  $("barraProgreso").style.width=`${indicePregunta/total*100}%`;
  $("categoriaPregunta").textContent=testActual.categoria||"TEST";
  $("numeroPregunta").textContent=`${indicePregunta+1} / ${total}`;
  $("textoPregunta").textContent=p.pregunta;
  $("listaOpciones").innerHTML=(p.opciones||[]).map((op,i)=>`<label class="option ${respuestas[p.id]===i?"selected":""}"><input type="radio" name="respuesta" value="${i}" ${respuestas[p.id]===i?"checked":""}><span>${escapar(op)}</span></label>`).join("");
  $("listaOpciones").querySelectorAll("input").forEach(input=>input.addEventListener("change",()=>{respuestas[p.id]=Number(input.value);renderPregunta();}));
  $("anteriorPregunta").disabled=indicePregunta===0;
  $("siguientePregunta").textContent=indicePregunta===total-1?"Revisar respuestas →":"Siguiente →";
  $("respondidasTexto").textContent=`${Object.keys(respuestas).length} de ${total} respondidas`;
}
function finalizar(){
  const total=preguntasActuales.length,respondidas=Object.keys(respuestas).length;
  if(respondidas<total&&!confirm(`Has respondido ${respondidas} de ${total} preguntas. ¿Quieres finalizar igualmente?`))return;
  const penal=testActual.penalizacion||{activa:false,valor:0};
  let aciertos=0,errores=0,blancas=0;
  preguntasActuales.forEach(p=>{if(respuestas[p.id]===undefined)blancas++;else if(respuestas[p.id]===p.correcta)aciertos++;else errores++;});
  const puntos=Math.max(0,aciertos-(penal.activa?errores*Number(penal.valor||0):0));
  const nota=total?Math.round((puntos/total)*1000)/100:0;
  ultimoResultado={id:Date.now(),testId:testActual.id,titulo:testActual.titulo||testActual.nombre,categoria:testActual.categoria,fecha:new Date().toISOString(),modo:$("modoTest").value,total,aciertos,errores,blancas,puntos,nota,penalizacion:penal.activa?Number(penal.valor||0):0};
  guardarResultado(ultimoResultado);renderResultado();mostrar("pantallaResultado");
}
function guardarResultado(r){const h=leerHistorial();h.unshift(r);localStorage.setItem(STORAGE_KEY,JSON.stringify(h.slice(0,200)));}
function leerHistorial(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]");}catch{return [];}}
function renderResultado(){
  const r=ultimoResultado;
  $("resultadoPrincipal").innerHTML=`<div class="score-circle">${r.nota.toFixed(2)}<small>sobre 10</small></div><div class="result-summary"><h2>${escapar(r.titulo)}</h2><p class="muted">${r.nota>=5?"¡Buen trabajo! Sigue practicando.":"Sigue entrenando: la práctica te ayudará a mejorar."}</p><div class="stats-grid"><div class="stat"><strong>${r.aciertos}</strong><span>Aciertos</span></div><div class="stat"><strong>${r.errores}</strong><span>Errores</span></div><div class="stat"><strong>${r.blancas}</strong><span>Sin responder</span></div></div></div>`;
  const modoEstudio=r.modo==="estudio";
  $("detalleResultado").innerHTML=preguntasActuales.map((p,i)=>{
    const resp=respuestas[p.id],ok=resp===p.correcta,clase=resp===undefined?"":ok?"correct":"wrong";
    return `<article class="review-item ${clase}"><h3>${i+1}. ${escapar(p.pregunta)}</h3><p class="${ok?"good":resp===undefined?"":"bad"}">${resp===undefined?"Sin responder":ok?"Respuesta correcta":`Tu respuesta: ${escapar(p.opciones[resp])}`}</p><p><strong>Respuesta correcta:</strong> ${escapar(p.opciones[p.correcta])}</p>${p.explicacion?`<p><strong>Explicación:</strong> ${escapar(p.explicacion)}</p>`:""}</article>`;
  }).join("");
}
function resumenHTML(h){const n=h.length,media=n?h.reduce((a,x)=>a+x.nota,0)/n:0,mejor=n?Math.max(...h.map(x=>x.nota)):0;return `<div class="stat"><strong>${n}</strong><span>Tests realizados</span></div><div class="stat"><strong>${media.toFixed(2)}</strong><span>Nota media</span></div><div class="stat"><strong>${mejor.toFixed(2)}</strong><span>Mejor nota</span></div>`;}
function renderResumenInicio(){$("resumenInicio").innerHTML=resumenHTML(leerHistorial());}
function verHistorial(){
  const h=leerHistorial();$("estadisticas").innerHTML=resumenHTML(h);
  $("listaHistorial").innerHTML=h.length?h.map(r=>`<div class="history-row"><div><strong>${escapar(r.titulo)}</strong><small>${new Date(r.fecha).toLocaleString("es-ES")} · ${r.modo==="examen"?"Examen":"Estudio"} · ${r.aciertos}/${r.total} aciertos</small></div><strong>${Number(r.nota).toFixed(2)}/10</strong></div>`).join(""):"Todavía no hay resultados guardados en este navegador.";
  mostrar("pantallaHistorial");
}
$("comenzarTest").addEventListener("click",iniciarTest);
$("anteriorPregunta").addEventListener("click",()=>{if(indicePregunta>0){indicePregunta--;renderPregunta();}});
$("siguientePregunta").addEventListener("click",()=>{if(indicePregunta<preguntasActuales.length-1){indicePregunta++;renderPregunta();}else finalizar();});
$("finalizarTest").addEventListener("click",finalizar);
$("salirTest").addEventListener("click",()=>{if(confirm("¿Quieres salir? El progreso de este intento se perderá."))mostrar("pantallaInicio");});
$("volverInicio").addEventListener("click",()=>mostrar("pantallaInicio"));
$("resultadoInicio").addEventListener("click",()=>{mostrar("pantallaInicio");renderResumenInicio();});
$("repetirTest").addEventListener("click",()=>prepararTest(testActual.id));
$("verHistorial").addEventListener("click",verHistorial);
$("historialInicio").addEventListener("click",()=>{mostrar("pantallaInicio");renderResumenInicio();});
$("borrarHistorial").addEventListener("click",()=>{if(confirm("¿Borrar todos los resultados guardados en este navegador?")){localStorage.removeItem(STORAGE_KEY);verHistorial();renderResumenInicio();}});
$("inicioLink").addEventListener("click",e=>{e.preventDefault();mostrar("pantallaInicio");});
cargarCatalogo();