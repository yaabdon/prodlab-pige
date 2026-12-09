# 🥗 ProdLab: Diagnóstico de Gestão de Restaurantes

> Plataforma de diagnóstico de maturidade de gestão para restaurantes, usada em visitas técnicas de extensão.
> *Laboratório de Engenharia de Produção e Gestão da Qualidade (ProdLab) — Universidade de Brasília (UnB).*

---

## 📌 Sobre o projeto

A plataforma digitaliza o instrumento didático **MM-Rest / IDM-Rest / MMI-Rest / ROAD-Rest V1.0**, derivado do Modelo de Referência IDEF0 de gestão de restaurantes (macroatividades A1–A8).

**Fluxo:**

```
24 práticas → evidências → notas 0–3 (+ N/A) → perfil A1–A8 → lacunas → priorização → 3 melhorias → roadmap
```

| Elemento | Regra (igual à planilha `IDM_Rest_Diagnostico_Visita_Tecnica.xlsx`) |
|---|---|
| Escala | 0 não identificado • 1 informal • 2 estruturado • 3 gerenciado • N/A não avaliado |
| Evidência | OBS observação • ENT entrevista • DOC documento • SIS sistema. A nota é o **maior nível sustentado pelas evidências** |
| Prioridade | `(3 − Nota) × Impacto (1–3) × Fator crítico` — fator 1,25 nas práticas críticas |
| Classificação | ≤2,5 Baixa • ≤5 Média • ≤7,5 Alta • >7,5 Muito alta |
| Maturidade | dimensão = média das práticas avaliadas; global = média das dimensões |
| Interpretação | <0,75 Muito incipiente • <1,5 Predominantemente informal • <2,25 Em estruturação • ≥2,25 Gerenciada |
| Portfólio PR01–PR08 | Prioritário (<1,5 ou crítica com nota 0–1) • Relevante (<2,25) • Aperfeiçoamento (≥2,25) |
| Roadmap | Onda 1 Organizar → 2 Padronizar → 3 Integrar → 4 Medir e melhorar |

O motor de cálculo é testado contra a própria planilha recalculada (`npm test`, 756 verificações).

## 🤝 IA como apoio (opcional)

A IA (Gemini) **não atribui notas**. Ela só gera um rascunho de plano 5W2H para as 3 melhorias escolhidas pela equipe, que revisa antes de entregar ao restaurante. Nome do restaurante e de pessoas não são enviados à IA. Sem chave configurada, tudo funciona normalmente.

## 🧭 Páginas

| Página | Para quem | O que faz |
|---|---|---|
| `intern/painel.html` | Equipe na visita | Ficha, coleta das 24 práticas com rubricas e evidências, resultados (radar, top 5, portfólio, roadmap), relatório com síntese e PDF, arquivo (JSON/CSV/nuvem) |
| `public/index.html` | Restaurante, antes da visita (opcional) | Autoavaliação das 24 práticas. Aparece no painel como **referência**, não como nota |

## ▶️ Como rodar

```bash
npm install      # só instala o servidor local (vite)
npm run dev      # abre http://localhost:5173/intern/painel.html
npm test         # confere o motor contra a planilha
```

Qualquer servidor estático serve (ex.: `python3 -m http.server`). Abrir o HTML direto pelo `file://` não funciona por causa dos ES modules.

Os dados ficam salvos **no navegador** (vários restaurantes). Exporte o JSON depois de cada visita como cópia de segurança.

### Nuvem (opcional)
1. Rode `supabase/migracao_v1.sql` no SQL Editor do Supabase.
2. Copie `public/configExample.js` para `config.js` na raiz e preencha URL e chave anon.
3. Leia o aviso de LGPD no fim da migração antes de publicar o painel.

## 📂 Estrutura

```text
├── index.html                    # página inicial
├── intern/painel.html            # painel do avaliador
├── public/index.html             # pré-diagnóstico (autoavaliação)
├── src/
│   ├── config/mmiRestData.js     # 24 práticas, rubricas, projetos, ondas (fonte única)
│   ├── services/roadRestEngine.js# motor de cálculo (sem dependências)
│   ├── services/storage.js       # navegador, JSON e Supabase
│   └── ui/painel.js              # lógica do painel
├── supabase/migracao_v1.sql
└── tests/                        # teste do motor contra a planilha
```

## ⚠️ Limites

Instrumento acadêmico e gerencial — não substitui auditoria sanitária ou fiscalização. N/A é melhor que inventar uma nota. Recomenda-se cobertura ≥80% (20 de 24 práticas) para conclusões gerais.
