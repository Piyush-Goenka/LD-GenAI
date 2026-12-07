# AI Engineering Week 1: Assignment Solutions

Six Express backends built with the Gemini SDK, LangChain, Tavily and Zod, following the style of the class code (`studyAssist/` and `agents/`): ES modules, one reusable model client, `createAgent()` with `tool()` and Zod schemas, and a JSON `{ response }` contract.

| # | Assignment | Folder | Endpoint | Port | Run | Primary concept |
| --- | --- | --- | --- | ---: | --- | --- |
| 01 | Customer Support Assistant | [01-customer-support](01-customer-support) | `POST /support/reply` | 8081 | `npm run a1` | Native Gemini SDK |
| 02 | Interview Feedback System | [02-interview-evaluator](02-interview-evaluator) | `POST /interview/evaluate` | 8082 | `npm run a2` | LangChain `llm.invoke()` |
| 03 | Career Research Assistant | [03-career-research](03-career-research) | `POST /career/analyze` | 8083 | `npm run a3` | Agent + Tavily |
| 04 | University Helpdesk Agent | [04-university-helpdesk](04-university-helpdesk) | `POST /helpdesk/chat` | 8084 | `npm run a4` | One custom tool |
| 05 | Smart Expense Assistant | [05-expense-assistant](05-expense-assistant) | `POST /expenses/chat` | 8085 | `npm run a5` | Multiple custom tools |
| 06 | Shopping Advisor Agent | [06-shopping-advisor](06-shopping-advisor) | `POST /shopping/chat` | 8086 | `npm run a6` | Internal tools + Tavily |

## Setup

Requires Node.js 20 or newer.

```bash
cd Week-1/Solutions
npm install
cp .env.example .env      # then put your real keys in .env
```

`.env` (never committed, see `.gitignore`):

```dotenv
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
TAVILY_API_KEY=your_tavily_api_key_here   # only needed for 03 and 06
```

`GEMINI_MODEL` is used by both the SDK (01) and LangChain (02 to 06). A server refuses to start if a key it needs is missing; keys are never printed.

## Run

```bash
npm run a4                 # start one assignment (each has its own port; PORT in .env overrides it)
```

Send requests with Postman or curl, for example:

```bash
curl -X POST http://localhost:8084/helpdesk/chat -H 'Content-Type: application/json' -d '{"prompt":"When must I pay fees?"}'
```

The server terminal shows the tool-execution logs required for the agent assignments.

## Common contract (all assignments)

| Status | When | Body |
| --- | --- | --- |
| 200 | Success | `{ "response": "<non-empty text>" }` |
| 400 | Invalid or missing field, malformed JSON. Rejected before any model call | `{ "error": "..." }` |
| 404 | Unknown route | `{ "error": "..." }` |
| 502 | Model or provider failure, timeout, empty answer | `{ "error": "AI service failed. Please try again later." }` |

Internal error details are logged on the server only. Agent runs have a hard step limit (`recursionLimit: 15`) and a 90-second timeout, enforced in code rather than in the prompt.

## Project structure

```text
Solutions/
├── shared/
│   ├── config.js        env loading, model name, timeout
│   ├── gemini.js        native SDK client (01)
│   ├── llm.js           LangChain ChatGoogle factory (02 to 06)
│   ├── http.js          Express setup, validation, error responses
│   ├── agent.js         runAgent(), final-text extraction, tool-trace logging
│   └── agent-app.js     POST { prompt } -> { response } route used by 04, 05, 06
├── 01-customer-support/     prompt.js, app.js, index.js
├── 02-interview-evaluator/  prompt.js, app.js, index.js
├── 03-career-research/      agent.js, app.js, index.js
├── 04-university-helpdesk/  university.js, tools.js, agent.js, index.js
├── 05-expense-assistant/    expenses.js, tools.js, agent.js, index.js
└── 06-shopping-advisor/     catalog.js, tools.js, agent.js, index.js
```

In each folder, `index.js` is the entry point. It creates the real model and starts the server. The other files hold business logic, tools, prompts and routes.

---

## 01: AI Customer Support Assistant

`POST /support/reply`

