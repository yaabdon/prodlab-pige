/**
 * Motor Determinístico de Diagnóstico Operacional (MM-Rest / MMI-Rest)
 */

// Lista padrão de salvaguarda caso o ficheiro mmiRestData esteja vazio ou com formato diferente
const PRATICAS_DEFAULT = [
  { id: 'A1.1', nome: 'Análise de Mercado e Clientes', dimensao: 'A1', critica: false },
  { id: 'A1.2', nome: 'Definição de Estratégia e Metas', dimensao: 'A1', critica: false },
  { id: 'A1.3', nome: 'Gestão de Riscos Operacionais', dimensao: 'A1', critica: true },

  { id: 'A2.1', nome: 'Fichas Técnicas Padronizadas', dimensao: 'A2', critica: true },
  { id: 'A2.2', nome: 'Cálculo de Custos e CMV', dimensao: 'A2', critica: true },
  { id: 'A2.3', nome: 'Engenharia de Cardápio', dimensao: 'A2', critica: false },

  { id: 'A3.1', nome: 'Previsão de Compras e Necessidades', dimensao: 'A3', critica: false },
  { id: 'A3.2', nome: 'Controle de Recebimento e Inspeção', dimensao: 'A3', critica: true },
  { id: 'A3.3', nome: 'Gestão e Acuracidade de Estoque', dimensao: 'A3', critica: true },

  { id: 'A4.1', nome: 'Planejamento e Escala de Produção', dimensao: 'A4', critica: false },
  { id: 'A4.2', nome: 'Padrão de Higiene e Manipulação', dimensao: 'A4', critica: true },
  { id: 'A4.3', nome: 'Registro de Desperdício e Sobras', dimensao: 'A4', critica: false },

  { id: 'A5.1', nome: 'Gestão de Canais de Venda e Salão', dimensao: 'A5', critica: false },
  { id: 'A5.2', nome: 'Agilidade de Pedidos e Comandas', dimensao: 'A5', critica: false },
  { id: 'A5.3', nome: 'Estratégia Promocional e Vendas', dimensao: 'A5', critica: false },

  { id: 'A6.1', nome: 'Tempo de Espera e Atendimento', dimensao: 'A6', critica: true },
  { id: 'A6.2', nome: 'Tratamento de Reclamações de Clientes', dimensao: 'A6', critica: true },
  { id: 'A6.3', nome: 'Operação de Delivery e Embalagem', dimensao: 'A6', critica: false },

  { id: 'A7.1', nome: 'Dimensionamento e Treino de Equipe', dimensao: 'A7', critica: true },
  { id: 'A7.2', nome: 'Controle Financeiro e Fluxo de Caixa', dimensao: 'A7', critica: true },
  { id: 'A7.3', nome: 'Manutenção Preventiva de Equipamentos', dimensao: 'A7', critica: false },

  { id: 'A8.1', nome: 'Acompanhamento de Indicadores-Chave', dimensao: 'A8', critica: false },
  { id: 'A8.2', nome: 'Análise de Falhas e Causa-Raiz', dimensao: 'A8', critica: false },
  { id: 'A8.3', nome: 'Padronização e Planos de Ação', dimensao: 'A8', critica: false }
];

export function avaliarRestaurante(praticasConfig, respostas) {
  // Extrai array de práticas
  let lista = [];
  if (Array.isArray(praticasConfig) && praticasConfig.length > 0) {
    lista = praticasConfig;
  } else if (praticasConfig && Array.isArray(praticasConfig.praticas) && praticasConfig.praticas.length > 0) {
    lista = praticasConfig.praticas;
  } else if (praticasConfig && typeof praticasConfig === 'object' && Object.keys(praticasConfig).length > 0) {
    const vals = Object.values(praticasConfig);
    if (vals.length > 0 && typeof vals[0] === 'object') {
      lista = vals;
    }
  }

  // Se a lista continuar vazia, usa a lista padrão
  if (lista.length === 0) {
    lista = PRATICAS_DEFAULT;
  }

  const dimensoesIds = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'];
  const notasPorDimensao = {};
  dimensoesIds.forEach(id => { notasPorDimensao[id] = []; });

  let totalAvaliadasValidas = 0;
  let somaNotasGlobais = 0;
  let totalAlertasCriticos = 0;
  const lacunas = [];

  lista.forEach(pratica => {
    const chaveId = pratica.id || pratica.codigo || pratica.pratica;
    const resp = respostas ? (respostas[chaveId] || respostas[String(chaveId)]) : null;
    if (!resp) return;

    const nota = Number(resp.nota);
    if (!isNaN(nota) && resp.nota !== 'N/A') {
      totalAvaliadasValidas++;
      somaNotasGlobais += nota;

      const dim = (pratica.dimensao || (chaveId ? chaveId.split('.')[0] : 'A1')).toUpperCase();
      if (notasPorDimensao[dim]) {
        notasPorDimensao[dim].push(nota);
      }

      const ehCritica = Boolean(pratica.critica);
      if (ehCritica && nota < 2) {
        totalAlertasCriticos++;
      }
      
      if (nota < 3) {
      const fatorCritico = ehCritica ? 1.25 : 1.0;
      const impacto = Number(resp.impacto) || 2;
      const score = (3 - nota) * impacto * fatorCritico;

      let classificacao = 'Baixa';
      if (score > 7.5) classificacao = 'Muito Alta';
      else if (score > 5) classificacao = 'Alta';
      else if (score > 2.5) classificacao = 'Média';

      lacunas.push({
      id: chaveId,
      nome: pratica.nome || pratica.descricao || `Prática ${chaveId}`,
      dimensao: dim,
      notaObtida: nota,
      impacto,
      scorePrioridade: Number(score.toFixed(2)),
      classificacaoPrioridade: classificacao
    });
  }
}
  });

  const perfilDimensoes = dimensoesIds.map(codigo => {
    const notas = notasPorDimensao[codigo] || [];
    const media = notas.length > 0
      ? Number((notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(2))
      : 0;
    return { codigo, media };
  });

  const maturidadeGlobal = totalAvaliadasValidas > 0
    ? Number((somaNotasGlobais / totalAvaliadasValidas).toFixed(2))
    : 0;

  let interpretacaoGlobal = 'Improvisado';
  if (maturidadeGlobal >= 2.5) interpretacaoGlobal = 'Gerenciado';
  else if (maturidadeGlobal >= 1.5) interpretacaoGlobal = 'Estruturado';
  else if (maturidadeGlobal >= 0.8) interpretacaoGlobal = 'Informal';

  const cobertura = Math.min(100, Math.round((totalAvaliadasValidas / lista.length) * 100));
  let statusCobertura = 'Satisfatória';
  if (cobertura < 50) statusCobertura = 'Insuficiente';
  else if (cobertura < 80) statusCobertura = 'Com ressalvas';

  lacunas.sort((a, b) => b.scorePrioridade - a.scorePrioridade);

  return {
    maturidadeGlobal,
    interpretacaoGlobal,
    cobertura,
    statusCobertura,
    totalAlertasCriticos,
    perfilDimensoes,
    top5Lacunas: lacunas.slice(0, 5)
  };
}