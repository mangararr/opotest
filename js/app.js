"use strict";

// Se mantienen las claves de la versión 2 para conservar los datos existentes.
const BANK_URL = "datos/banco.json";
const BANK_KEY = "mitest_banco_local_v2";
const HISTORY_KEY = "mitest_historial_v2";
const $ = id => document.getElementById(id);
const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const normalizeText = value => String(value ?? "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g," ");
const clone = value => JSON.parse(JSON.stringify(value));
const isNumber = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
const clean = v => String(v ?? "").trim();
const screens = ["testsScreen","setupScreen","adminScreen","quizScreen","resultScreen","statsScreen"];
let bank = {grupos: []}, publishedBank = null, activeQuiz = null, quizQuestions = [],
    answers = Object.create(null), questionIndex = 0, lastResult = null, selectedQuiz = null;
let quizRunning = false, bankReady = false;

function message(id, text) {
    $(id).textContent = text;
    $(id).classList.toggle("hidden", !text);
}

function show(id) {
    screens.forEach(x => $(x).classList.toggle("hidden", x !== id));
    ["navTests","navAdmin","navStats"].forEach(x => $(x).classList.toggle("active",
        x === (id === "adminScreen" ? "navAdmin" : id === "statsScreen" ? "navStats" : "navTests")));
    window.scrollTo(0,0);
}

function navigate(id) {
    if (quizRunning && !confirm("¿Salir del test? Se perderán las respuestas de este intento.")) return;
    quizRunning = false;
    if (id === "statsScreen") renderStats();
    if (id === "adminScreen") renderAll();
    show(id);
}

function validateQuestion(q, exactFour = true) {
    return q && typeof q.pregunta === "string" && !!q.pregunta.trim() &&
        Array.isArray(q.opciones) && (exactFour ? q.opciones.length === 4 : q.opciones.length >= 2) &&
        q.opciones.every(o => typeof o === "string" && !!o.trim()) &&
        (!exactFour || new Set(q.opciones.map(normalizeText)).size === 4) &&
        Number.isInteger(q.correcta) && q.correcta >= 0 && q.correcta < q.opciones.length;
}

// Admite bancos antiguos con 2 o más opciones; las nuevas preguntas tendrán cuatro.
function validateBank(value) {
    if (!value || !Array.isArray(value.grupos)) throw Error("Falta la lista de temas (grupos).");
    const result = clone(value);
    const groups = new Set(), tests = new Set();
    function uniqueId(obj, used) {
        let id = clean(obj.id);
        if (!id || used.has(id) || id.includes("|")) id = uid();
        obj.id = id;
        used.add(id);
    }
    for (const g of result.grupos) {
        if (!g || !clean(g.nombre) || !Array.isArray(g.tests)) throw Error("Hay un tema sin nombre o sin lista de test.");
        uniqueId(g, groups);
        for (const t of g.tests) {
            if (!t || !clean(t.titulo) || !Array.isArray(t.preguntas)) throw Error("Hay un test sin título o sin lista de preguntas.");
            uniqueId(t, tests);
            const questions = new Set();
            for (const q of t.preguntas) {
                if (!validateQuestion(q, false)) throw Error(`Pregunta no válida en «${t.titulo}».`);
                uniqueId(q, questions);
            }
            const rawPenalty = Number(t.penalizacion?.valor ?? 0.25);
            t.penalizacion = {activa: !!t.penalizacion?.activa, valor: isNumber(rawPenalty,0,1) ? rawPenalty : 0.25};
            const p = Number(t.notaAprobado ?? 5);
            t.notaAprobado = isNumber(p,0,10) ? p : 5;
        }
    }
    return result;
}

async function fetchPublishedBank() {
    const response = await fetch(BANK_URL, {cache:"no-cache"});
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    return validateBank(await response.json());
}

function saveBank(next = bank) {
    try {
        localStorage.setItem(BANK_KEY, JSON.stringify(next));
    } catch (e) {
        alert("No se pudo guardar el banco en el navegador (espacio insuficiente o almacenamiento bloqueado). Conserva una copia JSON antes de continuar.");
        return false;
    }
    bank = next;
    return true;
}

function allTests(source = bank) {
    return source.grupos.flatMap(g => g.tests.map(t => ({...t, groupId:g.id, groupName:g.nombre})));
}

function sameBank(a,b) { return JSON.stringify(a) === JSON.stringify(b); }

function bankStatus() {
    if (!publishedBank) return;
    if (!sameBank(bank,publishedBank)) {
        message("appMessage","Estás usando un banco local con cambios. Exporta el JSON para publicarlos o usa Administración → Importar / exportar → Cargar banco publicado.");
    } else {
        message("appMessage","");
    }
}

async function init() {
    ["navAdmin","navStats"].forEach(id => $(id).disabled = true);
    let loadError = "";
    try {
        publishedBank = await fetchPublishedBank();
        bank = publishedBank;
    } catch (e) {
        loadError = "No se pudo cargar datos/banco.json. Comprueba el archivo y abre la web mediante Live Server o GitHub Pages.";
        console.warn(e);
    }
    try {
        const saved = localStorage.getItem(BANK_KEY);
        if (saved) {
            const local = validateBank(JSON.parse(saved));
            if (publishedBank && sameBank(local,publishedBank)) {
                localStorage.removeItem(BANK_KEY);
            } else {
                bank = local;
            }
        }
    } catch (e) {
        loadError += " El banco local no se pudo leer; no se ha borrado.";
        console.warn(e);
    }
    bankReady = true;
    ["navAdmin","navStats"].forEach(id => $(id).disabled = false);
    renderAll();
    clearTestForm();
    show("testsScreen");
    if (loadError) message("appMessage",loadError.trim());
}

async function reloadPublished() {
    if (!confirm("Se descartarán los cambios locales del banco. Exporta una copia antes si quieres conservarlos. ¿Continuar?")) return;
    try {
        const fresh = await fetchPublishedBank();
        localStorage.removeItem(BANK_KEY);
        publishedBank = bank = fresh;
        clearTestForm();
        renderAll();
        message("dataMessage","Banco publicado cargado. El historial se ha conservado.");
    } catch (e) {
        message("dataMessage","No se pudo cargar el banco publicado: " + e.message);
    }
}

function updateTopicSelect(id, includeAll) {
    const select = $(id), previous = select.value;
    select.innerHTML = (includeAll ? '<option value="">Todos los temas</option>' : '<option value="">Selecciona un tema</option>') +
        bank.grupos.map(g => `<option value="${esc(g.id)}">${esc(g.nombre)}</option>`).join("");
    if ([...select.options].some(o => o.value === previous)) select.value = previous;
    else if (!includeAll && bank.grupos.length) select.value = bank.grupos[0].id;
}

function matchesTest(test, query) {
    if (!query) return true;
    return normalizeText([test.titulo,test.descripcion,test.groupName].join(" ")).includes(query) ||
        test.preguntas.some(q => normalizeText([q.pregunta,...q.opciones,q.explicacion].join(" ")).includes(query));
}

function renderAll() {
    updateTopicSelect("testGroup", false);
    updateTopicSelect("filterTopic", true);
    updateTopicSelect("filterLibrary", true);
    renderGroups();
    renderAdminGroups();
    renderAdminTests();
    renderStats();
    bankStatus();
}

function renderGroups() {
    const query = normalizeText($("searchLibrary").value), theme = $("filterLibrary").value;
    let count = 0;
    const visible = bank.grupos.filter(g => !theme || g.id === theme).map(g => {
        const tests = g.tests.filter(t => matchesTest({...t,groupName:g.nombre},query));
        if (query && !tests.length) return "";
        count += tests.length;
        return `<article class="group-card"><h3>${esc(g.nombre)}</h3><p>${esc(g.descripcion || "")} · ${tests.length} test</p>
        ${tests.map(t => `<div class="test-row"><div><strong>${esc(t.titulo)}</strong><small>${t.preguntas.length} preguntas</small></div>
        <button class="button primary" data-play="${esc(g.id)}|${esc(t.id)}" ${t.preguntas.length ? "" : "disabled"}>Realizar</button></div>`).join("") || '<p class="muted">Todavía no hay test en este tema.</p>'}
        </article>`;
    }).filter(Boolean);
    $("testCount").textContent = `${count} test · ${visible.length} temas`;
    $("groupsList").innerHTML = visible.join("") || '<div class="panel">No hay test disponibles que coincidan. Añade preguntas desde Administración.</div>';
    $("groupsList").querySelectorAll("[data-play]").forEach(b => b.onclick = () => startQuiz(...b.dataset.play.split("|")));
}

function renderAdminGroups() {
    $("adminGroups").innerHTML = bank.grupos.map(g => `<div class="admin-group-row"><div><strong>${esc(g.nombre)}</strong><div class="muted tiny">${esc(g.descripcion)} · ${g.tests.length} test</div></div>
    <div class="row-actions"><button class="small-btn" data-rename="${esc(g.id)}">Renombrar</button><button class="small-btn danger" data-delgroup="${esc(g.id)}">Eliminar</button></div></div>`).join("") || '<p class="muted">Todavía no hay temas.</p>';
    $("adminGroups").querySelectorAll("[data-rename]").forEach(b => b.onclick = () => {
        const next = clone(bank), g = next.grupos.find(x => x.id === b.dataset.rename);
        const name = clean(prompt("Nuevo nombre del tema",g.nombre));
        if (!name || name === g.nombre) return;
        if (next.grupos.some(x => x.id !== g.id && normalizeText(x.nombre) === normalizeText(name))) return alert("Ya existe un tema con ese nombre.");
        g.nombre = name;
        if (saveBank(next)) renderAll();
    });
    $("adminGroups").querySelectorAll("[data-delgroup]").forEach(b => b.onclick = () => {
        const g = bank.grupos.find(x => x.id === b.dataset.delgroup);
        if (!confirm(`¿Eliminar «${g.nombre}» y sus ${g.tests.length} test del banco local?`)) return;
        const next = clone(bank);
        next.grupos = next.grupos.filter(x => x.id !== g.id);
        if (saveBank(next)) { clearTestForm(); renderAll(); }
    });
}

function renderAdminTests() {
    const query = normalizeText($("searchTests").value), topic = $("filterTopic").value;
    const tests = allTests().filter(t => (!topic || t.groupId === topic) && matchesTest(t,query));
    $("adminTests").innerHTML = tests.map(t => `<div class="admin-test-row"><div><strong>${esc(t.titulo)}</strong><div class="muted tiny">${esc(t.groupName)} · ${t.preguntas.length} preguntas</div></div>
    <div class="row-actions"><button class="small-btn" data-edit="${esc(t.id)}">Editar</button><button class="small-btn" data-copy="${esc(t.id)}">Duplicar</button><button class="small-btn danger" data-delete="${esc(t.id)}">Eliminar</button></div></div>`).join("") || '<p class="muted">No hay test que coincidan.</p>';
    $("adminTests").querySelectorAll("[data-edit]").forEach(b => b.onclick = () => editTest(b.dataset.edit));
    $("adminTests").querySelectorAll("[data-copy]").forEach(b => b.onclick = () => copyTest(b.dataset.copy));
    $("adminTests").querySelectorAll("[data-delete]").forEach(b => b.onclick = () => deleteTest(b.dataset.delete));
}

function addQuestion(data = {}, refresh = true) {
    const wrap = document.createElement("div");
    wrap.className = "question-editor";
    wrap.dataset.qid = data.id || uid();
    // Las preguntas antiguas con más de cuatro opciones no se truncan silenciosamente.
    const options = Array.from({length: Math.max(4,data.opciones?.length || 0)}, (_,i) => data.opciones?.[i] ?? "");
    wrap.innerHTML = `<div class="question-editor-head"><strong class="q-label"></strong><div class="row-actions"><button type="button" class="small-btn copy-q">Duplicar</button><button type="button" class="small-btn danger remove-q">Eliminar</button></div></div>
    <label>Enunciado<textarea class="q-text" rows="2"></textarea></label><div class="q-options"></div>
    <label>Explicación (opcional)<textarea class="q-explain" rows="2"></textarea></label>`;
    wrap.querySelector(".q-text").value = data.pregunta ?? "";
    wrap.querySelector(".q-explain").value = data.explicacion ?? "";
    const list = wrap.querySelector(".q-options");
    options.forEach((op,i) => {
        const row = document.createElement("div");
        row.className = "option-edit";
        row.innerHTML = `<span>${String.fromCharCode(65+i)}.</span><input class="opt-text" aria-label="Opción ${String.fromCharCode(65+i)}"><label><input type="radio" name="correct-${esc(wrap.dataset.qid)}" ${data.correcta === i ? "checked" : ""}> Correcta</label>`;
        row.querySelector(".opt-text").value = op;
        // Solo las opciones adicionales de bancos antiguos se pueden eliminar.
        if (i >= 4) {
            const btn = document.createElement("button");
            btn.type = "button"; btn.className = "small-btn danger"; btn.textContent = "Quitar opción";
            btn.onclick = () => row.remove();
            row.querySelector("label").append(btn);
        }
        list.append(row);
    });
    wrap.querySelector(".remove-q").onclick = () => { wrap.remove(); renumberQuestions(); };
    wrap.querySelector(".copy-q").onclick = () => {
        const copy = readQuestion(wrap);
        copy.id = uid();
        addQuestion(copy);
    };
    $("questionEditor").append(wrap);
    if (refresh) renumberQuestions();
}

function readQuestion(wrap) {
    return {id:wrap.dataset.qid, pregunta:clean(wrap.querySelector(".q-text").value),
        opciones:[...wrap.querySelectorAll(".opt-text")].map(x => clean(x.value)),
        correcta:[...wrap.querySelectorAll('input[type="radio"]')].findIndex(x => x.checked),
        explicacion:clean(wrap.querySelector(".q-explain").value)};
}

function editorQuestions() {
    return [...$("questionEditor").querySelectorAll(".question-editor")].map(readQuestion);
}

function blankQuestion(q) { return !q.pregunta && !q.opciones.some(Boolean) && !q.explicacion && q.correcta < 0; }

function renumberQuestions() {
    const rows = [...$("questionEditor").querySelectorAll(".question-editor")];
    rows.forEach((r,i) => r.querySelector(".q-label").textContent = `Pregunta ${i+1}`);
    $("editorCount").textContent = `${rows.length} preguntas`;
    filterEditor();
}

function filterEditor() {
    const query = normalizeText($("searchQuestions").value);
    $("questionEditor").querySelectorAll(".question-editor").forEach(row => {
        const q = readQuestion(row);
        row.classList.toggle("hidden", !!query && !normalizeText([q.pregunta,...q.opciones,q.explicacion].join(" ")).includes(query));
    });
    $("bulkRows").querySelectorAll("tr").forEach(row => {
        row.classList.toggle("hidden",!!query && !normalizeText([...row.querySelectorAll("input")].map(x => x.value).join(" ")).includes(query));
    });
}

function closeBulk() {
    $("bulkPanel").classList.add("hidden");
    $("questionEditor").classList.remove("hidden");
    $("bulkRows").replaceChildren();
    ["addQuestion","addTenQuestions","bulkEdit","saveTestButton"].forEach(id => $(id).disabled = false);
}

function clearTestForm() {
    closeBulk();
    $("testForm").reset();
    $("editorTitle").textContent = "Crear test";
    $("editTestId").value = "";
    $("questionEditor").replaceChildren();
    $("searchQuestions").value = "";
    addQuestion();
}

function editTest(id) {
    const t = allTests().find(x => x.id === id);
    if (!t) return;
    if (!$("bulkPanel").classList.contains("hidden") && !confirm("¿Descartar la edición masiva pendiente?")) return;
    closeBulk();
    $("editorTitle").textContent = "Editar test";
    $("editTestId").value = id;
    $("testGroup").value = t.groupId;
    $("testTitle").value = t.titulo;
    $("testDesc").value = t.descripcion || "";
    $("penaltyActive").checked = !!t.penalizacion?.activa;
    $("penaltyValue").value = t.penalizacion?.valor ?? .25;
    $("passMark").value = t.notaAprobado ?? 5;
    $("searchQuestions").value = "";
    $("questionEditor").replaceChildren();
    t.preguntas.forEach(q => addQuestion(q,false));
    if (!t.preguntas.length) addQuestion({},false);
    renumberQuestions();
    switchTab("testsTab");
    window.scrollTo(0,0);
}

function copyTest(id) {
    const t = allTests().find(x => x.id === id);
    if (!t) return;
    const next = clone(bank), g = next.grupos.find(x => x.id === t.groupId);
    const copy = clone(g.tests.find(x => x.id === id));
    copy.id = uid(); copy.titulo += " (copia)";
    copy.preguntas.forEach(q => q.id = uid());
    g.tests.push(copy);
    if (saveBank(next)) renderAll();
}

function deleteTest(id) {
    if (!confirm("¿Eliminar este test del banco local?")) return;
    const next = clone(bank);
    next.grupos.forEach(g => g.tests = g.tests.filter(t => t.id !== id));
    if (saveBank(next)) {
        if ($("editTestId").value === id) clearTestForm();
        renderAll();
    }
}

function saveTest(event) {
    event.preventDefault();
    if (!$("bulkPanel").classList.contains("hidden")) return alert("Pulsa Aplicar cambios en la tabla antes de guardar.");
    const questions = editorQuestions().filter(q => !blankQuestion(q));
    const invalid = questions.findIndex(q => !validateQuestion(q));
    if (!questions.length || invalid >= 0) return alert(invalid >= 0 ? `Revisa la pregunta ${invalid+1}: necesita cuatro opciones distintas y una única correcta.` : "Añade al menos una pregunta válida.");
    const title = clean($("testTitle").value), groupId = $("testGroup").value;
    const pass = Number($("passMark").value), penalty = Number($("penaltyValue").value);
    if (!title || !groupId || !isNumber(pass,0,10) || !isNumber(penalty,0,1)) return alert("Revisa el tema, título, penalización y nota de aprobado.");
    const id = $("editTestId").value || uid(), next = clone(bank);
    const target = next.grupos.find(g => g.id === groupId);
    if (!target) return alert("Crea y selecciona primero un tema.");
    if (target.tests.some(t => t.id !== id && normalizeText(t.titulo) === normalizeText(title))) return alert("Ya existe un test con ese título en el tema.");
    next.grupos.forEach(g => g.tests = g.tests.filter(t => t.id !== id));
    target.tests.push({id,titulo:title,descripcion:clean($("testDesc").value),penalizacion:{activa:$("penaltyActive").checked,valor:penalty},notaAprobado:pass,preguntas:questions});
    if (saveBank(next)) {
        clearTestForm(); renderAll();
        alert("Test guardado en este navegador. Exporta banco.json para publicarlo.");
    }
}

function startQuiz(gid,tid) {
    const group = bank.grupos.find(g => g.id === gid), test = group?.tests.find(t => t.id === tid);
    if (!test?.preguntas.length) return alert("Este test no tiene preguntas.");
    selectedQuiz = {gid,tid};
    $("setupTitle").textContent = test.titulo;
    $("setupDetails").textContent = `${group.nombre} · ${test.preguntas.length} preguntas disponibles`;
    $("questionLimit").max = test.preguntas.length; $("questionLimit").value = test.preguntas.length;
    $("quizPenalty").value = test.penalizacion?.activa ? test.penalizacion.valor : 0;
    $("quizPass").value = test.notaAprobado ?? 5;
    $("randomQuestions").checked = true;
    show("setupScreen");
}

function beginQuiz(event) {
    event.preventDefault();
    const g = bank.grupos.find(g => g.id === selectedQuiz?.gid), t = g?.tests.find(t => t.id === selectedQuiz?.tid);
    if (!t?.preguntas.length) return navigate("testsScreen");
    const count = Number($("questionLimit").value), penalty = Number($("quizPenalty").value), pass = Number($("quizPass").value);
    if (!Number.isInteger(count) || count < 1 || count > t.preguntas.length || !isNumber(penalty,0,1) || !isNumber(pass,0,10)) return alert("Revisa la configuración.");
    activeQuiz = {...t, groupName:g.nombre, mode:$("quizMode").value, penalty, pass};
    quizQuestions = [...t.preguntas];
    if ($("randomQuestions").checked) {
        for (let i=quizQuestions.length-1;i>0;i--) {
            const j = Math.floor(Math.random()*(i+1));
            [quizQuestions[i],quizQuestions[j]] = [quizQuestions[j],quizQuestions[i]];
        }
    }
    quizQuestions = quizQuestions.slice(0,count);
    answers = Object.create(null); questionIndex = 0; quizRunning = true;
    $("quizName").textContent = t.titulo;
    $("quizGroup").textContent = `${g.nombre} · ${activeQuiz.mode === "examen" ? "Examen" : "Práctica"}`;
    renderQuestion(); show("quizScreen");
}

function renderQuestion() {
    const q = quizQuestions[questionIndex], answer = answers[q.id], answered = answer !== undefined;
    $("quizCounter").textContent = `Pregunta ${questionIndex+1} de ${quizQuestions.length}`;
    $("progressBar").style.width = `${Object.keys(answers).length/quizQuestions.length*100}%`;
    $("quizQuestion").textContent = q.pregunta;
    $("quizOptions").innerHTML = q.opciones.map((op,i) => {
        const css = answered && i === q.correcta ? " option-correct" : answered && i === answer ? " option-wrong" : "";
        return `<label class="option${css}"><input type="radio" name="answer" value="${i}" ${answer === i ? "checked" : ""} ${answered ? "disabled" : ""}><span>${String.fromCharCode(65+i)}. ${esc(op)}${answered && i === q.correcta ? " ✓" : answered && i === answer ? " ✗" : ""}</span></label>`;
    }).join("");
    $("quizOptions").querySelectorAll("input").forEach(input => input.onchange = () => {
        if (answers[q.id] !== undefined || !quizRunning) return;
        answers[q.id] = Number(input.value); renderQuestion();
    });
    const feedback = $("instantFeedback");
    if (answered) {
        const correct = answer === q.correcta;
        feedback.className = "feedback " + (correct ? "good" : "bad");
        feedback.innerHTML = `<strong>${correct ? "✓ Respuesta correcta" : "✗ Respuesta incorrecta"}</strong><p>Respuesta correcta: ${esc(q.opciones[q.correcta])}</p>${q.explicacion ? `<p>${esc(q.explicacion)}</p>` : ""}`;
    } else { feedback.className = "feedback hidden"; feedback.textContent = ""; }
    $("prevQuestion").disabled = questionIndex === 0;
    $("nextQuestion").textContent = questionIndex === quizQuestions.length-1 ? "Finalizar test" : "Siguiente →";
    $("answeredCount").textContent = `${Object.keys(answers).length}/${quizQuestions.length} respondidas`;
}

function finishQuiz() {
    if (!quizRunning || !quizQuestions.length) return;
    const total = quizQuestions.length, answered = Object.keys(answers).length;
    if (answered < total && !confirm(`Quedan ${total-answered} preguntas en blanco. ¿Finalizar igualmente?`)) return;
    quizRunning = false;
    const review = quizQuestions.map(q => ({
        pregunta:q.pregunta, seleccion:answers[q.id] === undefined ? null : q.opciones[answers[q.id]],
        correcta:q.opciones[q.correcta], explicacion:q.explicacion || "",
        status:answers[q.id] === undefined ? "blank" : answers[q.id] === q.correcta ? "correct" : "wrong"
    }));
    const correct = review.filter(r => r.status === "correct").length, wrong = review.filter(r => r.status === "wrong").length, blank = total-correct-wrong;
    const grade = Math.round(Math.max(0,correct-wrong*activeQuiz.penalty)/total*1000)/100;
    lastResult = {id:uid(),title:activeQuiz.titulo,group:activeQuiz.groupName,date:new Date().toISOString(),mode:activeQuiz.mode,total,correct,wrong,blank,grade,passed:grade>=activeQuiz.pass,pass:activeQuiz.pass,penalty:activeQuiz.penalty,review};
    let saved = true;
    try { localStorage.setItem(HISTORY_KEY,JSON.stringify([lastResult,...readHistory()].slice(0,300))); }
    catch (e) { saved = false; alert("El resultado está calculado, pero no se pudo guardar el historial por falta de espacio o permisos del navegador."); }
    $("reviewFilter").value = "all";
    renderResult(saved); show("resultScreen");
}

function reviewHTML(review, filter = "all") {
    const html = review.map((r,i) => {
        if (filter !== "all" && r.status !== filter) return "";
        return `<article class="review ${r.status === "correct" ? "good" : r.status === "wrong" ? "bad" : "blank"}"><strong>${i+1}. ${esc(r.pregunta)}</strong><p>${r.seleccion === null ? "Sin responder" : "Tu respuesta: "+esc(r.seleccion)}</p><p><strong>Correcta:</strong> ${esc(r.correcta)}</p>${r.explicacion ? `<p>${esc(r.explicacion)}</p>` : ""}</article>`;
    }).join("");
    return html || '<p class="muted">No hay preguntas de este tipo.</p>';
}

function renderResult(saved = true) {
    const r = lastResult;
    $("resultSummary").innerHTML = `<div class="score">${r.grade.toFixed(2)}<small>sobre 10</small></div><div><h2>${esc(r.title)}</h2>
    <div class="result-status ${r.passed ? "passed" : "failed"}">${r.passed ? "APROBADO" : "SUSPENSO"}</div><p>${esc(r.group)} · ${esc(r.mode)}</p><p>${r.correct} aciertos · ${r.wrong} fallos · ${r.blank} en blanco</p><p class="muted">Penalización: ${r.penalty} por error · Aprobado: ${r.pass}/10${saved ? "" : " · No se pudo guardar el historial"}</p></div>`;
    $("resultReview").innerHTML = reviewHTML(r.review,$("reviewFilter").value);
}

function readHistory() {
    try {
        const h = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
        return Array.isArray(h) ? h.filter(x => x && Number.isFinite(x.grade)) : [];
    } catch { return []; }
}

function renderStats() {
    const h = readHistory(), avg = h.length ? h.reduce((a,x) => a+x.grade,0)/h.length : 0;
    const best = h.length ? Math.max(...h.map(x => x.grade)) : 0;
    const isPassed = x => typeof x.passed === "boolean" ? x.passed : x.grade >= 5;
    $("statsCards").innerHTML = [["Tests realizados",h.length],["Nota media",avg.toFixed(2)],["Mejor nota",best.toFixed(2)],["Aprobados",h.filter(isPassed).length]].map(([label,value]) => `<div class="stat"><strong>${value}</strong><span>${label}</span></div>`).join("");
    $("historyList").innerHTML = h.map((x,i) => `<div class="history-row"><div><strong>${esc(x.title)}</strong><div class="muted tiny">${esc(x.group)} · ${esc(new Date(x.date).toLocaleString("es-ES"))} · ${esc(x.mode || "")}</div><p class="tiny">${esc(x.correct ?? 0)} aciertos · ${esc(x.wrong ?? 0)} fallos · ${esc(x.blank ?? 0)} en blanco</p>
    ${Array.isArray(x.review) ? `<details data-history="${i}"><summary>Ver revisión de respuestas</summary><div class="review-list"></div></details>` : ""}</div><div><strong>${x.grade.toFixed(2)}/10</strong><div class="result-status ${isPassed(x) ? "passed" : "failed"}">${isPassed(x) ? "Aprobado" : "Suspenso"}</div></div></div>`).join("") || "Aún no has realizado ningún test.";
    $("historyList").querySelectorAll("details").forEach(d => d.ontoggle = () => {
        if (d.open && !d.querySelector(".review-list").hasChildNodes()) d.querySelector(".review-list").innerHTML = reviewHTML(h[Number(d.dataset.history)].review);
    });
}

function downloadFile(filename, content, type) {
    const url = URL.createObjectURL(new Blob([content],{type})), a = document.createElement("a");
    a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url),1000);
}
function exportBank() {
    downloadFile("banco.json",JSON.stringify(bank,null,2),"application/json;charset=utf-8");
    message("dataMessage","Banco exportado. Copia el archivo a datos/banco.json y haz commit y push.");
}
async function importBank(file) {
    try {
        const next = validateBank(JSON.parse(await file.text()));
        if (!confirm("¿Sustituir el banco actual de este navegador? El historial no se borrará.")) return;
        if (saveBank(next)) { clearTestForm(); renderAll(); message("dataMessage","Banco JSON importado correctamente."); }
    } catch (e) { message("dataMessage","No se pudo importar: "+e.message); }
}

