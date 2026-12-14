/**
 * Painel do avaliador (visita técnica) — ProdLab/UnB
 * Fluxo: Ficha → Coleta (24 práticas + evidências) → Resultados → Relatório (síntese + PDF)
 */
import CFG from '../config/mmiRestData.js';
import { avaliarRestaurante, normalizarNota } from '../services/roadRestEngine.js';
import * as S from '../services/storage.js';

// ---------------- Estado ----------------
let diag = null;
let resultado = null;
let radar = null;
let supa = null;
let sessao = null;
let abaAtual = 'ficha';
let timerSalvar = null;

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, casas = 2) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }));
const praticaPorId = Object.fromEntries(CFG.praticas.map((p) => [p.id, p]));
const dimPorId = Object.fromEntries(CFG.dimensoes.map((d) => [d.id, d]));

const TIPOS = ['Restaurante tradicional', 'À la carte', 'Buffet/self-service', 'Fast-food', 'Cafeteria', 'Bar/restaurante', 'Delivery predominante'];
const CANAIS = ['Presencial', 'Telefone/WhatsApp', 'Site próprio', 'Aplicativo próprio', 'Marketplace/delivery'];
const COR_CLASSE = { 'Muito alta': 'bg-rose-600 text-white', Alta: 'bg-rose-100 text-rose-700', 'Média': 'bg-amber-100 text-amber-800', Baixa: 'bg-gray-100 text-gray-600' };
const COR_SITUACAO = { 'Prioritário': 'bg-rose-100 text-rose-700', Relevante: 'bg-amber-100 text-amber-800', 'Aperfeiçoamento': 'bg-emerald-100 text-emerald-700', 'Não avaliado': 'bg-gray-100 text-gray-500' };

function toast(msg, ms = 2500) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.add('hidden'), ms);
}

function resp(id) {
  if (!diag.respostas[id]) diag.respostas[id] = { nota: null, evidencias: [], observacao: '', impacto: null, acao: '', horizonte: '', status: 'Não iniciada' };
  return diag.respostas[id];
}

function recalcular() { resultado = avaliarRestaurante(CFG, diag.respostas); }

function agendarSalvar() {
  clearTimeout(timerSalvar);
  timerSalvar = setTimeout(() => { S.salvarLocal(diag); atualizarSalvoEm(); atualizarSeletor(); }, 400);
}

function atualizarSalvoEm() {
  const d = new Date(diag.atualizadoEm);
  $('#salvoEm').textContent = `✓ Salvo automaticamente às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` + (diag.remoteId ? ' (e na nuvem)' : '');
}

// ---------------- Seletor de restaurantes ----------------
function atualizarSeletor() {
  $('#tituloRestaurante').textContent = diag.ficha.nome?.trim() || 'Novo restaurante (sem nome)';
  document.title = `${diag.ficha.nome?.trim() || 'Diagnóstico'} • ProdLab UnB`;
}

function abrir(d) {
  diag = d;
  S.salvarLocal(diag);
  recalcular();
  atualizarSeletor();
  atualizarSalvoEm();
  renderTudo();
}