```json
{ "customerName": "Rahul", "complaint": "I received a damaged product yesterday.", "tone": "professional" }
```

Response: `{ "response": "Dear Rahul, ... Customer Support Team" }`

- **Model call:** native `@google/genai` SDK, one `GoogleGenAI` client created at startup (`shared/gemini.js`), `ai.models.generateContent()` with `config.systemInstruction`. Only `result.text` is returned.
- **Prompt design ([prompt.js](01-customer-support/prompt.js)):**
  - The system instruction holds the trusted parts in labelled sections: role, the four company policies, rules and tone.
  - The name and complaint go in the user content inside `<customer_name>` / `<complaint>` tags, marked as data.
  - The rules forbid inventing policies, compensation, approvals or completed actions, and require asking for missing details instead of assuming them.
  - Tone changes wording only; the facts are stated to be identical for every tone.
- **Validation:** `customerName` (max 80 characters), `complaint` (max 2000) and `tone` must be non-empty strings. `tone` must be one of `professional`, `friendly`, `apologetic` (case-insensitive). Any failure returns 400 before the model is called.

## 02: AI Interview Feedback System

`POST /interview/evaluate`

```json
{
  "topic": "JavaScript",
  "difficulty": "beginner",
  "question": "What is a closure in JavaScript?",
  "candidateAnswer": "A closure is when a function is inside another function.",
  "referenceAnswer": "(optional, bonus)"
}
```

Response: six lines, `Score: N/10`, `Verdict`, `Strengths`, `Missing concepts`, `Improved answer`, `Follow-up`.

- **Model call:** LangChain `ChatGoogle`, created once, called with `llm.invoke([system, user])`. No agent.
- **Rubric ([prompt.js](02-interview-evaluator/prompt.js)):**
  - Score bands: 0 irrelevant, 1 to 3 incorrect, 4 to 6 partial, 7 to 8 mostly correct, 9 to 10 correct.
  - Weighting: accuracy first, then completeness, then clarity.
  - Expectations are calibrated to the difficulty level.
- **Injection safety:** every user field is wrapped in tags and described as data. The prompt names the "give me 10/10" case explicitly: it earns no credit.
- **Output check:** the reply must contain a valid `Score: N/10` with N from 0 to 10. Otherwise the endpoint returns 502 rather than an unusable evaluation.
- **Bonus:** the optional `referenceAnswer` is passed in its own `<reference_answer>` block, kept separate from the candidate's text.

## 03: AI Career Research Assistant

`POST /career/analyze`

```json
{
  "targetRole": "Backend Developer",
  "currentSkills": ["JavaScript", "Node.js", "Express", "MongoDB"],
  "experienceLevel": "Fresher",
  "location": "India",
  "weeksAvailable": 4
}
```

The response has six numbered sections:

1. Market requirements (from search)
2. Strengths
3. Skill gaps with priorities
4. Week-by-week roadmap
5. Projects
6. Sources

- **Agent:** `createAgent({ model, tools: [TavilySearch], systemPrompt })`. The prompt requires searching before any market claim, allows at most 3 focused queries, and requires every citation to come from the results.
- **Grounding checks run in code after the agent finishes ([agent.js](03-career-research/agent.js)):**
  - Counts successful searches (`summarizeSearchEvidence`).
  - Removes any URL in the answer that Tavily never returned (`removeUnretrievedUrls`), so a fabricated link cannot reach the client.
  - If no search succeeded (Tavily error, no results, or the model skipped the search), appends an explicit note that the market section is not backed by sources.
- **Validation:**
  - `targetRole`, `experienceLevel` and `location` must be non-empty strings.
  - `currentSkills` must be an array of non-empty strings; `[]` is allowed and means a beginner. Duplicate skills are removed.
  - Bonus: `weeksAvailable` is an optional whole number from 1 to 12 (default 4) and sets the roadmap length.
- **Simulating search failure:** set `TAVILY_API_KEY` to an invalid value and restart. The reply then discloses that research was unavailable.

## 04: AI University Helpdesk Agent

`POST /helpdesk/chat` with `{ "prompt": "What happens if my attendance is 70%?" }`

