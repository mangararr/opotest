"use strict";

const IMPORT_HEADERS = ["Tema","Test","Pregunta","A","B","C","D","Correcta","Explicación"];
const EXAMPLE_ROWS = [
    ["Tema 1. Constitución Española","Test 1. Principios generales","¿En qué año se aprobó la Constitución Española?","1975","1978","1980","1982","B","Fue aprobada en 1978."],
    ["Tema 1. Constitución Española","Test 1. Principios generales","¿Dónde reside la soberanía nacional?","En el Rey","En el Gobierno","En el pueblo español","En el Senado","C","Artículo 1.2 de la Constitución."],
    ["Tema 1. Constitución Española","Test 1. Principios generales","¿Cuál es la forma política del Estado español?","República","Monarquía parlamentaria","Federación","Monarquía absoluta","B","Artículo 1.3 de la Constitución."],
    ["Tema 1. Constitución Española","Test 1. Principios generales","¿Cuál es la capital del Estado?","Madrid","Sevilla","Barcelona","Toledo","A","Artículo 5 de la Constitución."],
    ["Tema 1. Constitución Española","Test 1. Principios generales","¿Qué artículo regula la bandera española?","Artículo 1","Artículo 2","Artículo 3","Artículo 4","D","La bandera se regula en el artículo 4."],
    ["Tema 1. Constitución Española","Test 2. Derechos fundamentales","¿Qué artículo reconoce la igualdad ante la ley?","Artículo 10","Artículo 14","Artículo 20","Artículo 25","B","Artículo 14 de la Constitución."],
    ["Tema 1. Constitución Española","Test 2. Derechos fundamentales","¿Qué artículo reconoce el derecho a la vida?","Artículo 15","Artículo 17","Artículo 19","Artículo 21","A","Artículo 15 de la Constitución."],
    ["Tema 1. Constitución Española","Test 2. Derechos fundamentales","¿Qué artículo reconoce el derecho a la educación?","Artículo 21","Artículo 23","Artículo 27","Artículo 30","C","Artículo 27 de la Constitución."],
    ["Tema 1. Constitución Española","Test 2. Derechos fundamentales","¿Qué artículo reconoce el derecho de reunión?","Artículo 18","Artículo 19","Artículo 20","Artículo 21","D","Artículo 21 de la Constitución."],
    ["Tema 1. Constitución Española","Test 2. Derechos fundamentales","¿Qué artículo reconoce el derecho de petición?","Artículo 29","Artículo 30","Artículo 31","Artículo 32","A","Artículo 29 de la Constitución."],
    ["Tema 2. Informática","Test 1. Conceptos básicos","¿Qué memoria es volátil?","SSD","RAM","ROM","DVD","B","La RAM pierde su contenido al dejar de recibir alimentación."],
    ["Tema 2. Informática","Test 1. Conceptos básicos","¿Cuál es un sistema operativo?","Excel","Word","Linux","PowerPoint","C","Linux es un sistema operativo."],
    ["Tema 2. Informática","Test 1. Conceptos básicos","¿Cuántos bits tiene un byte?","8","16","32","64","A","Un byte contiene ocho bits."],
    ["Tema 2. Informática","Test 1. Conceptos básicos","¿Qué significa CPU?","Unidad de memoria","Unidad gráfica","Unidad de red","Unidad central de procesamiento","D","Central Processing Unit."],
    ["Tema 2. Informática","Test 1. Conceptos básicos","¿Cuál es un dispositivo de entrada?","Monitor","Teclado","Altavoz","Impresora","B","El teclado permite introducir datos."]
];

// Excel es una función opcional: CSV e interfaz principal funcionan sin la CDN.
// Solo se carga la biblioteca cuando el usuario elige un archivo Excel o la plantilla.
let xlsxLoading = null;
function loadXlsx() {
    if (globalThis.XLSX) return Promise.resolve(globalThis.XLSX);
    if (!xlsxLoading) {
        xlsxLoading = new Promise((resolve,reject) => {
            const script = document.createElement("script");
            script.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
            const fail = () => {
                clearTimeout(timer);
                script.remove();
                reject(Error("No se pudo cargar la biblioteca Excel. Comprueba tu conexión o guarda el archivo como CSV UTF-8."));
            };
            const timer = setTimeout(fail,15000);
            script.onload = () => {
                clearTimeout(timer);
                if (globalThis.XLSX) resolve(globalThis.XLSX);
                else fail();
            };
            script.onerror = fail;
            document.head.append(script);
        }).catch(e => { xlsxLoading = null; throw e; });
    }
    return xlsxLoading;
}