function switchTab(tab) {
    document.querySelectorAll(".admin-tab").forEach(b => b.classList.toggle("active",b.dataset.tab === tab));
    document.querySelectorAll(".tab-pane").forEach(p => p.classList.toggle("hidden",p.id !== tab));
}

$("navTests").onclick = () => navigate("testsScreen");
$("navAdmin").onclick = () => navigate("adminScreen");
$("navStats").onclick = () => navigate("statsScreen");
$("homeLink").onclick = e => { e.preventDefault(); navigate("testsScreen"); };
$("searchLibrary").oninput = renderGroups; $("filterLibrary").onchange = renderGroups;
$("searchTests").oninput = renderAdminTests; $("filterTopic").onchange = renderAdminTests;
$("searchQuestions").oninput = filterEditor;
$("groupForm").onsubmit = e => {
    e.preventDefault();
    const name = clean($("groupName").value);
    if (!name) return;
    if (bank.grupos.some(g => normalizeText(g.nombre) === normalizeText(name))) return alert("Ya existe un tema con ese nombre.");
    const next = clone(bank);
    next.grupos.push({id:uid(),nombre:name,descripcion:clean($("groupDesc").value),tests:[]});
    if (saveBank(next)) { $("groupForm").reset(); renderAll(); }
};
document.querySelectorAll(".admin-tab").forEach(b => b.onclick = () => switchTab(b.dataset.tab));
$("testForm").onsubmit = saveTest;
$("addQuestion").onclick = () => addQuestion();
$("addTenQuestions").onclick = () => { for (let i=0;i<10;i++) addQuestion({},false); renumberQuestions(); };
$("cancelEdit").onclick = () => { if (confirm("¿Limpiar el editor? Se perderán las modificaciones no guardadas.")) clearTestForm(); };
$("exportData").onclick = exportBank;
$("importData").onchange = async e => { const f=e.target.files[0]; e.target.value=""; if (f) await importBank(f); };
$("reloadPublished").onclick = reloadPublished;
$("setupForm").onsubmit = beginQuiz; $("cancelSetup").onclick = () => navigate("testsScreen");
$("prevQuestion").onclick = () => { if (questionIndex>0) {questionIndex--;renderQuestion();} };
$("nextQuestion").onclick = () => { if (questionIndex<quizQuestions.length-1) {questionIndex++;renderQuestion();} else finishQuiz(); };
$("finishQuiz").onclick = finishQuiz;
$("quitQuiz").onclick = () => navigate("testsScreen");
$("backTests").onclick = () => navigate("testsScreen");
$("retryQuiz").onclick = () => startQuiz(selectedQuiz.gid,selectedQuiz.tid);
$("reviewFilter").onchange = () => { if (lastResult) $("resultReview").innerHTML = reviewHTML(lastResult.review,$("reviewFilter").value); };
$("clearHistory").onclick = () => {
    if (confirm("¿Borrar todo el historial de este navegador?")) {
        try { localStorage.removeItem(HISTORY_KEY); renderStats(); }
        catch { alert("No se pudo borrar el historial."); }
    }
};
document.addEventListener("DOMContentLoaded",init);