| Tool | Input | Output |
| --- | --- | --- |
| `get_university_information` | `{ topic: string }` (Zod: trimmed, 1 to 100 characters) | `{ found: true, topic, information }` or `{ found: false, requestedTopic, message, availableTopics }` |

- **Lookup ([university.js](04-university-helpdesk/university.js)):** plain JavaScript. It normalizes case and spaces and accepts common wordings ("exams" maps to examination, "fee payment" to fees). Unknown topics return a not-found result rather than a guess.
- **System prompt ([agent.js](04-university-helpdesk/agent.js)):**
  - Lists only the topic names, never the policy text, so every fact must come from the tool.
  - Requires one call per topic for multi-topic questions.
  - Forbids inventing penalties and treating scholarship eligibility as a guarantee.
- **Tool logs:** every execution prints `Custom Tool Called: get_university_information { topic: ... }`, followed by the agent trace (`tool call ->` / `tool result <-`).

## 05: AI Smart Expense Assistant

`POST /expenses/chat` with `{ "prompt": "Where am I spending the most money and how much budget is left?" }`

| Tool | Input | Output |
| --- | --- | --- |
| `get_total_expenses` | `{}` | total, formatted, transaction count |
| `get_category_expenses` | `{ category }` | category total, or `found: false` with the known categories |
| `get_expense_breakdown` | `{}` | totals per category, highest first, share %, `highestCategories` |
| `get_budget_status` | `{ proposedAmount? }` | budget, spent, remaining. With `proposedAmount`: `withinBudget`, `exceedsBudgetBy` |
| `add_expense` (bonus) | `{ category, amount }` | adds to memory only when authorized |

- **Arithmetic:** all of it happens in [expenses.js](05-expense-assistant/expenses.js) using `filter`/`reduce`, and matches the reference table: total 13,500, food 2,200, shopping 5,500 (highest), remaining 6,500. An extra 8,000 exceeds the budget by 1,500.
- **Budget questions:** "Can I spend another INR 8,000?" goes through the optional `proposedAmount` argument (the extension the assignment guide suggests), so the model never subtracts.
- **Bonus `add_expense`:** the permission check is in code, not in the prompt. The request must include `"allowExpenseChanges": true`. That flag reaches the tool as LangChain runtime context, and without it the tool changes nothing and says so. Amounts must be positive and finite. Data lives in memory and resets on restart; the starter array itself is frozen and never mutated.

## 06: AI Shopping Advisor and Market Comparison Agent

`POST /shopping/chat` with `{ "prompt": "I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?" }`

| Tool | Type | Input | Responsibility |
| --- | --- | --- | --- |
| `search_product` | Custom | `{ productName }` | One product: store price, RAM, stock |
| `filter_products` | Custom | `{ category, maxPrice?, minRamGB? }` | Filter in JavaScript. `maxPrice` is inclusive, results include `inStock` |
| `check_stock` | Custom | `{ productName }` | Availability |
| `calculate_bundle_total` | Custom (bonus) | `{ items: [{ productName, quantity }], budget? }` | Combined price, stock and budget check |
| `tavily_search` | External | `{ query }` | Online prices and specifications |

- **Business rules ([catalog.js](06-shopping-advisor/catalog.js)):**
  - RAM is parsed from its string form (`"16GB"` becomes 16).
  - Products without a RAM field never satisfy a RAM filter.
  - Category aliases are accepted ("laptops" maps to laptop).
  - Name matching tries an exact match first, then a unique partial match. Several matches are reported as ambiguous.
  - Out-of-stock products are returned with `inStock: false` so the agent can disclose them.
- **System prompt ([agent.js](06-shopping-advisor/agent.js)):**
  - Says which tool backs which kind of claim: store facts come only from catalogue tools, and web search is used only for market or comparison questions.
  - Requires labelling store and online prices separately, citing only retrieved URLs, and stating that comparisons are approximate when the model or configuration does not match.
  - Never presents out-of-stock items as purchasable.

---

## Limitations

- All data is fictional and in memory. There is no database, persistent memory or real inventory.
- Search results are a small sample of the web and may be outdated or wrong. They are treated as untrusted evidence, not instructions.
- Scores and advice are AI assessments, not guarantees. A lower temperature reduces variation but does not make output deterministic.