$("downloadTemplate").onclick = async () => {
    $("downloadTemplate").disabled = true;
    try {
        const XLSX = await loadXlsx();
        const sheet = XLSX.utils.aoa_to_sheet([IMPORT_HEADERS,...EXAMPLE_ROWS]);
        sheet["!cols"] = [30,30,65,28,28,28,28,12,60].map(wch => ({wch}));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb,sheet,"Preguntas");
        XLSX.writeFile(wb,"plantilla-preguntas.xlsx");
        message("importMessage","Plantilla Excel con 2 temas, 3 test y 15 preguntas de ejemplo.");
    } catch (e) { message("importMessage",e.message); }
    finally { $("downloadTemplate").disabled = false; }
};

$("downloadCSV").onclick = () => {
    const quote = value => '"' + String(value ?? "").replace(/"/g,'""') + '"';
    const csv = [IMPORT_HEADERS,...EXAMPLE_ROWS].map(r => r.map(quote).join(";")).join("\r\n");
    downloadFile("ejemplo.csv","\uFEFF"+csv,"text/csv;charset=utf-8");
    message("importMessage","Ejemplo descargado: 2 temas, 3 test y 15 preguntas. Puedes editarlo con Excel.");
};

// Analizador de CSV/TSV: admite separadores, comillas escapadas y saltos de línea en celdas.
function parseDelimited(text, delimiter) {
    const rows = [];
    let row = [], field = "", quoted = false;
    for (let i=0;i<text.length;i++) {
        const c = text[i];
        if (quoted) {
            if (c === '"') {
                if (text[i+1] === '"') {field += '"';i++;}
                else quoted = false;
            } else field += c;
        } else if (c === '"' && !field) quoted = true;
        else if (c === delimiter) {row.push(field);field="";}
        else if (c === "\r" || c === "\n") {
            if (c === "\r" && text[i+1] === "\n") i++;
            row.push(field); rows.push(row); row=[];field="";
        } else field += c;
    }
    if (quoted) throw Error("El archivo tiene una celda con comillas sin cerrar.");
    if (field || row.length) {row.push(field);rows.push(row);}
    return rows;
}

function readCsv(buffer) {
    let text;
    const bytes = new Uint8Array(buffer);
    if (bytes[0]===255 && bytes[1]===254) text = new TextDecoder("utf-16le").decode(buffer);
    else if (bytes[0]===254 && bytes[1]===255) text = new TextDecoder("utf-16be").decode(buffer);
    else {
        try {text = new TextDecoder("utf-8",{fatal:true}).decode(buffer);}
        catch {text = new TextDecoder("windows-1252").decode(buffer);}
    }
    text = text.replace(/^\uFEFF/,"");
    const sep = text.match(/^sep=([;,\t])\r?\n/i);
    if (sep) return parseDelimited(text.slice(sep[0].length),sep[1]);
    // La primera fila debe ser una cabecera; seleccionamos el separador que produce más columnas.
    const header = text.split(/\r?\n/,1)[0];
    const delimiter = [";",",","\t"].sort((a,b) => header.split(b).length-header.split(a).length)[0];
    return parseDelimited(text,delimiter);
}

function headerKey(value) {
    return normalizeText(value).replace(/[^a-z0-9]/g,"");
}

function rowsToQuestions(matrix) {
    const headers = matrix[0]?.map(headerKey) || [];
    const aliases = {
        tema:["tema","grupo"], test:["test","titulo","nombretest"], pregunta:["pregunta","enunciado"],
        a:["a","opciona","opcion1","respuesta1"], b:["b","opcionb","opcion2","respuesta2"],
        c:["c","opcionc","opcion3","respuesta3"], d:["d","opciond","opcion4","respuesta4"],
        correcta:["correcta","respuestacorrecta"], explicacion:["explicacion","justificacion"]
    };
    const indexes = Object.fromEntries(Object.entries(aliases).map(([k,arr]) => [k,headers.findIndex(h => arr.includes(h))]));
    const missing = Object.keys(indexes).filter(k => k !== "explicacion" && indexes[k] < 0);
    if (missing.length) throw Error("Faltan columnas: " + missing.join(", ") + ". Descarga la plantilla para ver el formato.");
    const entries = [];
    for (let i=1;i<matrix.length;i++) {
        const r = matrix[i];
        if (!r.some(v => clean(v))) continue;
        const row = Object.fromEntries(Object.keys(indexes).map(k => [k,clean(r[indexes[k]])]));
        const q = {id:uid(),pregunta:row.pregunta,opciones:[row.a,row.b,row.c,row.d],correcta:correctIndex(row.correcta),explicacion:row.explicacion};
        entries.push({line:i+1,topic:row.tema,testName:row.test,question:q,
            valid:!!row.tema && !!row.test && validateQuestion(q)});
    }
    return entries;
}

function correctIndex(value) {
    const v = clean(value).toUpperCase();
    return /^[1-4]$/.test(v) ? Number(v)-1 : ["A","B","C","D"].indexOf(v);
}

function importQuestionRows(entries, replace) {
    const next = replace ? {grupos:[]} : clone(bank);
    const errors = entries.filter(r => !r.valid).map(r => r.line);
    if (replace && errors.length) {
        throw Error("No se ha sustituido el banco porque hay filas incorrectas: " + errors.join(", ") + ". Corrígelas primero.");
    }
    let added=0, duplicates=0;
    const groupMap = new Map(), testMap = new Map(), questionSets = new Map();
    function indexGroup(g) {
        groupMap.set(normalizeText(g.nombre),g);
        const tests = new Map();
        testMap.set(g.id,tests);
        for (const t of g.tests) {
            tests.set(normalizeText(t.titulo),t);
            questionSets.set(t.id,new Set(t.preguntas.map(q => normalizeText(q.pregunta))));
        }
    }
    next.grupos.forEach(indexGroup);
    for (const entry of entries) {
        if (!entry.valid) continue;
        const {topic,testName,question} = entry;
        let g = groupMap.get(normalizeText(topic));
        if (!g) {
            g = {id:uid(),nombre:topic,descripcion:"",tests:[]};
            next.grupos.push(g); indexGroup(g);
        }
        let t = testMap.get(g.id).get(normalizeText(testName));
        if (!t) {
            t = {id:uid(),titulo:testName,descripcion:"",penalizacion:{activa:false,valor:.25},notaAprobado:5,preguntas:[]};
            g.tests.push(t); testMap.get(g.id).set(normalizeText(testName),t); questionSets.set(t.id,new Set());
        }
        const keys = questionSets.get(t.id), key = normalizeText(question.pregunta);
        if (keys.has(key)) { duplicates++;continue; }
        keys.add(key); t.preguntas.push(question); added++;
    }
    const errorText = errors.length ? ` Filas no importadas: ${errors.join(", ")}.` : "";
    const summary = `${added} preguntas nuevas · ${duplicates} duplicadas · ${errors.length} incorrectas.${errorText}`;
    if (!added) {message("importMessage","No se añadieron preguntas. "+summary);return;}
    if (!confirm(summary+"\n\n"+(replace?"Se sustituirá todo el banco local.":"Se añadirán las preguntas al banco existente.")+" ¿Confirmar?")) {
        message("importMessage","Importación cancelada. No se ha modificado el banco."); return;
    }
    if (saveBank(next)) {
        clearTestForm(); renderAll(); message("importMessage","Importación completada: "+summary+" Exporta banco.json para publicar.");
    } else message("importMessage","No se guardó la importación. Conserva el archivo original.");
}

let importing = false;
$("importExcel").onchange = async event => {
    const file = event.target.files[0]; event.target.value="";
    if (!file || importing) return;
    importing = true; $("importExcel").disabled = true;
    const replace = $("importMode").value === "replace";
    message("importMessage","Leyendo archivo…");
    try {
        const ext = file.name.split(".").pop().toLowerCase();
        const buffer = await file.arrayBuffer();
        let matrix;
        if (ext === "csv" || ext === "tsv") matrix = readCsv(buffer);
        else if (ext === "xlsx" || ext === "xls") {
            const XLSX = await loadXlsx(), wb = XLSX.read(buffer,{type:"array"});
            matrix = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:"",raw:false,blankrows:true});
        } else throw Error("Selecciona un archivo CSV, XLSX o XLS.");
        if (!matrix.length) throw Error("El archivo está vacío.");
        importQuestionRows(rowsToQuestions(matrix),replace);
    } catch (e) { message("importMessage","Error: "+e.message); }
    finally { importing = false; $("importExcel").disabled = false; }
};

