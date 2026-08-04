# Graph Report - C:\Users\HP\Desktop\Finanzas OR  (2026-08-03)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 46 nodes · 110 edges · 9 communities (8 shown, 1 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- app.js
- renderAll
- renderDashboard
- fmtMoney
- renderGoals
- renderTxList
- saveState
- openModal
- closeModal

## God Nodes (most connected - your core abstractions)
1. `fmtMoney()` - 13 edges
2. `renderAll()` - 12 edges
3. `saveState()` - 9 edges
4. `renderDashboard()` - 8 edges
5. `renderGoals()` - 8 edges
6. `markSettled()` - 7 edges
7. `addExpense()` - 7 edges
8. `showToast()` - 7 edges
9. `renderTxList()` - 6 edges
10. `addGoal()` - 6 edges

## Surprising Connections (you probably didn't know these)
- `addGoal()` --calls--> `uid()`  [EXTRACTED]
  app.js → app.js  _Bridges community 1 → community 4_
- `addExpense()` --calls--> `fmtMoney()`  [EXTRACTED]
  app.js → app.js  _Bridges community 3 → community 1_
- `contributeGoal()` --calls--> `fmtMoney()`  [EXTRACTED]
  app.js → app.js  _Bridges community 3 → community 4_
- `renderCategoryBars()` --calls--> `fmtMoney()`  [EXTRACTED]
  app.js → app.js  _Bridges community 3 → community 2_
- `renderTxList()` --calls--> `fmtMoney()`  [EXTRACTED]
  app.js → app.js  _Bridges community 3 → community 5_

## Import Cycles
- None detected.

## Communities (9 total, 1 thin omitted)

### Community 0 - "app.js"
Cohesion: 0.18
Nodes (5): CAT_CONFIG, DEMO_EXPENSES, DEMO_GOALS, MONTHS, state

### Community 1 - "renderAll"
Cohesion: 0.47
Nodes (6): addExpense(), markSettled(), renderAll(), renderSettlementHistory(), uid(), updateNameDisplays()

### Community 2 - "renderDashboard"
Cohesion: 0.40
Nodes (6): computeBalances(), renderCategoryBars(), renderDashboard(), renderSettlement(), setEl(), updateSplit()

### Community 3 - "fmtMoney"
Cohesion: 0.47
Nodes (6): fmtMoney(), renderComparisonBars(), renderDonutChart(), renderMonthlyChart(), renderReports(), toggleTheme()

### Community 4 - "renderGoals"
Cohesion: 0.60
Nodes (5): addGoal(), contributeGoal(), deleteGoal(), renderGoals(), showToast()

### Community 5 - "renderTxList"
Cohesion: 0.50
Nodes (4): escHtml(), fmtDateHuman(), renderTransactions(), renderTxList()

### Community 6 - "saveState"
Cohesion: 0.67
Nodes (3): deleteExpense(), saveState(), setupProfileRename()

### Community 7 - "openModal"
Cohesion: 0.67
Nodes (3): openAddExpense(), openAddGoal(), openModal()

## Knowledge Gaps
- **5 isolated node(s):** `state`, `CAT_CONFIG`, `MONTHS`, `DEMO_EXPENSES`, `DEMO_GOALS`
  These have ≤1 connection - possible missing edges or undocumented components.
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `fmtMoney()` connect `fmtMoney` to `app.js`, `renderAll`, `renderDashboard`, `renderGoals`, `renderTxList`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Why does `renderAll()` connect `renderAll` to `app.js`, `renderDashboard`, `fmtMoney`, `renderGoals`, `renderTxList`, `saveState`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Why does `saveState()` connect `saveState` to `app.js`, `renderAll`, `renderDashboard`, `renderGoals`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._
- **What connects `state`, `CAT_CONFIG`, `MONTHS` to the rest of the system?**
  _5 weakly-connected nodes found - possible documentation gaps or missing edges._