# Reforma tributária (CBS e IBS) · Financeiro (v93)

**Onde:** Imóveis para locação → Financeiro → aba **Reforma tributária**.

**Base:** regras e alíquotas da calculadora oficial da Receita Federal
(github.com/ReceitaFederal/calculadora-rtc-regime-regular, v1.7.3 de 26/11/2026, MIT) e LC 214/2025.
A calculadora oficial é uma API Java 25 + Spring + SQLite; não roda dentro da página única.
O protótipo replica a fórmula (alíquota efetiva = alíquota × (1 − redução); imposto = base × efetiva)
e gera o pedido JSON no formato da API para o contador ou para um servidor futuro.

## O que a tela faz
- Resumo em 3 linhas: 50% de redução na administração e intermediação (art. 261), 70% no aluguel (art. 261, par. único), PF só é contribuinte com mais de 3 imóveis **e** mais de R$ 240 mil de aluguel no ano anterior (art. 251).
- Regime da Elora (Simples ou regular), salvo em `config.rtcRegime`. No Simples, aviso de que CBS/IBS entram no DAS.
- Receita anual da Elora (administração + intermediação + vendas) e CBS+IBS estimados por ano, de 2026 a 2033.
- Calculadora de operação: taxa de administração, intermediação, aluguel residencial (redutor social de R$ 600 por imóvel/mês, art. 260) e comercial. Mostra CBS, IBS estadual, IBS municipal e a explicação.
- "Baixar o pedido para a calculadora oficial": JSON com cClassTrib (200046 adm/intermediação, 200027 locação), NBS (110011100, 110012100, 110021000, 110022000), CST 200, município 3549904 (SJC).
- Proprietários: situação (não paga / perto do limite / pode ser contribuinte), estimativa e opção de 3,65% (art. 487), com mensagem pronta pelo WhatsApp.

## Alíquotas de referência (repositório, tabela ALIQUOTA_REFERENCIA)
| Ano | CBS | IBS UF | IBS Mun |
|---|---|---|---|
| 2026 | 0,9 | 0,1 | 0 |
| 2027–2028 | 8,4 | 0,05 | 0,05 |
| 2029 | 8,5 | 1,6 | 0,25 |
| 2030 | 8,5 | 3,2 | 0,5 |
| 2031 | 8,5 | 4,8 | 0,75 |
| 2032 | 8,5 | 6,4 | 1,0 |
| 2033 | 8,5 | 16 | 2,5 |

## Limites
- Estimativa ilustrativa; as alíquotas definitivas de 2027+ serão fixadas pelo Senado.
- Só enxerga imóveis administrados pela Elora; não guarda CPF/CNPJ (PJ é sempre contribuinte).
- Residencial x comercial é deduzido pela descrição do imóvel.
- Não conferido contra a API oficial rodando (exige Java 25; a máquina tem Java 21).

Teste: `docs/testes/rtc.cjs` (14 verificações).