// Edición masiva: modifica el borrador del test, nunca el banco hasta pulsar Guardar.
function addBulkRow(data = [], id = uid()) {
    const tr = document.createElement("tr"); tr.dataset.qid = id;
    ["Pregunta","A","B","C","D","A–D","Explicación"].forEach((label,i) => {
        const td = document.createElement("td"), input = document.createElement("input");
        input.value = data[i] ?? ""; input.placeholder = label; input.setAttribute("aria-label",label);
        td.append(input); tr.append(td);
    });
    const td = document.createElement("td");
    const duplicate = document.createElement("button"), remove = document.createElement("button");
    duplicate.type = remove.type = "button";
    duplicate.className = "small-btn"; duplicate.textContent = "Duplicar";
    remove.className = "small-btn danger"; remove.textContent = "Eliminar";
    duplicate.onclick = () => {
        const copy = addBulkRow([...tr.querySelectorAll("input")].map(x => x.value));
        tr.after(copy); filterEditor();
    };
    remove.onclick = () => tr.remove();
    td.append(duplicate,remove); tr.append(td); $("bulkRows").append(tr);
    return tr;
}

$("bulkEdit").onclick = () => {
    const qs = editorQuestions();
    if (qs.some(q => q.opciones.length > 4)) return alert("Este test antiguo contiene preguntas con más de cuatro opciones. Ajusta esas preguntas en el editor individual primero.");
    $("bulkRows").replaceChildren();
    qs.forEach(q => addBulkRow([q.pregunta,...q.opciones,["A","B","C","D"][q.correcta] ?? "",q.explicacion],q.id));
    if (!qs.length) addBulkRow();
    $("searchQuestions").value="";
    $("bulkPanel").classList.remove("hidden"); $("questionEditor").classList.add("hidden");
    ["addQuestion","addTenQuestions","bulkEdit","saveTestButton"].forEach(id => $(id).disabled = true);
    filterEditor();
};

