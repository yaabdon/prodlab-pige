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

A IA (Gemini) **não atribui notas**. No Relatório, o botão *Gerar minuta* escreve ações para as 3 maiores lacunas dos projetos marcados; cada ação chega com a etiqueta "IA · revisar" e a equipe revisa antes do PDF. Nome do restaurante e de pessoas não são enviados à IA. A IA roda numa Edge Function do Supabase (`supabase/functions/gerar-minuta`), com a chave guardada como segredo do Supabase. Se a IA falhar, o painel oferece as ações de referência do método.

## 🧭 Páginas

| Página | Para quem | O que faz |
|---|---|---|
| `index.html` | Público | Página inicial do PRODLab, com a animação |
| `intern/painel.html` | Equipe (login) | Restaurantes · Autoavaliações · Exportar dados; em cada restaurante: Ficha → Visita → Resultados → Relatório (plano, recado, PDF de 3 páginas). Funciona no computador e no celular |
| `responder/` | Dono do restaurante | Autoavaliação em linguagem simples. Aparece no painel como **referência**, não como nota |
| `public/index.html` | — | Só redireciona para `responder/` (mantém QR antigos funcionando) |

## ▶️ Como rodar

```bash
npm install      # só instala o servidor local (vite)
npm run dev      # abre http://localhost:5173/intern/painel.html
npm test         # confere o motor contra a planilha
```

Qualquer servidor estático serve (ex.: `python3 -m http.server`). Abrir o HTML direto pelo `file://` não funciona por causa dos ES modules.

Tudo o que é preenchido no painel fica salvo na hora no navegador e vai sozinho para o Supabase (sem botão). Sem internet, o painel avisa e envia quando a conexão voltar.

### Nuvem (opcional)
1. Rode `supabase/migracao_v1.sql` no SQL Editor do Supabase.
2. Copie `public/configExample.js` para `config.js` na raiz e preencha URL e chave anon.
3. Leia o aviso de LGPD no fim da migração antes de publicar o painel.

## 📂 Estrutura

```text
├── index.html                    # página inicial do PRODLab
├── site/animacao.html            # animação da borboleta (usada na página inicial)
├── intern/painel.html + painel.css  # painel da equipe
├── responder/index.html          # autoavaliação do dono
├── src/
│   ├── config/mmiRestData.js     # 24 práticas, rubricas, projetos, ondas (fonte única)
│   ├── services/roadRestEngine.js# motor de cálculo (sem dependências)
│   ├── config/autoavaliacaoSimples.js # perguntas em linguagem simples (aprovadas)
│   ├── services/storage.js       # navegador, JSON e Supabase
│   └── ui/painel.js              # lógica do painel
├── supabase/migracao_v1.sql, seguranca_v2.sql
├── supabase/functions/gerar-minuta/index.ts  # IA online (Edge Function)
└── tests/                        # teste do motor contra a planilha
```

## ⚠️ Limites

Instrumento acadêmico e gerencial — não substitui auditoria sanitária ou fiscalização. N/A é melhor que inventar uma nota. Recomenda-se cobertura ≥80% (20 de 24 práticas) para conclusões gerais.


## Colocar no ar (GitHub Pages)

1. **Supabase → SQL Editor**: troque o e-mail em `supabase/seguranca_v2.sql` pelo seu e rode o arquivo.
   O formulário público passa a só *enviar*; ler e editar exige login de alguém da tabela `equipe`.
2. **Supabase → Authentication → Users → Add user**: crie seu usuário (e-mail + senha, marque *Auto Confirm*).
   Em *Authentication → Sign In / Providers*, desligue *Allow new users to sign up*.
3. **GitHub → Settings → Secrets and variables → Actions → New repository secret**: crie
   `SUPABASE_URL` e `SUPABASE_ANON_KEY` (os mesmos valores do seu `config.js`).
4. **GitHub → Settings → Pages → Source: GitHub Actions**.
5. Envie para a `main`. O site sai em `https://<usuario>.github.io/prodlab-pige/`:
   - painel: `.../intern/painel.html`
   - formulário: `.../responder/` (o link com QR de cada restaurante fica no painel, Passo 1)

### Ligar a IA online (uma vez)

1. **Supabase → Edge Functions → Secrets**: crie `GEMINI_API_KEY` com a sua chave do Gemini.
   (Opcional: `GEMINI_MODEL` para trocar o modelo; o padrão é `gemini-3.6-flash`.)
2. **Supabase → Edge Functions → Deploy a new function → Via Editor**: nome `gerar-minuta`,
   cole o conteúdo de `supabase/functions/gerar-minuta/index.ts` e clique em *Deploy*.
3. Pronto: no painel, Relatório → *Gerar minuta*. Só funciona para quem está logado e está na tabela `equipe`.

A chave do Gemini nunca vai para o site publicado nem para o GitHub.

## Melhorias futuras (anotadas em dezembro/2026)

- ~~Painel com novo visual, ficha enxuta, salvamento automático, IA online~~ (feito em 15/12/2026).
- Perfis: estudante e coordenador (coluna `papel` já existe na tabela `equipe`), página de perfil de cada estudante.
- Recuperação de senha na tela de login ("Esqueci minha senha").
- Site do laboratório: ~~página inicial com a animação~~ (feito); página do projeto, área do cliente com o relatório online, e-mail de contato.
