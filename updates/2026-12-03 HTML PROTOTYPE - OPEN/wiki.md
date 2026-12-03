# HTML prototype — wiki

## Decisions
- Real `public/index.html` + a fake backend injected by a build script, rather
  than a hand-made copy: identical look, survives UI changes (rebuild).
- Dummy data only (the loop video's cast). The worktree's `.env` points at
  real sources, so the real server is never run to capture data.
- Inline `<script type="module">` works from file:// (only external module
  imports are blocked there), so the module stays a module; its imports of
  `/resolve.js` and `/sent.js` are replaced by the inlined code.

## API map (phase 1)
From reading public/index.html lines 682–2421 (what the UI actually reads).
`api()` = fetch + res.json(); non-ok → throws body.error.

- **GET /api/people** → `[person]`: `{id, name, company?, emails:[], phones:[] ("+420…"),
  stage:{rank 1-6, label}, queue:{group, color:'A'|'B', meetingAt?}, task:{kind call|followup|confirm|splatka, dueAt, rule?},
  lastSentAt?, lastClientAt?, counts:{}}`. Tasks view groups by `queue.group` in server order.
- **GET /api/chats** → `[{id, name, stage:{rank,label}, channels:[], last:{channel, at, fromMe, text}, unread, marked?}]` newest first.
  POST /api/chats/:id/read | /unread → `{}`.
- **GET /api/people/:id/history** → `{person, messages:[{id, channel email|whatsapp, at, fromMe, text, subject?, from?}],
  errors:{}, reach:{email?,whatsapp?} (non-empty or ✨ is disabled), waKnown, scenario}`.
  scenario: null | `{playbookId, playbookName, step:{id,n,of,channel,ask,why,waitDays,dueInDays}|null,
  candidates:[{id,playbookId,when,approach,templateIds}], templateIds:[]}`.
- **GET /api/requests** → `[req]`: `{id, personId, personName, kind 'message'|'meeting', channel, status
  generating|pending|sent|cancelled|regenerated|failed|done, subject, text, aiText, aiSubject, reasoning,
  templateId, playbookId, stepId, scenario?, error?, createdAt, updatedAt}`. activeReq = last open (generating|pending|failed).
  POST /api/requests `{personIds, instruction?, templateId?}` → `[req]` (each with personName).
  POST /api/requests/:id/regenerate `{note}` → new req (old → 'regenerated'); /send `{text?,subject?}`; /cancel `{note}`.
  PUT /api/requests/:id `{text, subject}`. After each action UI reloads GET /api/requests; SSE `requests` triggers reload.
  Sent reqs show in the thread as "sent from app"/"opened in WhatsApp" (inHistory from sent.js).
- **GET /api/copilot/:id** → `{items:[{id, at, kind user|ai|action|error, text, thinking?, ok?, type? 'draft', requestId?, changeId?}], running}`.
  POST `{text}` → `{items}` (then SSE `copilot` {personId, item?, running, id?, thinking?, reply?}). POST /stop.
- **GET /api/refresh** → `{running:false, at, errors:{}, stage?}`; POST same. **GET /api/status** → sources `{people:'crm', email:true, whatsapp:true, smtp:true}`.
- **GET /api/settings** → `{model, models:[], styleGuide, draftPrompt, stylePrompt, coachPrompt, buildPrompt, defaults:{same keys}, styleLearnedAt, styleCount, learning:{running,count,error?}}`; PUT returns settings; GET/POST /api/settings/learn → learning.
- **GET /api/personal** → `{mind:{portrait|null, builtAt, building, step, error, basis:{hard:{used},replies,quiet,decisions}, notes:[{text,at,source}], questions:[{id,at,status open|answered|skipped,ask,case?,options:[],why?,answer?,closedAt?}], validation?:{with,without,n,at}, scores:[]}, facts:[{id,text,status}], fidelity:[{week,asIs,decided}]}`.
  portrait: `{identity, models:[{id,name,headline,line,apply,limits,evidence:[{quote,label}]}], heuristics:[{id,headline,when,then,case}], values:[{id,text}], never:[{id,headline,text}], tensions:[{id,between,text}], conversation:[{id,lens,headline,text,thin?}], limits:[]}`.
  POST /api/mind/notes `{text}`, /api/mind/questions/:id/answer|skip → mind, /api/mind/build → mind, /api/rules (POST/PUT/DELETE) → `{ops:[{id}]}`.
- **GET /api/templates** → `[{id, name, subject, bodyHtml, updatedAt, …}]` (read index.html ~2421–2720 for the rest). tplById used by scenario.
- **GET /api/playbooks** → `{playbooks:[{id,name,steps:[{id,…}],responses:[{id,when,…}]}], changes:[{id,undone,ops,summary}], coach, …}` (read ~2720–3190).
- **GET /api/connections**, **/api/connect** `{items, running}`, /api/connections/:id/log (read ~3190–3500).
- SSE events: snapshot, messages{ids}, requests, personal, connect, copilot, playbooks, connlog.
- navigator.sendBeacon('/api/client-error') — stub it.