$("bulkAdd").onclick = () => {
    $("searchQuestions").value="";
    const row = addBulkRow(); filterEditor(); row.querySelector("input").focus();
};
$("bulkCancel").onclick = () => {
    if (!confirm("¿Descartar los cambios de la tabla?")) return;
    closeBulk(); filterEditor();
};
$("bulkApply").onclick = () => {
    const questions=[], errors=[];
    [...$("bulkRows").rows].forEach((row,i) => {
        const v = [...row.querySelectorAll("input")].map(x => clean(x.value));
        if (v.every(x => !x)) return;
        const q = {id:row.dataset.qid,pregunta:v[0],opciones:v.slice(1,5),correcta:correctIndex(v[5]),explicacion:v[6]};
        if (!validateQuestion(q)) errors.push(i+1); else questions.push(q);
    });
    if (errors.length || !questions.length) {
        alert(errors.length ? "Revisa las filas: "+errors.join(", ")+". Deben tener cuatro opciones distintas y una única correcta." : "Añade al menos una pregunta.");
        return;
    }
    $("questionEditor").replaceChildren();
    questions.forEach(q => addQuestion(q,false));
    closeBulk(); $("searchQuestions").value=""; renumberQuestions();
    alert("Cambios aplicados al editor. Pulsa Guardar test para conservarlos.");
};

$("bulkRows").addEventListener("paste",event => {
    const target = event.target.closest("input"), text = event.clipboardData?.getData("text") || "";
    if (!target || (!text.includes("\t") && !text.includes("\n"))) return;
    // Para una única celda normal dejamos que el navegador se encargue del pegado.
    if (!text.includes("\t")) return;
    event.preventDefault();
    let rows;
    try { rows = parseDelimited(text,"\t"); }
    catch (e) { alert(e.message); return; }
    const startRow = target.closest("tr").sectionRowIndex, startCol = target.closest("td").cellIndex;
    if (rows.some(row => row.length+startCol>7)) return alert("La tabla tiene siete columnas editables. Pega sin encabezados ni columnas de Tema y Test.");
    $("searchQuestions").value="";
    rows.forEach((values,i) => {
        const index=startRow+i;
        while ($("bulkRows").rows.length<=index) addBulkRow();
        const inputs=$("bulkRows").rows[index].querySelectorAll("input");
        values.forEach((value,j) => inputs[startCol+j].value=value);
    });
    filterEditor();
});
