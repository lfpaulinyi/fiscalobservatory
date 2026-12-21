# Fiscal Observatory — versão 0.6

Versão candidata à publicação do Fiscal Observatory (fiscalobservatory.org). Projeto independente,
sem vínculo institucional. Todos os números de referência são separados das hipóteses.

## Abrir no computador

1. Extraia o ZIP inteiro, mantendo a estrutura de pastas.
2. Abra `index.html` com o navegador (duplo clique). Não é necessário servidor, internet,
   npm ou instalação. A internet é necessária somente para abrir os links das fontes.
3. Selecione PT, EN ou HU; o húngaro é preliminar, sujeito à revisão linguística.
4. Clique em Simular para ativar os controles. A dívida observada permanece histórica;
   a linha tracejada representa o cenário-base e a linha tracejada vermelha o cenário
   alterado. Em telas largas os gráficos ficam fixos durante a rolagem dos controles.
5. No rodapé, abra os links para a metodologia e para o contato. O endereço
   contact@fiscalobservatory.org está reservado como endereço de contato no HTML;
   é necessário criar a caixa postal e configurar seus registros DNS antes de usá-lo.
   A visão SIOP foi retirada desta versão; permanece integralmente na versão 0.5.

## Arquitetura

| Caminho | Função |
|---|---|
| index.html | Painel principal; HTML indentado e comentado |
| metodologia.html | Metodologia e fontes em três idiomas, com conciliação calculada |
| css/metodologia.css | Estilo da página metodológica |
| js/metodologia.js | Seleção de idioma e tabela de conferência reproduzível |
| css/style.css | Estilo geral, tabelas e componentes |
| css/dashboard.css | Layout dos painéis, indicadores e comportamento durante simulação |
| js/translations.js | Textos PT/EN/HU |
| js/model.js | Conciliação RTN/BCB; dinâmica da dívida e cálculo anual independente da interface |
| js/app.js | Estado, visualizações, controles e eventos |
| data/*.csv | Fontes de trabalho editáveis e auditáveis |
| data/*.js | Cópias geradas dos CSV, para leitura offline pelo navegador |
| tools/validar-dados.py | Teste de consistência interna sem modificar os arquivos |
| tools/gerar-dados.py | Validação e geração dos arquivos JS |

## Alimentar e conferir os dados no Excel

Os CSV têm codificação UTF-8 com BOM, separador ponto e vírgula e vírgula decimal;
valores em R$ milhões, salvo unidades expressas no cabeçalho. Não use separadores
de milhares. Campo vazio significa ausência, não zero. Preserve os nomes de arquivos,
colunas, IDs e códigos; preserve zeros significativos de códigos ao importar como texto.

O navegador não executa Python. Para atualizar os dados, após editar os CSV, execute
na pasta do projeto (requer Python 3, somente biblioteca padrão):

```
python tools/validar-dados.py
python tools/gerar-dados.py
```

No Windows, caso o comando seja `py`: `py tools\gerar-dados.py`.
Depois reabra a página. Os JS contêm comentários e são gerados automaticamente.
Essa etapa evita restrições do navegador ao ler CSV em páginas file://; não exige
backend. No GitHub Pages, basta publicar a pasta completa com os JS regenerados.

Para adicionar um mês, acrescente linhas em rtn-mensal.csv e rtn-historico.csv
e a linha correspondente no bcb-mensal.csv. Atualize as referências das edições,
links e comentários de geração e a data da base real em metodologia.html e nas
traduções quando trocar a fonte. Caso os valores oficiais históricos
sejam revisados, atualize o histórico completo afetado. Não altere os JS gerados
manualmente. O validador rejeita diferenças de conciliação, datas faltantes e alguns
campos inválidos, mas não prova autenticidade nem substitui a conferência às fontes.

### Dicionário de bases

| CSV | Conteúdo |
|---|---|
| rtn-rubricas.csv | ID estável, pai, código RTN, três nomes de exibição, indicação de ajuste residual. Não ajuste valores aqui. |
| rtn-mensal.csv | Uma linha por mês, uma coluna por ID de rubrica da tabela 1.2; governo central, preços correntes, R$ milhões. |
| rtn-historico.csv | Totais oficiais de controle (gross, transfer, net, expense, balance) e séries históricas nominais e reais (IPCA, preços out/2026) de indicadores selecionados da 1.2/1.2-A. |
| bcb-mensal.csv | Uma linha por mês; estoque de dívida, razão dívida/PIB, juros nominais, NFSP primária e nominal, PIB acumulado 12 meses. O código SGS está no nome da coluna. |
| indicadores.csv | ID, valor, data, unidade, instituição e URL da observação. |

## Fontes e recortes desta versão

- RTN: série histórica outubro/2026, edição 27/11/2026, janeiro/2020 a outubro/2026.
  Arquivo fornecido: `serie_historica_out26.xlsx`. Boletim:
  https://www.tesourotransparente.gov.br/publicacoes/boletim-resultado-do-tesouro-nacional-rtn/2026/10
- Banco Central: SGS, consulta em 19/12/2026. Dezembro/2006 a outubro/2026.
  4468 (DL federal + BC em milhões), 4503 (DL em % PIB), 13762 (DBGG em % PIB),
  4606 (juros nominais federal + BC), 4639 (NFSP primária federal + BC),
  4573 (NFSP nominal federal + BC), 4382 (PIB nominal acumulado em 12 meses).
  432 (meta Selic) e 1 (câmbio venda) com observações de 18/12/2026.
  https://www.bcb.gov.br/estatisticas/estatisticasfiscais
  https://dadosabertos.bcb.gov.br/ (pesquisar pelo código SGS).
- Carga tributária: estimativa STN do governo geral para 2025 (32,40% PIB),
  não a publicação anual da RFB. Referência em indicadores.csv.
As séries estão sujeitas a revisão, e os recortes e conceitos podem divergir.
Os cartões de indicadores exibem sua própria data, não necessariamente a data de
encerramento RTN. Os CSV desta versão são o snapshot local; não há atualização automática.

## Metodologia

### Fluxo RTN + BCB

O RTN mede receitas e despesas primárias acima da linha. O BCB publica juros e
resultados abaixo da linha, com sinal de déficit positivo. Para conciliar:

- Resultado primário RTN = receita líquida − despesa primária.
- Ajuste = resultado primário BCB (superávit positivo) − primário RTN de referência.
- Resultado nominal = primário RTN (oficial ou simulado) + ajuste − juros nominais BCB.

A necessidade de financiamento não é arrecadação tributária. Amortização de
principal/refinanciamento não é despesa no resultado nominal. Os fluxos BCB de juros
nominais são apropriações por competência, não serviço da dívida pago em caixa.

### Projeção de dívida

A base é a dívida líquida federal + BC, coerente com os fluxos BCB acima.
A dívida bruta do governo geral pode ser consultada no histórico, mas não é
projetada por este modelo (inclui outros entes e passivos).

O modelo usa sempre os 12 meses observados até o fim escolhido, inclusive se o
Sankey estiver em base mensal ou acumulada no ano. Não transforma um mês em doze.
Variações nas rubricas primárias ajustam o primário de referência BCB, com a
hipótese de uma proporção primário/PIB constante ao longo do horizonte.

`g = (1 + crescimento real) * (1 + deflator) - 1`

`d[t] = ((1+i)/(1+g)) * d[t-1] - p[t]`

`d` é dívida líquida/PIB, `i` custo nominal aproximado e `p` resultado primário/PIB
(superávit positivo). Valores em frações na fórmula. O custo inicial é calibrado
por juros nominais acumulados em 12 meses / estoque líquido no início desse período.
Crescimento real padrão de 2% e deflator de 4% são hipóteses, não dados oficiais.
Horizonte padrão: 10 anos; alternativas 5 e 20. Sem ajustes patrimoniais, sem
elasticidades, sem comportamento de agentes e sem realimentação macroeconômica.
A carga tributária ainda é um indicador observado; sua projeção requer conciliação
do perímetro da arrecadação do governo geral com os tributos afetados pelo cenário.

Os percentuais de arrecadação/despesa modificam valores, não alíquotas legais.
Simulações não alteram os CSV nem os dados de referência. Os resultados são
ilustrativos, não previsões oficiais, recomendações ou avaliação de políticas.
