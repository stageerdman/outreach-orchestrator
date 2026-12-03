// The fake backend of the prototype: an in-page server over DEMO (data.js).
// It replaces fetch('/api/…'), EventSource('/api/events') and navigator.sendBeacon,
// so the real UI (public/index.html) runs from file:// with no network.
// Nothing is saved: a reload starts fresh from DEMO.
(() => {
  const now = () => new Date().toISOString();
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const later = (ms, fn) => setTimeout(fn, ms);
  let seq = 0;
  const nid = (p) => `${p}${++seq}`;

  // ---- state
  const S = {
    people: clone(DEMO.people),
    requests: [],
    copilot: {},        // personId -> items
    templates: clone(DEMO.templates),
    playbooks: clone(DEMO.playbooks),
    scenarios: clone(DEMO.scenarios),
    changes: clone(DEMO.changes),
    coachLog: clone(DEMO.coachLog),
    personal: clone(DEMO.personal),
    settings: clone(DEMO.settings),
    connect: [],
    redoCount: {},      // personId -> how many redos so far
  };
  S.people.forEach((p) => p.history.forEach((m, i) => { m.id = `${p.id}-m${i}`; }));
  // A learned playbook change: after = the playbook as it is now, before = the same
  // playbook with the step texts listed in the op's `stepsBefore` (data.js).
  S.changes.forEach((c) => c.ops.forEach((o) => {
    if (o.op !== 'setPlaybook' || o.after) return;
    const pb = S.playbooks.find((x) => x.id === o.id);
    o.after = clone(pb);
    o.before = clone(pb);
    o.before.steps.forEach((s) => Object.assign(s, (o.stepsBefore || {})[s.id]));
  }));
  const person = (id) => S.people.find((p) => p.id === id);

  // ---- the event stream
  const streams = new Set();
  function emit(type, data = {}) {
    const ev = { type, data: JSON.stringify(data) };
    streams.forEach((es) => (es.listeners[type] || []).forEach((fn) => { try { fn(ev); } catch (e) { console.error(e); } }));
  }
  class FakeEventSource {
    constructor(url) {
      this.url = url; this.readyState = 1; this.listeners = {}; this.onopen = null; this.onerror = null;
      streams.add(this);
      later(0, () => this.onopen && this.onopen({ type: 'open' }));
    }
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
    removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] || []).filter((f) => f !== fn); }
    close() { this.readyState = 2; streams.delete(this); }
  }
  window.EventSource = FakeEventSource;
  try { navigator.sendBeacon = () => true; } catch {}

  // ---- people, chats, history
  const lastAt = (p, mine) => p.history.filter((m) => m.fromMe === mine).map((m) => m.at).sort().at(-1);
  function publicPerson(p) {
    const { history, draft, redo, unread, ...rest } = p;
    return { ...rest, lastSentAt: lastAt(p, true), lastClientAt: lastAt(p, false),
      counts: Object.fromEntries(['whatsapp', 'email'].map((c) => [c, p.history.filter((m) => m.channel === c).length])) };
  }
  function chatOf(p) {
    const last = [...p.history].sort((a, b) => a.at.localeCompare(b.at)).at(-1);
    return {
      id: p.id, name: p.name, stage: p.stage,
      channels: [...new Set(p.history.map((m) => m.channel))],
      last: last && { channel: last.channel, at: last.at, fromMe: last.fromMe, text: last.text },
      unread: p.unread || 0, marked: !!p.marked,
    };
  }
  function scenarioOf(p) {
    const s = S.scenarios[p.id];
    const pb = s && S.playbooks.find((x) => x.id === s.playbookId);
    if (!pb) return null;
    const i = pb.steps.findIndex((x) => x.id === s.stepId);
    const st = pb.steps[i];
    return {
      playbookId: pb.id, playbookName: pb.name,
      step: st ? { id: st.id, n: i + 1, of: pb.steps.length, channel: st.channel, ask: st.ask, why: st.why, waitDays: st.waitDays, dueInDays: s.dueInDays ?? 0 } : null,
      candidates: (s.candidates || []).map((rid) => pb.responses.find((r) => r.id === rid)).filter(Boolean)
        .map((r) => ({ id: r.id, playbookId: pb.id, when: r.when, approach: r.approach, templateIds: r.templateIds })),
      templateIds: st ? st.templateIds : [],
    };
  }
  function historyOf(p) {
    const reach = {};
    if (p.emails[0]) reach.email = p.emails[0];
    if (p.phones[0]) reach.whatsapp = p.phones[0];
    return { person: publicPerson(p), messages: clone(p.history), errors: {}, reach, waKnown: true, scenario: scenarioOf(p) };
  }

  // ---- drafts (requests)
  const active = (pid) => S.requests.filter((r) => r.personId === pid && ['generating', 'pending', 'failed'].includes(r.status)).at(-1);
  function newRequest(p, { templateId, redo } = {}) {
    const s = scenarioOf(p);
    const r = {
      id: nid('req'), personId: p.id, personName: p.name, kind: p.draft.kind || 'message', channel: p.draft.channel, status: 'generating',
      subject: '', text: '', aiText: '', aiSubject: '', reasoning: '',
      templateId: templateId ?? p.draft.templateId ?? null, playbookId: s?.playbookId || null, stepId: s?.step?.id || null,
      createdAt: now(), updatedAt: now(),
    };
    S.requests.push(r);
    // The fake AI: a draft after ~1.5 s; a redo alternates the two versions in data.js.
    later(1500, () => {
      if (r.status !== 'generating') return;
      const n = redo ? (S.redoCount[p.id] = (S.redoCount[p.id] || 0) + 1) : 0;
      const text = n % 2 ? p.redo.text : p.draft.text;
      Object.assign(r, {
        status: 'pending', text, aiText: text, subject: p.draft.subject || '', aiSubject: p.draft.subject || '',
        reasoning: p.draft.reasoning || '', updatedAt: now(),
      });
      emit('requests');
    });
    return r;
  }
  function send(r, body) {
    const p = person(r.personId);
    if (typeof body.text === 'string') r.text = body.text;
    if (typeof body.subject === 'string') r.subject = body.subject;
    Object.assign(r, { status: 'sent', updatedAt: now() });
    const msg = { id: nid(`${p.id}-s`), channel: r.channel, at: r.updatedAt, fromMe: true, text: r.text, ...(r.channel === 'email' && { subject: r.subject }) };
    // A meeting offer is only marked done (nothing is sent). Email shows up at once;
    // WhatsApp a moment later, as when the chat syncs back.
    if (r.kind !== 'meeting') later(r.channel === 'email' ? 300 : 2500, () => { p.history.push(msg); p.unread = 0; emit('messages', { ids: [p.id] }); });
    // Follow-up: the playbook moves on to its next step, due after its wait.
    const s = S.scenarios[p.id], pb = s && S.playbooks.find((x) => x.id === s.playbookId);
    if (pb) {
      const i = pb.steps.findIndex((x) => x.id === s.stepId), next = pb.steps[i + 1];
      if (next) { s.stepId = next.id; s.dueInDays = next.waitDays; s.candidates = []; }
      else delete S.scenarios[p.id];
      p.task = { ...p.task, kind: 'followup', dueAt: new Date(Date.now() + (next?.waitDays || 3) * 864e5).toISOString(), rule: next ? `${pb.name}: step ${i + 2} in ${next.waitDays} days` : p.task.rule };
    }
    return r;
  }
  // A few drafts are already waiting when the page opens.
  (DEMO.readyDrafts || []).forEach((pid) => {
    const p = person(pid), r = newRequest(p);
    Object.assign(r, { status: 'pending', text: p.draft.text, aiText: p.draft.text, subject: p.draft.subject || '', aiSubject: p.draft.subject || '', reasoning: p.draft.reasoning || '', createdAt: M(20), updatedAt: M(20) });
  });

  // ---- copilot
  const REDO = /\b(redo|rewrite|again|another|shorter|longer|warmer|friendlier|softer|formal|casual|version|change|mention|add|remove|emoji|draft)\b/i;
  function copilotSay(p, text) {
    const items = (S.copilot[p.id] ||= []);
    const user = { id: nid('cp'), at: now(), kind: 'user', text };
    items.push(user);
    const id = nid('turn'), isRedo = REDO.test(text);
    const { thinking } = DEMO.copilotReply, reply = isRedo ? DEMO.copilotReply.redo : DEMO.copilotReply.talk;
    later(300, () => emit('copilot', { personId: p.id, id, running: true, thinking }));
    later(1300, () => emit('copilot', { personId: p.id, id, running: true, thinking, reply }));
    later(2300, () => {
      if (isRedo) {
        const old = active(p.id);
        if (old) old.status = 'regenerated';
        const r = newRequest(p, { redo: true });
        const act = { id: nid('cp'), at: now(), kind: 'action', ok: true, type: 'draft', requestId: r.id, text: 'New draft' };
        items.push(act);
        emit('copilot', { personId: p.id, item: act, running: true, id });
        emit('requests');
      }
      const ai = { id: nid('cp'), at: now(), kind: 'ai', text: reply, thinking };
      items.push(ai);
      emit('copilot', { personId: p.id, item: ai, running: false });
    });
    return { items: clone(items) };
  }

  // ---- You
  function mind() {
    const P = S.personal;
    return {
      portrait: P.portrait, builtAt: M(3 * D), building: false, step: null, error: null,
      basis: { hard: { used: 40 }, replies: { used: 120 }, quiet: { used: 30 }, decisions: { used: 55 } },
      notes: P.notes, questions: P.questions,
      // The blind test and its earlier runs: the app draws them as "Does it help?".
      validation: { with: 71, without: 58, n: 40, at: M(3 * D) },
      scores: [{ with: 64, without: 57 }, { with: 68, without: 59 }, { with: 71, without: 58 }],
    };
  }

  // ---- playbooks
  const coach = () => ({ learning: false, running: false, building: false, log: S.coachLog });

  // ---- routes
  const routes = [];
  const on = (method, pattern, fn) => routes.push({ method, re: new RegExp(`^${pattern.replace(/:\w+/g, '([^/]+)')}$`), fn });

  on('GET', '/api/status', () => DEMO.status);
  on('GET', '/api/refresh', () => ({ running: false, at: M(2), errors: {} }));
  on('POST', '/api/refresh', () => { later(800, () => emit('snapshot')); return { running: false, at: now(), errors: {} }; });
  on('POST', '/api/restart', () => ({}));

  on('GET', '/api/people', () => S.people.map(publicPerson));
  on('GET', '/api/people/:id/history', (b, id) => historyOf(person(id)));
  on('GET', '/api/chats', () => S.people.map(chatOf).sort((a, b) => (b.last?.at || '').localeCompare(a.last?.at || '')));
  on('POST', '/api/chats/:id/read', (b, id) => { person(id).unread = 0; person(id).marked = false; return {}; });
  on('POST', '/api/chats/:id/unread', (b, id) => { const p = person(id); p.unread = Math.max(1, p.unread || 0); p.marked = true; return {}; });

  on('GET', '/api/requests', () => S.requests);
  on('POST', '/api/requests', (b) => (b.personIds || []).map(person).filter(Boolean).map((p) => {
    const old = active(p.id);
    if (old) old.status = 'regenerated';
    return newRequest(p, { templateId: b.templateId, redo: !!old }); // a first draft (✨, a branch, a template) uses the main text
  }));
  on('PUT', '/api/requests/:id', (b, id) => {
    const r = S.requests.find((x) => x.id === id);
    if (typeof b.text === 'string') r.text = b.text;
    if (typeof b.subject === 'string') r.subject = b.subject;
    r.updatedAt = now();
    return r;
  });
  on('POST', '/api/requests/:id/regenerate', (b, id) => {
    const r = S.requests.find((x) => x.id === id);
    r.status = 'regenerated';
    return newRequest(person(r.personId), { templateId: r.templateId, redo: true });
  });
  on('POST', '/api/requests/:id/send', (b, id) => send(S.requests.find((x) => x.id === id), b));
  on('POST', '/api/requests/:id/cancel', (b, id) => { const r = S.requests.find((x) => x.id === id); r.status = 'cancelled'; r.updatedAt = now(); return r; });

  on('GET', '/api/copilot/:id', (b, id) => ({ items: clone(S.copilot[id] || []), running: false }));
  on('POST', '/api/copilot/:id', (b, id) => copilotSay(person(id), String(b.text || '')));
  on('POST', '/api/copilot/:id/stop', () => ({}));

  on('GET', '/api/settings', () => S.settings);
  on('PUT', '/api/settings', (b) => Object.assign(S.settings, b));
  on('GET', '/api/settings/learn', () => S.settings.learning);
  on('POST', '/api/settings/learn', () => {
    S.settings.learning = { running: true, count: 0 };
    later(2500, () => { S.settings.learning = { running: false, count: 0 }; S.settings.styleLearnedAt = now(); });
    return S.settings.learning;
  });

  // fidelity: drafts sent unedited per week (newest first), shown under "Does it help?".
  const week = (n) => { const d = new Date(Date.now() - n * 7 * 864e5); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
  on('GET', '/api/personal', () => ({ mind: mind(), facts: S.personal.facts, fidelity: [{ week: week(0), decided: 14, asIs: 9 }, { week: week(1), decided: 21, asIs: 11 }] }));
  on('POST', '/api/mind/questions/:id/(answer|skip)', (b, id, what) => {
    const q = S.personal.questions.find((x) => x.id === id);
    Object.assign(q, { status: what === 'skip' ? 'skipped' : 'answered', ...(what === 'skip' ? { closedAt: now() } : { answer: { option: b.option || '', text: b.text || '', at: now() } }) });
    return mind();
  });
  on('POST', '/api/mind/notes', (b) => { S.personal.notes.push({ text: b.text, at: now(), source: 'user' }); later(200, () => emit('personal')); return {}; });
  on('DELETE', '/api/mind/notes/:id', () => ({}));
  on('POST', '/api/mind/build', () => mind());
  on('POST', '/api/rules', (b) => { const f = { id: nid('f'), text: b.text, status: 'active' }; S.personal.facts.push(f); later(200, () => emit('personal')); return { ops: [{ id: f.id }] }; });
  on('PUT', '/api/rules/:id', (b, id) => { Object.assign(S.personal.facts.find((f) => f.id === id) || {}, b); later(200, () => emit('personal')); return { ops: [{ id }] }; });
  on('DELETE', '/api/rules/:id', (b, id) => { S.personal.facts = S.personal.facts.filter((f) => f.id !== id); later(200, () => emit('personal')); return { ops: [{ id }] }; });

  on('GET', '/api/templates', () => S.templates);
  on('POST', '/api/templates', (b) => { const t = { id: nid('t'), name: b.name || 'Untitled', subject: b.subject || '', bodyHtml: b.bodyHtml || '', updatedAt: now() }; S.templates.push(t); return t; });
  on('PUT', '/api/templates/:id', (b, id) => { const t = S.templates.find((x) => x.id === id); Object.assign(t, b, { updatedAt: now() }); return { updatedAt: t.updatedAt }; });
  on('DELETE', '/api/templates/:id', (b, id) => { S.templates = S.templates.filter((x) => x.id !== id); return {}; });

  on('GET', '/api/playbooks', () => ({ playbooks: S.playbooks, changes: S.changes, coach: coach() }));
  on('POST', '/api/playbooks/build', () => coach());
  on('POST', '/api/playbooks/changes/:id/undo', (b, id) => { const c = S.changes.find((x) => x.id === id); c.undone = true; return c; });
  on('POST', '/api/playbooks/learnlog/:run/:entry/general', () => coach());
  on('PUT', '/api/playbooks/:id', (b, id) => { const i = S.playbooks.findIndex((x) => x.id === id); if (i < 0) S.playbooks.push(b); else S.playbooks[i] = b; return {}; });
  on('DELETE', '/api/playbooks/:id', (b, id) => { S.playbooks = S.playbooks.filter((x) => x.id !== id); return {}; });

  on('GET', '/api/connections', () => DEMO.connections);
  on('GET', '/api/connections/:id/log', () => DEMO.connLog);
  on('GET', '/api/connect', () => ({ items: S.connect, running: false }));
  on('POST', '/api/connect', (b) => {
    S.connect.push({ id: nid('x'), at: now(), kind: 'user', text: b.text }, { id: nid('x'), at: now(), kind: 'ai', text: DEMO.connectReply });
    return { items: S.connect, running: false };
  });
  on('POST', '/api/connect/stop', () => ({}));
  on('POST', '/api/connect/reset', () => { S.connect = []; return { items: [], running: false }; });
  on('POST', '/api/connect/secret', () => ({}));

  // ---- fetch
  const json = (x, status = 200) => new Response(JSON.stringify(x ?? {}), { status, headers: { 'Content-Type': 'application/json' } });
  const realFetch = window.fetch;
  window.fetch = async (input, opts = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    const path = url.replace(/^[a-z]+:\/\/[^/]*/i, '').split('?')[0];
    if (!path.startsWith('/api/')) return realFetch ? realFetch(input, opts) : json({ error: 'Offline' }, 404);
    const method = (opts.method || 'GET').toUpperCase();
    let body = {};
    try { body = opts.body ? JSON.parse(opts.body) : {}; } catch {}
    await new Promise((r) => setTimeout(r, 60)); // a little latency, like a real server
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = path.match(r.re);
      if (!m) continue;
      try { return json(clone(r.fn(body, ...m.slice(1).map(decodeURIComponent)))); }
      catch (e) { console.warn('[prototype]', method, path, e); return json({ error: 'Something went wrong in the prototype' }, 500); }
    }
    console.warn('[prototype] not simulated:', method, path);
    return json({ error: 'Not in the prototype' }, 404);
  };
})();