// ---------------- Abas ----------------
function mostrarAba(nome) {
  abaAtual = nome;
  $$('.aba').forEach((b) => b.setAttribute('aria-selected', b.dataset.aba === nome ? 'true' : 'false'));
  $$('.painel-aba').forEach((s) => s.classList.toggle('hidden', s.id !== `aba-${nome}`));
  if (nome === 'resultados') renderResultados();
  if (nome === 'relatorio') renderRelatorio();
  if (nome === 'arquivo') renderArquivo();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderTudo() {
  renderFicha();
  renderColeta();
  atualizarProgresso();
  mostrarAba(abaAtual);
}

// ---------------- 1. Ficha ----------------
function campo(label, chave, tipo = 'text', extra = '') {
  return `<label class="block"><span class="text-xs font-semibold text-gray-500">${label}</span>
    <input data-ficha="${chave}" type="${tipo}" value="${esc(diag.ficha[chave])}" ${extra} class="mt-1 w-full px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"></label>`;
}
function checks(chave, opcoes) {
  const marcados = diag.ficha[chave] || [];
  return opcoes.map((o) => `<label class="chip"><input type="checkbox" class="sr-only" data-ficha-lista="${chave}" value="${esc(o)}" ${marcados.includes(o) ? 'checked' : ''}><span class="inline-block px-3 py-1.5 rounded-full border border-gray-300 text-xs font-semibold cursor-pointer select-none">${esc(o)}</span></label>`).join('');
}

function renderFicha() {
  const f = diag.ficha;
  $('#aba-ficha').innerHTML = `
  <div class="bg-white p-5 md:p-7 rounded-2xl shadow-sm border border-gray-100 space-y-6">
    <div>
      <h2 class="text-lg font-bold text-gray-900">Ficha de identificação do estabelecimento</h2>
      <p class="text-sm text-gray-500">Preencha antes ou no início da visita. Tudo é salvo automaticamente neste navegador.</p>
    </div>
    ${diag.autoavaliacao ? `<div class="p-3 rounded-xl bg-blue-50 border border-blue-100 text-sm text-blue-900">Este diagnóstico foi aberto a partir de uma <strong>autoavaliação</strong> enviada pelo restaurante. As respostas do dono aparecem como referência em cada prática, mas a nota é sua e deve ser sustentada por evidências.</div>` : ''}
    <div class="grid md:grid-cols-2 gap-4">
      ${campo('Nome do estabelecimento *', 'nome', 'text', 'placeholder="Ex.: Restaurante Sabor do Cerrado"')}
      ${campo('Região administrativa', 'regiao', 'text', 'placeholder="Ex.: Gama"')}
      ${campo('Endereço (opcional)', 'endereco')}
      ${campo('Data da visita', 'dataVisita', 'date')}
      ${campo('Equipe de estudantes', 'equipe', 'text', 'placeholder="Nomes separados por vírgula"')}
      ${campo('Nome de quem foi entrevistado', 'entrevistados', 'text', 'placeholder="Ex.: Ana, João"')}
      ${campo('Cargo de quem foi entrevistado', 'funcao', 'text', 'placeholder="Proprietário, gerente, cozinheiro..."')}
      <div class="grid grid-cols-2 gap-4">
        ${campo('Nº aprox. de funcionários', 'funcionarios', 'number', 'min="0"')}
        ${campo('Nº aprox. de lugares', 'lugares', 'number', 'min="0"')}
      </div>
    </div>
    <div class="space-y-2"><span class="text-xs font-semibold text-gray-500">Tipo de estabelecimento</span>
      <div class="flex flex-wrap gap-2">${checks('tipo', TIPOS)}</div>
      ${campo('Outro tipo', 'tipoOutro')}
    </div>
    <div class="space-y-2"><span class="text-xs font-semibold text-gray-500">Principais canais de venda</span>
      <div class="flex flex-wrap gap-2">${checks('canais', CANAIS)}</div>
      ${campo('Outro canal', 'canalOutro')}
    </div>
    <label class="block"><span class="text-xs font-semibold text-gray-500">Breve descrição do negócio</span>
      <textarea data-ficha="descricao" rows="3" class="mt-1 w-full px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none">${esc(f.descricao)}</textarea></label>
    <div class="space-y-2 p-4 rounded-xl bg-gray-50 border border-gray-100">
      <label class="flex items-start gap-2 text-sm"><input type="checkbox" data-ficha-bool="consentimento" ${f.consentimento ? 'checked' : ''} class="mt-1">
        <span>O responsável pelo estabelecimento <strong>autorizou</strong> a realização do diagnóstico e o uso dos dados para fins acadêmicos e de extensão.</span></label>
      <label class="flex items-start gap-2 text-sm"><input type="checkbox" data-ficha-bool="anonimizar" ${f.anonimizar ? 'checked' : ''} class="mt-1">
        <span>Em apresentações e relatórios agregados, <strong>não identificar</strong> o estabelecimento pelo nome.</span></label>
    </div>
    ${blocoLinkAutoavaliacao()}
    <div class="flex justify-end"><button data-ir="coleta" class="px-5 py-2.5 bg-blue-700 text-white font-semibold rounded-xl hover:bg-blue-800">Começar a coleta →</button></div>
  </div>`;
  desenharQR();
}

// ---------------- Link da autoavaliação (QR + WhatsApp) ----------------
function linkAutoavaliacao() {
  const u = new URL('../responder/', location.href);
  if (diag.ficha.nome) u.searchParams.set('r', diag.ficha.nome);
  if (diag.ficha.regiao) u.searchParams.set('regiao', diag.ficha.regiao);
  u.searchParams.set('ref', diag.id);
  return u.toString();
}
function blocoLinkAutoavaliacao() {
  const url = linkAutoavaliacao();
  const msg = `Olá! Aqui é a equipe do ProdLab/UnB. Obrigada pela visita! Este é o questionário de autoavaliação do ${diag.ficha.nome || 'restaurante'} (cerca de 15 minutos, pode parar e continuar depois): ${url}`;
  return `<div class="p-4 rounded-xl bg-blue-50 border border-blue-100 flex flex-col sm:flex-row gap-4 items-start">
      <div id="qrAuto" class="bg-white p-2 rounded-lg shrink-0" aria-label="QR code da autoavaliação" role="img"></div>
      <div class="space-y-2 min-w-0">
        <h3 class="font-bold text-blue-900">Autoavaliação para o dono preencher</h3>
        <p class="text-sm text-blue-900">Mostre o QR code ou mande o link no WhatsApp no fim da visita. A resposta chega já ligada a este restaurante.</p>
        <p class="text-xs text-gray-600 break-all" id="linkAutoTxt">${esc(url)}</p>
        <div class="flex flex-wrap gap-2">
          <button id="btnCopiarLink" class="px-3 py-2 text-sm font-semibold rounded-xl bg-white border border-blue-200 hover:bg-blue-100">Copiar link</button>
          <a class="px-3 py-2 text-sm font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">Enviar no WhatsApp</a>
        </div>
      </div>
    </div>`;
}
function desenharQR() {
  const el = $('#qrAuto'); if (!el) return;
  if (!window.qrcode) { el.innerHTML = '<span class="text-xs text-gray-500 p-2 block w-32">QR indisponível sem internet. Use o link.</span>'; return; }
  const qr = window.qrcode(0, 'M'); qr.addData(linkAutoavaliacao()); qr.make();
  el.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  const svg = el.querySelector('svg'); if (svg) { svg.setAttribute('width', '140'); svg.setAttribute('height', '140'); }
}
let _tQR; function atualizarQRDebounce() { clearTimeout(_tQR); _tQR = setTimeout(() => { const t = $('#linkAutoTxt'); if (t) t.textContent = linkAutoavaliacao(); desenharQR(); }, 500); }

// ---------------- 2. Coleta ----------------
function cartaoPratica(p) {
  const r = resp(p.id);
  const notaAtual = r.nota === null || r.nota === undefined ? '' : String(r.nota);
  const auto = diag.autoavaliacao?.notas?.[p.id];
  const opcoes = ['0', '1', '2', '3', 'N/A'].map((n) => `
    <label class="opcao-nota block cursor-pointer">
      <input type="radio" class="sr-only" name="nota-${p.id}" data-id="${p.id}" data-campo="nota" value="${n}" ${notaAtual === n ? 'checked' : ''}>
      <div class="flex gap-3 items-start p-2.5 rounded-xl border border-gray-200 hover:border-blue-300">
        <span class="shrink-0 w-9 h-7 rounded-lg ${n === 'N/A' ? 'bg-gray-200 text-gray-700' : 'bg-blue-100 text-blue-800'} font-black text-sm flex items-center justify-center">${n}</span>
        <span class="text-sm text-gray-700 leading-snug">${esc(p.rubricas[n] || CFG.escala[n])}</span>
      </div>
    </label>`).join('');
  const evid = CFG.tiposEvidencia.map((e) => `<label class="chip"><input type="checkbox" class="sr-only" data-id="${p.id}" data-campo="evidencias" value="${e}" ${(r.evidencias || []).includes(e) ? 'checked' : ''}><span class="inline-block px-3 py-1.5 rounded-full border border-gray-300 text-xs font-bold cursor-pointer select-none">${e}</span></label>`).join('');
  const preenchida = notaAtual !== '';
  return `
  <details class="bg-white rounded-2xl border ${preenchida ? 'border-emerald-200' : 'border-gray-200'} shadow-sm" id="card-${p.id}" data-card="${p.id}">
    <summary class="p-4 flex items-center gap-3">
      <span class="seta text-gray-400 transition-transform">▶</span>
      <span class="font-mono text-xs font-bold text-blue-700">${p.id}</span>
      <span class="font-semibold text-gray-900 flex-1">${esc(p.nome)}</span>
      ${p.critica ? '<span class="text-[10px] uppercase font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded">Crítica</span>' : ''}
      <span data-resumo="${p.id}" class="text-xs font-bold px-2 py-0.5 rounded ${preenchida ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500'}">${preenchida ? 'Nota ' + esc(notaAtual) : 'pendente'}</span>
    </summary>
    <div class="px-4 pb-5 space-y-4 border-t border-gray-100 pt-4">
      <div>
        <p class="font-semibold text-gray-900">${esc(p.pergunta)}</p>
        <p class="text-xs text-gray-500 mt-1"><strong>O que procurar:</strong> ${esc(p.oQueProcurar)}</p>
        ${auto !== undefined ? `<p class="text-xs mt-2 inline-block px-2 py-1 rounded bg-blue-50 text-blue-800">Autoavaliação do restaurante: <strong>${esc(auto)}</strong> — confirme com evidências.</p>` : ''}
      </div>
      <div class="space-y-1.5">${opcoes}</div>
      <div class="space-y-1"><span class="text-xs font-semibold text-gray-500">Evidência(s) — duas fontes são melhores que uma</span>
        <div class="flex flex-wrap gap-2">${evid}</div>
        <p class="text-[11px] text-gray-400">OBS observação • ENT entrevista • DOC documento/registro • SIS sistema digital</p>
      </div>
      <label class="block"><span class="text-xs font-semibold text-gray-500">O que foi encontrado?</span>
        <textarea data-id="${p.id}" data-campo="observacao" rows="2" placeholder="Ex.: gerente afirma controlar validade; observamos etiquetas com datas na câmara fria." class="mt-1 w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none">${esc(r.observacao)}</textarea></label>
      <details class="rounded-xl bg-gray-50 border border-gray-100" ${r.impacto ? 'open' : ''}>
        <summary class="px-3 py-2 text-xs font-semibold text-gray-600">Depois da visita: impacto e ação ▾</summary>
        <div class="p-3 grid md:grid-cols-3 gap-3 text-sm">
          <label class="block"><span class="text-xs font-semibold text-gray-500">Impacto (1–3)</span>
            <select data-id="${p.id}" data-campo="impacto" class="mt-1 w-full px-2 py-2 border border-gray-200 rounded-lg bg-white">
              <option value="">—</option>${[1, 2, 3].map((i) => `<option value="${i}" ${Number(r.impacto) === i ? 'selected' : ''}>${i} — ${['Baixo', 'Médio', 'Alto'][i - 1]}</option>`).join('')}
            </select></label>
          <label class="block"><span class="text-xs font-semibold text-gray-500">Horizonte</span>
            <select data-id="${p.id}" data-campo="horizonte" class="mt-1 w-full px-2 py-2 border border-gray-200 rounded-lg bg-white">
              <option value="">—</option>${CFG.horizontes.map((h) => `<option ${r.horizonte === h.id ? 'selected' : ''}>${h.id}</option>`).join('')}
            </select></label>
          <div class="block"><span class="text-xs font-semibold text-gray-500">Prioridade calculada</span>
            <div data-prio="${p.id}" class="mt-1 px-2 py-2 rounded-lg bg-white border border-gray-200 font-bold"></div></div>
          <label class="block md:col-span-3"><span class="text-xs font-semibold text-gray-500">Ação sugerida (${p.projeto})</span>
            <input data-id="${p.id}" data-campo="acao" value="${esc(r.acao || p.acaoSugerida)}" class="mt-1 w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"></label>
        </div>
      </details>
    </div>
  </details>`;
}

function renderColeta() {
  const blocos = CFG.dimensoes.map((d) => `
    <div class="space-y-2" id="dim-${d.id}">
      <div class="flex items-baseline justify-between px-1 pt-3">
        <h3 class="font-black text-gray-900">${d.id} — ${esc(d.nome)}</h3>
        <span data-dimprog="${d.id}" class="text-xs font-semibold text-gray-500"></span>
      </div>
      ${CFG.praticas.filter((p) => p.dimensao === d.id).map(cartaoPratica).join('')}
    </div>`).join('');
  $('#aba-coleta').innerHTML = `
    <div class="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 md:sticky md:top-2 z-10 space-y-2">
      <div class="flex items-center justify-between text-sm"><span class="font-semibold">Progresso da coleta</span><span id="progressoTexto" class="font-bold text-blue-700"></span></div>
      <div class="h-2 bg-gray-100 rounded-full overflow-hidden"><div id="progressoBarra" class="h-full bg-blue-600 transition-all" style="width:0%"></div></div>
      <div class="flex flex-wrap gap-1.5 text-[11px]">${CFG.dimensoes.map((d) => `<a href="#dim-${d.id}" class="px-2 py-0.5 rounded bg-gray-100 hover:bg-blue-100 font-semibold">${d.id}</a>`).join('')}
        <button id="btnAbrirTodas" class="ml-auto px-2 py-0.5 rounded bg-gray-100 hover:bg-gray-200 font-semibold">abrir/fechar todas</button></div>
      <p class="text-[11px] text-gray-500">Regra: a nota é o <strong>maior nível sustentado pelas evidências</strong>, não pela afirmação do entrevistado.</p>
    </div>
    <div class="space-y-2 mt-3">${blocos}</div>
    <div class="flex justify-end mt-5"><button data-ir="resultados" class="px-5 py-2.5 bg-blue-700 text-white font-semibold rounded-xl hover:bg-blue-800">Ver resultados →</button></div>`;
  CFG.praticas.forEach((p) => atualizarPrioridadeCard(p.id));
}

function atualizarPrioridadeCard(id) {
  const el = document.querySelector(`[data-prio="${id}"]`);
  if (!el || !resultado) return;
  const p = resultado.praticas.find((x) => x.id === id);
  el.innerHTML = p.prioridade === null ? '<span class="text-gray-400 font-normal text-xs">preencha nota e impacto</span>'
    : `${fmt(p.prioridade)} <span class="text-[10px] px-1.5 py-0.5 rounded ${COR_CLASSE[p.classificacao]}">${p.classificacao}</span>`;
  const resumo = document.querySelector(`[data-resumo="${id}"]`);
  const card = document.querySelector(`[data-card="${id}"]`);
  const ok = p.nota !== null;
  if (resumo) {
    resumo.textContent = ok ? `Nota ${p.nota}` + (p.semEvidencia ? ' • sem evidência' : '') : 'pendente';
    resumo.className = `text-xs font-bold px-2 py-0.5 rounded ${!ok ? 'bg-gray-100 text-gray-500' : p.semEvidencia ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`;
  }
  if (card) card.classList.toggle('border-emerald-200', ok), card.classList.toggle('border-gray-200', !ok);
}

function atualizarProgresso() {
  const respondidas = CFG.praticas.filter((p) => { const n = normalizarNota(diag.respostas[p.id]?.nota); return n !== null; }).length;
  const pct = Math.round((respondidas / CFG.praticas.length) * 100);
  const t = $('#progressoTexto'); if (t) t.textContent = `${respondidas}/24 (${pct}%)`;
  const b = $('#progressoBarra'); if (b) b.style.width = pct + '%';
  $('#progressoAba').textContent = `${respondidas} de 24`;
  CFG.dimensoes.forEach((d) => {
    const el = document.querySelector(`[data-dimprog="${d.id}"]`);
    if (!el) return;
    const ps = CFG.praticas.filter((p) => p.dimensao === d.id);
    el.textContent = `${ps.filter((p) => normalizarNota(diag.respostas[p.id]?.nota) !== null).length}/${ps.length}`;
  });
}

// ---------------- 3. Resultados ----------------
function cartaoNumero(titulo, valor, sub, cor) {
  return `<div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 text-center">
    <span class="text-[11px] font-bold text-gray-400 uppercase tracking-wider">${titulo}</span>
    <div class="text-3xl font-extrabold ${cor} mt-1">${valor}</div><div class="text-xs font-medium text-gray-500 mt-1">${sub}</div></div>`;
}

function tabelaLacunas(lista, editavel = false) {
  if (!lista.length) return '<p class="text-sm text-gray-400">Nenhuma lacuna priorizada ainda. Atribua <strong>impacto</strong> às práticas com nota menor que 3 (na coleta, em "Depois da visita").</p>';
  return `<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-xs text-gray-500 border-b">
    <th class="py-2 pr-2">#</th><th class="pr-2">Prática</th><th class="pr-2">Nota</th><th class="pr-2">Impacto</th><th class="pr-2">Fator</th><th class="pr-2">Prioridade</th><th>Projeto</th></tr></thead><tbody>
    ${lista.map((l, i) => `<tr class="border-b border-gray-50"><td class="py-2 pr-2 font-bold text-gray-400">${i + 1}</td>
      <td class="pr-2"><span class="font-mono text-xs font-bold text-blue-700">${l.id}</span> ${esc(l.nome)} ${l.critica ? '<span class="text-[9px] font-bold text-rose-700">CRÍTICA</span>' : ''}</td>
      <td class="pr-2">${l.nota}</td><td class="pr-2">${l.impacto}</td><td class="pr-2">${fmt(l.fatorCritico)}</td>
      <td class="pr-2 whitespace-nowrap"><strong>${fmt(l.prioridade)}</strong> <span class="text-[10px] px-1.5 py-0.5 rounded ${COR_CLASSE[l.classificacao]}">${l.classificacao}</span></td><td>${l.projeto}</td></tr>`).join('')}
    </tbody></table></div>`;
}

function renderResultados() {
  recalcular();
  const r = resultado;
  const onda = r.ondaSugerida;
  $('#aba-resultados').innerHTML = `
  <div class="space-y-5">
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
      ${cartaoNumero('Maturidade global', fmt(r.maturidadeGlobal), esc(r.interpretacaoGlobal), 'text-blue-700')}
      ${cartaoNumero('Cobertura', r.cobertura + '%', `${r.praticasAvaliadas}/24 • ${r.statusCobertura}`, r.cobertura >= 80 ? 'text-emerald-600' : 'text-amber-600')}
      ${cartaoNumero('Críticas com nota 0–1', r.totalAlertasCriticos, r.alertasCriticos.map((a) => a.id).join(', ') || 'nenhuma', 'text-rose-600')}
      ${cartaoNumero('Lacunas alta/muito alta', r.lacunasAltaPrioridade, `${r.lacunas.length} lacunas priorizadas`, 'text-rose-600')}
    </div>
    ${r.avisos.length ? `<div class="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-900 space-y-1"><p class="font-bold">Antes de concluir, confira:</p><ul class="list-disc pl-5">${r.avisos.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
    <div class="grid lg:grid-cols-12 gap-5">
      <div class="lg:col-span-6 bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
        <h2 class="font-bold text-gray-900 mb-3">Perfil das 8 dimensões</h2>
        <div class="max-w-sm mx-auto"><canvas id="graficoRadar"></canvas></div>
      </div>
      <div class="lg:col-span-6 bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
        <h2 class="font-bold text-gray-900 mb-3">Maturidade por dimensão</h2>
        <table class="w-full text-sm"><tbody>
        ${r.dimensoes.map((d) => `<tr class="border-b border-gray-50"><td class="py-2 font-mono text-xs font-bold text-blue-700">${d.codigo}</td><td class="text-gray-700">${esc(d.nome)}</td>
          <td class="text-right font-bold">${fmt(d.media)}</td><td class="text-right text-xs text-gray-500 pl-2">${d.avaliadas}/${d.total}</td><td class="text-right text-xs pl-2">${esc(d.interpretacao)}</td></tr>`).join('')}
        </tbody></table>
      </div>
    </div>
    <div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
      <h2 class="font-bold text-gray-900">Cinco maiores prioridades</h2>
      <p class="text-xs text-gray-500 mb-3">Prioridade = (3 − Nota) × Impacto × Fator crítico (1,25 nas práticas críticas). ≤2,5 Baixa • ≤5 Média • ≤7,5 Alta • &gt;7,5 Muito alta.</p>
      ${tabelaLacunas(r.top5Lacunas)}
    </div>
    <div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
      <h2 class="font-bold text-gray-900">Portfólio de projetos PR01–PR08</h2>
      <p class="text-xs text-gray-500 mb-3">Prioritário: dimensão &lt;1,5 ou prática crítica com nota 0–1 • Relevante: 1,5–2,24 • Aperfeiçoamento: ≥2,25. Classificação orientativa.</p>
      <div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-xs text-gray-500 border-b"><th class="py-2">Projeto</th><th>Tema</th><th class="text-right">Maturidade</th><th class="text-right">Lacunas</th><th class="text-right">Prior. média</th><th class="text-right">Situação</th></tr></thead><tbody>
      ${r.portfolio.map((p) => `<tr class="border-b border-gray-50"><td class="py-2 font-bold">${p.projeto}</td><td>${esc(p.nome)}</td><td class="text-right">${fmt(p.maturidade)}</td><td class="text-right">${p.lacunas}</td><td class="text-right">${fmt(p.prioridadeMedia)}</td>
        <td class="text-right"><span class="text-[11px] font-bold px-2 py-0.5 rounded ${COR_SITUACAO[p.situacao]}">${p.situacao}</span></td></tr>`).join('')}
      </tbody></table></div>
    </div>
    <div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-3">
      <h2 class="font-bold text-gray-900">Roadmap (ROAD-Rest)</h2>
      ${onda ? `<div class="p-3 rounded-xl bg-blue-50 border border-blue-100 text-sm"><span class="font-bold text-blue-900">Onda sugerida: ${esc(onda.nome)}</span><br><span class="text-blue-900/80">${esc(onda.motivo)}</span></div>` : ''}
      <div class="grid md:grid-cols-4 gap-3">
        ${CFG.ondas.map((o) => `<div class="p-3 rounded-xl border ${onda && onda.id === o.id ? 'border-blue-500 bg-blue-50/50' : 'border-gray-200'} text-xs space-y-1">
          <p class="font-bold text-sm text-gray-900">${esc(o.nome)}</p><p class="text-gray-600">${esc(o.objetivo)}</p>
          <p><strong>Projetos:</strong> ${o.projetos.join(', ')}</p><p class="text-gray-500"><strong>Gate:</strong> ${esc(o.gate)}</p></div>`).join('')}
      </div>
      <details class="text-sm"><summary class="font-semibold text-gray-700">Dependências entre projetos ▾</summary>
        <ul class="mt-2 space-y-1 text-gray-600">${CFG.dependencias.map((d) => `<li><strong>${esc(d.nome)}</strong> (${d.origem} → ${d.destino}): ${esc(d.texto)}</li>`).join('')}</ul></details>
    </div>
    <div class="flex justify-end"><button data-ir="relatorio" class="px-5 py-2.5 bg-blue-700 text-white font-semibold rounded-xl hover:bg-blue-800">Montar relatório →</button></div>
  </div>`;
  desenharRadar($('#graficoRadar'));
}

function desenharRadar(canvas, animar = true) {
  if (!canvas || !window.Chart) return null;
  const ch = new Chart(canvas.getContext('2d'), {
    type: 'radar',
    data: {
      labels: resultado.dimensoes.map((d) => d.codigo),
      datasets: [{ label: 'Maturidade', data: resultado.dimensoes.map((d) => d.media ?? 0), fill: true, backgroundColor: 'rgba(0,102,51,0.18)', borderColor: '#006633', borderWidth: 2, pointBackgroundColor: '#003366', pointRadius: 4 }]
    },
    options: {
      animation: animar ? undefined : false, responsive: animar, devicePixelRatio: animar ? undefined : 2,
      scales: { r: { min: 0, max: 3, ticks: { stepSize: 1, color: '#94a3b8', backdropColor: 'transparent' }, grid: { color: '#e5e7eb' }, angleLines: { color: '#e5e7eb' }, pointLabels: { font: { size: 12, weight: 'bold' }, color: '#003366' } } },
      plugins: { legend: { display: false } }
    }
  });
  if (canvas.id === 'graficoRadar') { radar?.destroy(); radar = ch; }
  return ch;
}

// ---------------- 4. Relatório ----------------
function opcoesPraticas(selecionada, filtro) {
  const lista = resultado.praticas.filter(filtro);
  return `<option value="">— escolher —</option>` + lista.map((p) => `<option value="${p.id}" ${selecionada === p.id ? 'selected' : ''}>${p.id} ${esc(p.nome)} (nota ${p.nota})</option>`).join('');
}

function renderRelatorio() {
  recalcular();
  const s = diag.sintese;
  const fortes = s.pontosFortes.map((pf, i) => `
    <div class="grid md:grid-cols-3 gap-2 p-3 rounded-xl border border-gray-100">
      <select data-sint="pontosFortes" data-i="${i}" data-k="codigo" class="px-2 py-2 border border-gray-200 rounded-lg text-sm">${opcoesPraticas(pf.codigo, (p) => p.avaliada && p.nota >= 2)}</select>
      <input data-sint="pontosFortes" data-i="${i}" data-k="evidencia" value="${esc(pf.evidencia)}" placeholder="Evidência" class="px-3 py-2 border border-gray-200 rounded-lg text-sm">
      <input data-sint="pontosFortes" data-i="${i}" data-k="relevancia" value="${esc(pf.relevancia)}" placeholder="Por que é relevante?" class="px-3 py-2 border border-gray-200 rounded-lg text-sm">
    </div>`).join('');
  const lacunas = resultado.top5Lacunas.map((l) => `
    <div class="p-3 rounded-xl border border-gray-100 space-y-1">
      <p class="text-sm"><span class="font-mono text-xs font-bold text-blue-700">${l.id}</span> <strong>${esc(l.nome)}</strong> — prioridade ${fmt(l.prioridade)} (${l.classificacao}) • ${l.projeto} • evidência: ${l.evidencias.join(' + ') || '—'}</p>
      <input data-sint-problema="${l.id}" value="${esc(s.problemas[l.id] ?? l.observacao)}" placeholder="Problema observado" class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
    </div>`).join('') || '<p class="text-sm text-gray-400">Sem lacunas priorizadas. Atribua impacto na coleta.</p>';
  const melhorias = s.melhorias.map((m, i) => {
    const pr = m.codigo ? praticaPorId[m.codigo] : null;
    const sugest = pr ? (CFG.indicadoresSugeridos[pr.dimensao] || []).join(', ') : '';
    return `
    <div class="p-3 rounded-xl border border-gray-200 space-y-2">
      <p class="text-xs font-bold text-gray-500">Melhoria ${i + 1}</p>
      <div class="grid md:grid-cols-2 gap-2">
        <select data-sint="melhorias" data-i="${i}" data-k="codigo" class="px-2 py-2 border border-gray-200 rounded-lg text-sm">${opcoesPraticas(m.codigo, (p) => p.ehLacuna)}</select>
        <select data-sint="melhorias" data-i="${i}" data-k="horizonte" class="px-2 py-2 border border-gray-200 rounded-lg text-sm"><option value="">Horizonte</option>${CFG.horizontes.map((h) => `<option ${m.horizonte === h.id ? 'selected' : ''} title="${esc(h.descricao)}">${h.id}</option>`).join('')}</select>
        <input data-sint="melhorias" data-i="${i}" data-k="problema" value="${esc(m.problema)}" placeholder="Problema / causa" class="px-3 py-2 border border-gray-200 rounded-lg text-sm">
        <input data-sint="melhorias" data-i="${i}" data-k="acao" value="${esc(m.acao)}" placeholder="Ação proposta" class="px-3 py-2 border border-gray-200 rounded-lg text-sm">
        <input data-sint="melhorias" data-i="${i}" data-k="resultado" value="${esc(m.resultado)}" placeholder="Resultado esperado" class="px-3 py-2 border border-gray-200 rounded-lg text-sm">
        <input data-sint="melhorias" data-i="${i}" data-k="indicador" value="${esc(m.indicador)}" placeholder="Indicador sugerido" list="ind-${i}" class="px-3 py-2 border border-gray-200 rounded-lg text-sm">
        <datalist id="ind-${i}">${sugest.split(', ').filter(Boolean).map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
      </div>
    </div>`;
  }).join('');

  $('#aba-relatorio').innerHTML = `
  <div class="space-y-5">
    <div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-3">
      <h2 class="font-bold text-gray-900">Pontos fortes <span class="text-xs font-normal text-gray-500">(até 3, práticas com nota ≥2)</span></h2>${fortes}
    </div>
    <div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-3">
      <h2 class="font-bold text-gray-900">Principais lacunas <span class="text-xs font-normal text-gray-500">(5 maiores prioridades, calculadas)</span></h2>${lacunas}
    </div>
    <div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-3">
      <h2 class="font-bold text-gray-900">Três propostas de melhoria</h2>
      <p class="text-xs text-gray-500">Escolha considerando prioridade, facilidade, dependências, benefício esperado e porte do estabelecimento. ${esc(CFG.regraDidatica.split('. ')[1] || '')}</p>
      ${melhorias}
    </div>
    <div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-2">
      <h2 class="font-bold text-gray-900">Conclusão da equipe</h2>
      <textarea data-sint-conclusao rows="4" placeholder="Síntese da situação do estabelecimento, principais aprendizados e limitações do diagnóstico." class="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm">${esc(s.conclusao)}</textarea>
    </div>
    <div class="bg-white p-5 rounded-2xl shadow-sm border border-blue-100 space-y-3">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-2">
        <div><h2 class="font-bold text-gray-900">Copiloto IA <span class="text-xs font-normal text-gray-500">(opcional)</span></h2>
          <p class="text-xs text-gray-500">Gera um rascunho de plano 5W2H para as 3 melhorias. Não altera notas. Revise antes de entregar ao restaurante.</p></div>
        <button id="btnIA" class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl">Gerar rascunho com IA</button>
      </div>
      <div id="saidaIA" class="prose-ia text-sm text-gray-700 bg-gray-50 p-4 rounded-xl border border-gray-200 ${diag.devolutivaIA ? '' : 'hidden'}">${diag.devolutivaIA ? window.marked?.parse(diag.devolutivaIA) ?? esc(diag.devolutivaIA) : ''}</div>
      ${diag.devolutivaIA ? '<label class="flex items-center gap-2 text-xs text-gray-600"><input type="checkbox" id="chkIAnoPDF" checked> incluir rascunho da IA no PDF</label>' : ''}
    </div>
    <div class="flex flex-wrap gap-2 justify-end">
      <button id="btnPrevia" class="px-5 py-2.5 bg-white border border-gray-300 font-semibold rounded-xl hover:bg-gray-50">Atualizar prévia</button>
      <button id="btnImprimir" class="px-5 py-2.5 bg-white border border-gray-300 font-semibold rounded-xl hover:bg-gray-50" title="Abre a janela de impressão; escolha 'Salvar como PDF'">Imprimir / salvar PDF</button>
      <button id="btnPDF" class="px-5 py-2.5 bg-gray-900 text-white font-semibold rounded-xl hover:bg-black">Baixar PDF</button>
    </div>
    <div class="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
      <p class="text-xs font-bold text-gray-400 uppercase mb-3">Prévia do relatório</p>
      <div id="relatorioPDF"></div>
    </div>
  </div>`;
  renderPrevia();
}

function renderPrevia() {
  recalcular();
  const r = resultado; const f = diag.ficha; const s = diag.sintese;
  const linha = (k, v) => v ? `<tr><th style="width:32%">${k}</th><td>${esc(v)}</td></tr>` : '';
  const tipo = [...(f.tipo || []), f.tipoOutro].filter(Boolean).join(', ');
  const canais = [...(f.canais || []), f.canalOutro].filter(Boolean).join(', ');
  const fortes = s.pontosFortes.filter((p) => p.codigo);
  const melhorias = s.melhorias.filter((m) => m.codigo || m.acao);
  const incluirIA = diag.devolutivaIA && ($('#chkIAnoPDF')?.checked ?? true);

  // radar como imagem (o PDF não captura canvas animado de forma confiável)
  let imgRadar = '';
  const off = document.createElement('canvas'); off.width = 420; off.height = 420;
  off.style.cssText = 'position:fixed;left:-9999px;top:0;width:420px;height:420px';
  document.body.appendChild(off);
  const ch = desenharRadar(off, false);
  if (ch) { imgRadar = ch.toBase64Image(); ch.destroy(); }
  off.remove();

  $('#relatorioPDF').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #003366;padding-bottom:8px">
      <div><div style="font-size:10px;font-weight:700;color:#006633;letter-spacing:.08em">PRODLAB • UNIVERSIDADE DE BRASÍLIA</div>
        <div style="font-size:20px;font-weight:900;color:#003366">Diagnóstico de Gestão do Restaurante</div>
        <div style="font-size:14px;font-weight:700">${esc(f.nome || 'Estabelecimento')}</div></div>
      <div style="text-align:right;font-size:10px;color:#6b7280">MM-Rest / IDM-Rest / ROAD-Rest V1.0<br>Visita: ${esc((f.dataVisita || '').split('-').reverse().join('/'))}</div>
    </div>
    <h2>1. Identificação</h2>
    <table>${linha('Estabelecimento', f.nome)}${linha('Região', f.regiao)}${linha('Tipo', tipo)}${linha('Canais de venda', canais)}${linha('Funcionários / lugares', [f.funcionarios, f.lugares].filter(Boolean).join(' / '))}${linha('Entrevistado(s)', [f.entrevistados, f.funcao].filter(Boolean).join(' — '))}${linha('Equipe', f.equipe)}${linha('Descrição', f.descricao)}</table>
    <h2>2. Resultado geral</h2>
    <div class="evitar-quebra" style="display:flex;gap:16px;align-items:center">
      ${imgRadar ? `<img src="${imgRadar}" style="width:230px;height:230px">` : ''}
      <div style="flex:1">
        <table>
          <tr><th>Maturidade global</th><td><strong>${fmt(r.maturidadeGlobal)}</strong> / 3 — ${esc(r.interpretacaoGlobal)}</td></tr>
          <tr><th>Cobertura</th><td>${r.cobertura}% (${r.praticasAvaliadas} de 24 práticas) — ${r.statusCobertura}</td></tr>
          <tr><th>Práticas críticas com nota 0–1</th><td>${r.totalAlertasCriticos}${r.alertasCriticos.length ? ' (' + r.alertasCriticos.map((a) => a.id).join(', ') + ')' : ''}</td></tr>
          ${r.ondaSugerida ? `<tr><th>Onda sugerida</th><td>${esc(r.ondaSugerida.nome)}</td></tr>` : ''}
        </table>
        <table><tr><th>Dim.</th><th>Dimensão</th><th>Média</th><th>Interpretação</th></tr>
          ${r.dimensoes.map((d) => `<tr><td>${d.codigo}</td><td>${esc(d.nome)}</td><td>${fmt(d.media)}</td><td>${esc(d.interpretacao)}</td></tr>`).join('')}</table>
      </div>
    </div>
    ${fortes.length ? `<h2>3. Pontos fortes</h2><table><tr><th>Prática</th><th>Evidência</th><th>Por que é relevante</th></tr>
      ${fortes.map((p) => `<tr><td>${p.codigo} ${esc(praticaPorId[p.codigo]?.nome)}</td><td>${esc(p.evidencia)}</td><td>${esc(p.relevancia)}</td></tr>`).join('')}</table>` : ''}
    <h2>${fortes.length ? 4 : 3}. Principais lacunas</h2>
    ${r.top5Lacunas.length ? `<table><tr><th>#</th><th>Prática</th><th>Problema observado</th><th>Evid.</th><th>Nota</th><th>Imp.</th><th>Prior.</th><th>Proj.</th></tr>
      ${r.top5Lacunas.map((l, i) => `<tr><td>${i + 1}</td><td>${l.id} ${esc(l.nome)}${l.critica ? ' (crítica)' : ''}</td><td>${esc(s.problemas[l.id] ?? l.observacao)}</td><td>${l.evidencias.join('+')}</td><td>${l.nota}</td><td>${l.impacto}</td><td>${fmt(l.prioridade)} ${l.classificacao}</td><td>${l.projeto}</td></tr>`).join('')}</table>` : '<p>Sem lacunas priorizadas.</p>'}
    <div class="evitar-quebra"><h2>${fortes.length ? 5 : 4}. Propostas de melhoria</h2>
    ${melhorias.length ? `<table><tr><th>Prática</th><th>Problema/causa</th><th>Ação proposta</th><th>Resultado esperado</th><th>Horizonte</th><th>Indicador</th></tr>
      ${melhorias.map((m) => `<tr><td>${esc(m.codigo)} ${esc(praticaPorId[m.codigo]?.nome || '')}</td><td>${esc(m.problema)}</td><td>${esc(m.acao)}</td><td>${esc(m.resultado)}</td><td>${esc(m.horizonte)}</td><td>${esc(m.indicador)}</td></tr>`).join('')}</table>` : '<p>Ainda não definidas.</p>'}</div>
    <div class="evitar-quebra"><h2>${fortes.length ? 6 : 5}. Portfólio de projetos</h2>
    <table><tr><th>Projeto</th><th>Tema</th><th>Maturidade</th><th>Lacunas</th><th>Situação</th></tr>
      ${r.portfolio.map((p) => `<tr><td>${p.projeto}</td><td>${esc(p.nome)}</td><td>${fmt(p.maturidade)}</td><td>${p.lacunas}</td><td>${p.situacao}</td></tr>`).join('')}</table></div>
    ${s.conclusao ? `<div class="evitar-quebra"><h2>Conclusão da equipe</h2><p style="white-space:pre-wrap">${esc(s.conclusao)}</p></div>` : ''}
    ${incluirIA ? `<h2>Anexo — rascunho de plano de ação (gerado com IA e revisado pela equipe)</h2><div class="prose-ia">${window.marked?.parse(diag.devolutivaIA) ?? esc(diag.devolutivaIA)}</div>` : ''}
    <h2>Anexo — Avaliação das 24 práticas</h2>
    <table><tr><th>Código</th><th>Prática</th><th>Nota</th><th>Evid.</th><th>O que foi encontrado</th></tr>
      ${r.praticas.map((p) => `<tr><td>${p.id}${p.critica ? '*' : ''}</td><td>${esc(p.nome)}</td><td>${p.nota ?? '—'}</td><td>${p.evidencias.join('+')}</td><td>${esc(p.observacao)}</td></tr>`).join('')}</table>
    <p style="font-size:10px;color:#6b7280;margin-top:8px">* prática crítica (fator 1,25). Escala: 0 não identificado • 1 informal • 2 estruturado • 3 gerenciado • N/A não avaliado. Instrumento acadêmico e gerencial; não substitui auditoria sanitária ou fiscalização.</p>`;
}

function baixarPDF() {
  renderPrevia();
  if (!window.html2pdf) { window.print(); return; }
  const nome = (diag.ficha.nome || 'restaurante').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase();
  // Gera a partir de uma cópia com largura fixa de A4 (190 mm úteis ≈ 718 px), igual no celular e no computador.
  // scrollX/scrollY = 0 evita a página em branco quando a tela está rolada.
  const y = window.scrollY;
  const original = $('#relatorioPDF'); original.id = 'relatorioPDF_prev';
  const copia = document.createElement('div');
  copia.id = 'relatorioPDF'; copia.style.width = '718px'; copia.style.background = '#fff';
  copia.innerHTML = original.innerHTML;
  document.body.appendChild(copia);
  const btn = $('#btnPDF'); if (btn) { btn.disabled = true; btn.textContent = 'Gerando PDF…'; }
  const worker = window.html2pdf().set({
    margin: [10, 10, 12, 10], filename: `diagnostico_${nome}.pdf`, image: { type: 'jpeg', quality: 0.95 },
    html2canvas: { scale: 2, useCORS: true, scrollX: 0, scrollY: 0 }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', '.evitar-quebra'] }
  }).from(copia).save();
  // o "worker" do html2pdf não implementa catch/finally de verdade: embrulha numa Promise
  return new Promise((ok, falha) => worker.then(ok, falha))
    .catch((e) => toast('Erro ao gerar PDF: ' + e.message + '. Use "Imprimir / salvar PDF".', 6000))
    .finally(() => { copia.remove(); original.id = 'relatorioPDF'; window.scrollTo(0, y); if (btn) { btn.disabled = false; btn.textContent = 'Baixar PDF'; } });
}

// ---------------- IA (opcional) ----------------
async function gerarIA() {
  const saida = $('#saidaIA');
  saida.classList.remove('hidden');
  const chave = localStorage.getItem('GEMINI_KEY') || window.GEMINI_CONFIG?.API_KEY || window.APP_CONFIG?.GEMINI_API_KEY || '';
  const modelo = window.GEMINI_CONFIG?.MODEL || 'gemini-3.6-flash';
  if (!chave || chave.includes('SUA_')) {
    saida.innerHTML = `<p class="text-amber-800"><strong>Chave do Gemini ausente.</strong> Defina em <code>geminiConfig.js</code> ou rode no console: <code>localStorage.setItem('GEMINI_KEY','sua_chave')</code>. O diagnóstico funciona normalmente sem a IA.</p>`;
    return;
  }
  const r = resultado; const s = diag.sintese;
  const escolhidas = s.melhorias.filter((m) => m.codigo).map((m) => resultado.praticas.find((p) => p.id === m.codigo));
  const alvo = escolhidas.length ? escolhidas : r.top5Lacunas.slice(0, 3);
  const contexto = alvo.map((l) => `- [${l.id}] ${l.nome} (${l.projeto}): nota ${l.nota}/3, impacto ${l.impacto ?? '—'}, prioridade ${l.prioridade ?? '—'}; evidência ${l.evidencias.join('+') || '—'}; observado: "${(s.problemas[l.id] ?? l.observacao) || 'sem registro'}"; ação de referência: ${praticaPorId[l.id].acaoSugerida}`).join('\n');
  // Não enviamos nome do restaurante nem de pessoas para a IA.
  const prompt = `Você apoia estudantes de Engenharia de Produção (ProdLab/UnB) num projeto de extensão.
Diagnóstico de um restaurante (${(diag.ficha.tipo || []).join(', ') || 'tipo não informado'}, ~${diag.ficha.funcionarios || '?'} funcionários):
- Maturidade global ${r.maturidadeGlobal}/3 (${r.interpretacaoGlobal}); cobertura ${r.cobertura}%; onda sugerida: ${r.ondaSugerida?.nome || '—'}.
Melhorias a detalhar:
${contexto}

Escreva em Markdown, português do Brasil, direto e prático:
1. **Leitura do diagnóstico** (3–4 frases).
2. **Plano 5W2H** para cada melhoria (O quê, Por quê, Onde, Quem — cargo, Quando — dentro do horizonte, Como — passos mínimos, Quanto — custo qualitativo).
3. **Indicador** simples para acompanhar cada melhoria.
Regra: solução mínima viável — prefira checklist, ficha técnica, quadro visual, planilha, treinamento ou rotina antes de ERP/BI/automação. Não invente dados que não estejam acima.`;
  saida.innerHTML = '<p class="text-indigo-700 font-semibold">Gerando rascunho…</p>';
  try {
    const resposta = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${encodeURIComponent(chave)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
    });
    const data = await resposta.json();
    if (data.error) throw new Error(data.error.message);
    const texto = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
    if (!texto) throw new Error('A API não retornou texto.');
    diag.devolutivaIA = texto; agendarSalvar(); renderRelatorio();
  } catch (e) {
    saida.innerHTML = `<p class="text-rose-700"><strong>Falha na IA:</strong> ${esc(e.message)}. O relatório continua funcionando sem ela.</p>`;
  }
}

// ---------------- Arquivo (lista, JSON, nuvem) ----------------
async function renderArquivo() {
  const locais = S.listarLocais();
  $('#aba-arquivo').innerHTML = `
  <div class="space-y-5">
    <div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-bold text-gray-900">Meus diagnósticos (${locais.length})</h2>
        <div class="flex flex-wrap gap-2">
          <button id="btnExportar" class="px-3 py-2 text-sm font-semibold rounded-xl border border-gray-300 hover:bg-gray-50">Exportar atual (JSON)</button>
          <label class="px-3 py-2 text-sm font-semibold rounded-xl border border-gray-300 hover:bg-gray-50 cursor-pointer">Importar JSON<input id="inpImportar" type="file" accept=".json,application/json" class="hidden"></label>
          <button id="btnExportarTodos" class="px-3 py-2 text-sm font-semibold rounded-xl border border-gray-300 hover:bg-gray-50">Exportar todos (CSV)</button>
        </div>
      </div>
      <p class="text-xs text-gray-500">Clique em <strong>abrir</strong> para trocar de restaurante. Os dados ficam no navegador deste aparelho: exporte o JSON depois de cada visita como cópia de segurança.</p>
      <div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-xs text-gray-500 border-b"><th class="py-2">Restaurante</th><th>Visita</th><th>Coleta</th><th>Maturidade</th><th></th></tr></thead><tbody>
      ${locais.map((d) => { const rr = avaliarRestaurante(CFG, d.respostas); return `<tr class="border-b border-gray-50 ${d.id === diag.id ? 'bg-blue-50/50' : ''}">
        <td class="py-2 font-semibold">${esc(d.ficha?.nome || 'Sem nome')}${d.remoteId ? ' <span class="text-[10px] text-emerald-700">☁</span>' : ''}</td><td>${esc((d.ficha?.dataVisita || '').split('-').reverse().join('/'))}</td>
        <td>${rr.praticasAvaliadas}/24</td><td>${fmt(rr.maturidadeGlobal)}</td>
        <td class="text-right whitespace-nowrap"><button data-abrir="${esc(d.id)}" class="text-blue-700 font-semibold text-xs mr-3">abrir</button><button data-excluir="${esc(d.id)}" class="text-rose-600 font-semibold text-xs">excluir</button></td></tr>`; }).join('')}
      </tbody></table></div>
    </div>
    <div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-bold text-gray-900">Nuvem (Supabase)</h2>
        <div class="flex gap-2"><button id="btnSalvarNuvem" class="px-3 py-2 text-sm font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40" ${supa && sessao ? '' : 'disabled'}>Salvar atual na nuvem</button>
        <button id="btnListarNuvem" class="px-3 py-2 text-sm font-semibold rounded-xl border border-gray-300 hover:bg-gray-50 disabled:opacity-40" ${supa && sessao ? '' : 'disabled'}>Atualizar lista</button></div>
      </div>
      ${supa && sessao ? `<p class="text-xs text-gray-500">Conectada como <strong>${esc(sessao.user?.email)}</strong> · <button id="btnSair" class="text-blue-700 font-semibold">sair</button></p>` : ''}
      <div id="listaNuvem" class="text-sm text-gray-500">${!supa ? 'Supabase não configurado (crie <code>config.js</code> na raiz a partir de <code>public/configExample.js</code>). O painel funciona normalmente só com o navegador.' : sessao ? 'Carregando…' : formLogin()}</div>
    </div>
  </div>`;
  if (supa && sessao) listarNuvem();
}

function formLogin() {
  return `<form id="fLogin" class="space-y-3 max-w-sm">
    <p class="text-gray-600">Entre para ver as autoavaliações enviadas e salvar na nuvem.</p>
    <label class="block"><span class="text-xs font-semibold text-gray-500">E-mail</span><input id="loginEmail" type="email" autocomplete="username" required class="mt-1 w-full px-3 py-2 border border-gray-200 rounded-xl"></label>
    <label class="block"><span class="text-xs font-semibold text-gray-500">Senha</span><input id="loginSenha" type="password" autocomplete="current-password" required class="mt-1 w-full px-3 py-2 border border-gray-200 rounded-xl"></label>
    <button class="px-4 py-2 text-sm font-semibold rounded-xl bg-blue-700 text-white hover:bg-blue-800">Entrar</button>
    <p id="loginErro" class="text-rose-600 text-sm" role="alert"></p>
  </form>`;
}

async function listarNuvem() {
  const el = $('#listaNuvem'); if (!el) return;
  try {
    const linhas = await S.listarRemotos(supa);
    window._linhasNuvem = linhas;
    el.innerHTML = linhas.length ? `<table class="w-full text-sm"><thead><tr class="text-left text-xs text-gray-500 border-b"><th class="py-2">Enviado em</th><th>Restaurante</th><th>Origem</th><th></th></tr></thead><tbody>
      ${linhas.map((l, i) => `<tr class="border-b border-gray-50"><td class="py-2">${l.created_at ? new Date(l.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : ''}</td><td>${esc(l.nome_restaurante)} <span class="text-xs text-gray-400">${esc(l.regiao || '')}</span></td>
        <td><span class="text-[11px] font-bold px-2 py-0.5 rounded ${l.dados ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}">${l.dados ? 'visita' : 'autoavaliação'}</span></td>
        <td class="text-right"><button data-abrir-nuvem="${i}" class="text-blue-700 font-semibold text-xs">abrir</button></td></tr>`).join('')}</tbody></table>` : 'Nenhum registro na nuvem.';
  } catch (e) { el.innerHTML = `<span class="text-rose-600">Erro ao listar: ${esc(e.message)}</span>`; }
}

function exportarCSV() {
  const cab = ['restaurante', 'regiao', 'data_visita', 'maturidade_global', 'cobertura_pct', ...CFG.dimensoes.map((d) => d.id), ...CFG.praticas.map((p) => p.id)];
  const linhas = S.listarLocais().map((d) => {
    const r = avaliarRestaurante(CFG, d.respostas);
    const nome = d.ficha?.anonimizar ? `Restaurante ${d.id.slice(0, 6)}` : d.ficha?.nome;
    return [nome, d.ficha?.regiao, d.ficha?.dataVisita, r.maturidadeGlobal, r.cobertura, ...r.dimensoes.map((x) => x.media), ...r.praticas.map((p) => p.nota)];
  });
  const csv = [cab, ...linhas].map((l) => l.map((v) => { const t = v === null || v === undefined ? '' : String(v).replace('.', ','); return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(';')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'diagnosticos_prodlab.csv'; a.click();
}

// ---------------- Eventos ----------------
function ligarEventos() {
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('button, [data-ir]');
    if (!t) return;
    if (t.classList.contains('aba')) return mostrarAba(t.dataset.aba);
    if (t.dataset.ir) return mostrarAba(t.dataset.ir);
    if (t.id === 'btnNovo') { abrir(S.novoDiagnostico()); mostrarAba('ficha'); return toast('Novo diagnóstico criado'); }
    if (t.id === 'btnAbrirTodas') { const ds = $$('#aba-coleta details[data-card]'); const abrirTodas = ds.some((d) => !d.open); ds.forEach((d) => (d.open = abrirTodas)); return; }
    if (t.id === 'btnPrevia') return renderPrevia();
    if (t.id === 'btnPDF') return baixarPDF();
    if (t.id === 'btnImprimir') { renderPrevia(); return setTimeout(() => window.print(), 300); }
    if (t.id === 'btnIA') return gerarIA();
    if (t.id === 'btnExportar') return S.exportarJSON(diag);
    if (t.id === 'btnExportarTodos') return exportarCSV();
    if (t.dataset.abrir) { const d = S.listarLocais().find((x) => x.id === t.dataset.abrir); if (d) { abrir(d); mostrarAba('ficha'); } return; }
    if (t.dataset.excluir) {
      const d = S.listarLocais().find((x) => x.id === t.dataset.excluir);
      if (!d || !confirm(`Excluir o diagnóstico "${d.ficha?.nome || 'Sem nome'}" deste navegador? (Exporte o JSON antes se quiser guardar.)`)) return;
      S.excluirLocal(d.id);
      if (d.id === diag.id) { const resto = S.listarLocais(); abrir(resto[0] || S.novoDiagnostico()); }
      return renderArquivo();
    }
    if (t.id === 'btnSalvarNuvem') {
      try { t.disabled = true; await S.salvarRemoto(supa, diag); S.salvarLocal(diag); atualizarSalvoEm(); toast('Salvo na nuvem'); listarNuvem(); } catch (err) { toast('Erro ao salvar: ' + err.message, 5000); } finally { t.disabled = false; }
      return;
    }
    if (t.id === 'btnListarNuvem') return listarNuvem();
    if (t.id === 'btnCopiarLink') { try { await navigator.clipboard.writeText(linkAutoavaliacao()); toast('Link copiado'); } catch { prompt('Copie o link:', linkAutoavaliacao()); } return; }
    if (t.id === 'btnSair') { await supa.auth.signOut(); sessao = null; return renderArquivo(); }
    if (t.dataset.abrirNuvem !== undefined) {
      const linha = window._linhasNuvem?.[Number(t.dataset.abrirNuvem)]; if (!linha) return;
      const refAuto = !linha.dados && S.refDaLinha(linha);
      const alvo = refAuto && S.listarLocais().find((d) => d.id === refAuto);
      if (alvo) {
        const auto = S.deLinhaRemota(linha).autoavaliacao;
        if (alvo.autoavaliacao && alvo.autoavaliacao.origemId !== linha.id && !confirm('Este restaurante já tem uma autoavaliação ligada. Trocar por esta?')) { abrir(alvo); return mostrarAba('coleta'); }
        alvo.autoavaliacao = auto; S.salvarLocal(alvo); abrir(alvo); mostrarAba('coleta');
        return toast('Autoavaliação ligada a ' + (alvo.ficha?.nome || 'este restaurante'));
      }
      const existente = S.listarLocais().find((d) => d.remoteId === linha.id);
      if (existente && !confirm('Já existe uma cópia local deste registro. Substituir pela versão da nuvem?')) { abrir(existente); return mostrarAba('ficha'); }
      const d = S.deLinhaRemota(linha); if (existente) d.id = existente.id;
      abrir(d); mostrarAba('ficha'); return toast(d.autoavaliacao ? 'Autoavaliação aberta como novo diagnóstico' : 'Diagnóstico carregado da nuvem');
    }
  });

  document.addEventListener('input', onEdicao);
  document.addEventListener('change', onEdicao);
  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'fLogin') return;
    e.preventDefault();
    const btn = e.target.querySelector('button'); btn.disabled = true;
    const { data, error } = await supa.auth.signInWithPassword({ email: $('#loginEmail').value.trim(), password: $('#loginSenha').value });
    btn.disabled = false;
    if (error) { $('#loginErro').textContent = /invalid/i.test(error.message) ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar: ' + error.message; return; }
    sessao = data.session; $('#statusNuvem').textContent = 'nuvem conectada'; renderArquivo(); toast('Conectada');
  });

}

function onEdicao(e) {
  const el = e.target;
  // Ficha
  if (el.dataset.ficha) { diag.ficha[el.dataset.ficha] = el.value; if (el.dataset.ficha === 'nome') atualizarSeletorDebounce(); if (el.dataset.ficha === 'nome' || el.dataset.ficha === 'regiao') atualizarQRDebounce(); return agendarSalvar(); }
  if (el.dataset.fichaLista) { diag.ficha[el.dataset.fichaLista] = $$(`[data-ficha-lista="${el.dataset.fichaLista}"]:checked`).map((x) => x.value); return agendarSalvar(); }
  if (el.dataset.fichaBool) { diag.ficha[el.dataset.fichaBool] = el.checked; return agendarSalvar(); }
  // Coleta
  if (el.dataset.id && el.dataset.campo) {
    if (e.type === 'input' && (el.type === 'radio' || el.type === 'checkbox' || el.tagName === 'SELECT')) return; // trata no change
    const r = resp(el.dataset.id); const c = el.dataset.campo;
    if (c === 'evidencias') r.evidencias = $$(`[data-id="${el.dataset.id}"][data-campo="evidencias"]:checked`).map((x) => x.value);
    else if (c === 'nota') r.nota = el.value === 'N/A' ? 'N/A' : Number(el.value);
    else if (c === 'impacto') r.impacto = el.value ? Number(el.value) : null;
    else r[c] = el.value;
    recalcular(); atualizarPrioridadeCard(el.dataset.id); atualizarProgresso();
    return agendarSalvar();
  }
  // Síntese
  if (el.dataset.sint) {
    const lista = diag.sintese[el.dataset.sint]; const i = Number(el.dataset.i);
    lista[i] = { ...(lista[i] || {}), [el.dataset.k]: el.value };
    if (e.type === 'change' && el.dataset.sint === 'melhorias' && el.dataset.k === 'codigo' && el.value) {
      const p = resultado.praticas.find((x) => x.id === el.value);
      const m = lista[i];
      if (!m.acao) m.acao = p.acao;
      if (!m.problema) m.problema = diag.sintese.problemas[p.id] ?? p.observacao;
      if (!m.horizonte && p.horizonte) m.horizonte = p.horizonte;
      agendarSalvar(); return renderRelatorio();
    }
    if (e.type === 'change' && el.dataset.sint === 'pontosFortes' && el.dataset.k === 'codigo' && el.value) {
      const p = resultado.praticas.find((x) => x.id === el.value); const pf = lista[i];
      if (!pf.evidencia) pf.evidencia = [p.evidencias.join(' + '), p.observacao].filter(Boolean).join(': ');
      agendarSalvar(); return renderRelatorio();
    }
    return agendarSalvar();
  }
  if (el.dataset.sintProblema) { diag.sintese.problemas[el.dataset.sintProblema] = el.value; return agendarSalvar(); }
  if (el.hasAttribute('data-sint-conclusao')) { diag.sintese.conclusao = el.value; return agendarSalvar(); }
  if (el.id === 'inpImportar' && e.type === 'change' && el.files?.[0]) {
    el.files[0].text().then((txt) => {
      try {
        const d = S.importarJSON(txt);
        if (S.listarLocais().some((x) => x.id === d.id) && !confirm('Já existe um diagnóstico com este identificador. Substituir?')) d.id = S.novoId();
        abrir(d); mostrarAba('ficha'); toast('Diagnóstico importado');
      } catch (err) { toast('Erro ao importar: ' + err.message, 5000); }
    });
  }
  if (el.id === 'chkIAnoPDF') renderPrevia();
}

let _tSel; function atualizarSeletorDebounce() { clearTimeout(_tSel); _tSel = setTimeout(() => { S.salvarLocal(diag); atualizarSeletor(); }, 600); }

// ---------------- Início ----------------
function iniciar() {
  supa = S.criarClienteSupabase();
  if (supa) {
    $('#statusNuvem').textContent = 'nuvem configurada (entre em “Trocar restaurante” para conectar)';
    supa.auth.getSession().then(({ data }) => { sessao = data?.session || null; if (sessao) $('#statusNuvem').textContent = 'nuvem conectada'; if (abaAtual === 'arquivo') renderArquivo(); });
  }
  // Migra coleta antiga do formulário público, se houver
  const locais = S.listarLocais();
  const ativo = locais.find((d) => d.id === S.idAtivo()) || locais[0];
  ligarEventos();
  abrir(ativo || S.novoDiagnostico());
}

iniciar();
