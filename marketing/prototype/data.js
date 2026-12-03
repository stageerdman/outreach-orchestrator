// Dummy data for the Outreach prototype: the one block to edit.
// Times are minutes before "now" (when the page opens); M(n) turns them into ISO strings.
// Everything here is invented (a coaching program and its leads); no real people.
const M = (min) => new Date(Date.now() - min * 6e4).toISOString();
const H = 60, D = 1440;
// A fixed clock time some days ago, so older messages keep believable times.
const T = (daysAgo, hm) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); const [h, m] = hm.split(':'); d.setHours(+h, +m, 0, 0); return d.toISOString(); };

const STAGE = (rank) => ({ rank, label: ['Installments', 'Thinking about it', 'No show', 'To be booked', 'Not answered', 'New lead'][rank - 1] });

const DEMO = {
  // GET /api/status
  status: { people: 'crm', email: true, whatsapp: true, smtp: true },

  // The cast. queue.group/color = the Tasks groups; history = the conversation (oldest first);
  // draft = what the AI writes for a first ✨, redo = the version after a note.
  people: [
    {
      id: 'daniel', name: 'Daniel Hart', company: '', emails: ['daniel.hart@example.com'], phones: ['+420775100201'],
      stage: STAGE(2), queue: { group: 'Follow-ups', color: 'A' }, task: { kind: 'followup', dueAt: M(3 * H), rule: 'Thinking about it: 2 days after the call' },
      history: [
        { channel: 'email', at: T(3, '16:10'), fromMe: true, subject: 'Your coaching plan', text: 'Hi Daniel,\n\nthanks for the call today. As promised, here is the plan: 12 weeks, one call a week, and a short check-in on WhatsApp between calls.\n\nThe next group starts on 12 January. Let me know what you think.\n\nBest,\nAnna' },
        { channel: 'whatsapp', at: T(2, '08:23'), fromMe: false, text: 'Hi Anna, thanks for the plan! Looks good.' },
        { channel: 'whatsapp', at: T(2, '08:26'), fromMe: false, text: 'One question: can I pay it in parts?' },
        { channel: 'email', at: T(1, '21:05'), fromMe: false, subject: 'Re: Your coaching plan', text: 'Hi Anna,\n\nI talked to my wife about it. We like it, the price is just a lot at once. Is there an option to split it?\n\nDaniel\n\nOn Mon, Anna wrote:\n> thanks for the call today. As promised, here is the plan…' },
        { channel: 'whatsapp', at: M(40), fromMe: false, text: 'Also, is there still a place in the January group?' },
      ],
      draft: { channel: 'whatsapp', templateId: 't-split', text: "Hi Daniel, yes, you can split it into three monthly payments. Shall I hold your place in the January group while you decide? I'm free Thursday at 10 if a quick call helps.", reasoning: 'He asked twice about paying in parts and about the January group.' },
      redo: { text: "Hey Daniel 🙂 yes, three monthly payments work fine. I'll keep a place in the January group for you until Friday. Want a quick call on Thursday at 10?" },
      unread: 2,
    },
    {
      id: 'tom', name: 'Tom Becker', company: 'Becker Design', emails: ['tom@beckerdesign.example'], phones: ['+420775100202'],
      stage: STAGE(5), queue: { group: 'Follow-ups', color: 'A' }, task: { kind: 'followup', dueAt: M(2 * D), rule: 'Not answered: every 3 days' },
      history: [
        { channel: 'email', at: T(8, '10:02'), fromMe: false, subject: 'Our call on Monday', text: 'Hi Anna,\n\ngreat talking to you on Monday. What would the full program cost?\n\nTom' },
        { channel: 'email', at: T(8, '15:27'), fromMe: true, subject: 'Re: Our call on Monday', text: 'Hi Tom,\n\nthe full program is 12 weeks with one call a week, and it comes to 1,200 € (or three payments of 400 €).\n\nHappy to send you the plan.\n\nAnna' },
        { channel: 'whatsapp', at: T(5, '11:40'), fromMe: true, text: "Hi Tom! It's a 12-week program with one call a week. Happy to send you the plan." },
      ],
      draft: { channel: 'email', subject: 'Re: Our call on Monday', templateId: 't-nudge', text: 'Hi Tom,\n\njust checking in. Did you get a chance to look at the plan I sent? Happy to answer anything about the price or the schedule.\n\nAnna' },
      redo: { text: 'Hey Tom 🙂 still keen? Happy to answer anything.\n\nAnna' },
      unread: 0,
    },
    {
      id: 'lukas', name: 'Lukas Weber', company: '', emails: ['lukas.weber@example.com'], phones: ['+420775100203'],
      stage: STAGE(4), queue: { group: 'To be booked', color: 'A' }, task: { kind: 'call', dueAt: M(5 * H) },
      history: [
        { channel: 'whatsapp', at: T(2, '12:15'), fromMe: true, text: 'Hi Lukas, welcome aboard! When would you like your first session?' },
        { channel: 'whatsapp', at: T(1, '18:30'), fromMe: false, text: 'Thanks! Weekdays after 5 pm work best for me.' },
      ],
      // A meeting offer (kind: 'meeting'), written freely: the app shows "Offer a meeting:" and the reasoning above it.
      draft: { kind: 'meeting', channel: 'whatsapp', templateId: null, text: 'Lukas wants his first session on a weekday after 5 pm. Offer Tuesday or Thursday at 17:00 (Google Meet, about an hour) and ask which suits him.', reasoning: 'Lukas said weekdays after 5 pm work best, so he clearly wants to book; you offer the times yourself. Tuesday and Thursday evenings are free in your calendar.' },
      redo: { text: 'Offer Lukas Tuesday at 17:00 for the first session (Google Meet, about an hour); if that does not suit, Thursday at the same time.' },
      unread: 0,
    },
    {
      id: 'adam', name: 'Adam Novak', company: '', emails: [], phones: ['+420775100204'],
      stage: STAGE(6), queue: { group: 'New leads', color: 'B' }, task: { kind: 'call', dueAt: M(90) },
      history: [
        { channel: 'whatsapp', at: T(1, '20:12'), fromMe: false, text: 'Hi, I saw your coaching program on Instagram. Can you tell me more?' },
      ],
      draft: { channel: 'whatsapp', templateId: null, text: 'Hi Adam, thanks for reaching out. Happy to tell you more about the program. Do you have 15 minutes for a call this week?', reasoning: 'A new lead who asked for more; a short call converts best.' },
      redo: { text: 'Hi Adam! Thanks for writing. In short: 12 weeks, one call a week, built around your own goals. Shall I send you the plan, or would a quick call suit you better?' },
      unread: 1,
    },
    {
      id: 'chris', name: 'Chris Moll', company: '', emails: ['chris.moll@example.com'], phones: ['+420775100205'],
      stage: STAGE(3), queue: { group: 'To be booked', color: 'A' }, task: { kind: 'confirm', dueAt: M(30) },
      history: [
        { channel: 'whatsapp', at: T(3, '09:30'), fromMe: true, text: 'Hi Chris, see you tomorrow at 18:00 for our intro call!' },
        { channel: 'whatsapp', at: T(2, '18:05'), fromMe: true, text: "Hi Chris, I'm on the call now. Did something come up?" },
        { channel: 'whatsapp', at: M(3 * H), fromMe: false, text: 'Sorry I missed it. Can we move it to next week?' },
      ],
      draft: { channel: 'whatsapp', templateId: 't-book', text: 'No worries, Chris! Next week works. Does Monday or Wednesday at 18:00 suit you better?' },
      redo: { text: 'No problem at all, Chris. How about Wednesday at 18:00? I can send a reminder that morning.' },
      unread: 1,
    },
    {
      id: 'petr', name: 'Petr Sova', company: '', emails: ['petr.sova@example.com'], phones: ['+420775100206'],
      stage: STAGE(1), queue: { group: 'Installments', color: 'A' }, task: { kind: 'splatka', dueAt: M(D) },
      history: [
        { channel: 'email', at: T(4, '14:00'), fromMe: true, subject: 'Your first installment', text: 'Hi Petr,\n\nwelcome to the January group! Here are the details for your first installment of 400 €.\n\nAnna' },
        { channel: 'whatsapp', at: T(2, '09:12'), fromMe: false, text: 'Got it, thanks! First payment is on its way.' },
      ],
      draft: { channel: 'whatsapp', templateId: null, text: 'Thanks Petr, the first payment has arrived. See you on 12 January!' },
      redo: { text: 'Hi Petr, payment received, thank you! Looking forward to our first call on 12 January.' },
      unread: 0,
    },
  ],

  // Drafts already waiting when the page opens (the others are written on ✨).
  readyDrafts: ['tom', 'lukas'],

  // GET /api/templates ({{ NAME }} and {{gender:m|f}} placeholders work as in the app)
  templates: [
    // Bodies are stored the way the app's editor saves them: one <div> per line, <div><br></div> for a blank line.
    // WhatsApp templates have no subject, so the list shows the name only (as in the app).
    { id: 't-split', name: 'Paying in parts', subject: '', bodyHtml: '<div>Hi {{ NAME }}, yes, you can split it into three monthly payments. Shall I hold your place in the next group while you decide?</div>', createdAt: M(40 * D), updatedAt: M(9 * D) },
    { id: 't-nudge', name: 'Gentle nudge', subject: 'Re: our call', bodyHtml: '<div>Hi {{ NAME }},</div><div><br></div><div>just checking in. Did you get a chance to look at the plan I sent? Happy to answer anything.</div><div><br></div><div>Anna</div>', createdAt: M(40 * D), updatedAt: M(12 * D) },
    { id: 't-book', name: 'Book the first session', subject: '', bodyHtml: '<div>Great to have you {{gender:on board|on board}}! Does {{ DAY }} at {{ TIME }} work for the first session?</div>', createdAt: M(40 * D), updatedAt: M(20 * D) },
    { id: 't-welcome', name: 'Welcome to the group', subject: 'Welcome to the January group', bodyHtml: '<div>Hi {{ NAME }},</div><div><br></div><div>welcome to the January group! Here is what happens next:</div><ul><li>a short intake form</li><li>your first call</li><li>the WhatsApp group</li></ul><div>Anna</div>', createdAt: M(40 * D), updatedAt: M(30 * D) },
  ],

  // GET /api/playbooks
  playbooks: [
    // No stages: the app lists it under "Any stage", first.
    {
      id: 'pb-universal', name: 'No reply (universal)', situation: 'no-reply', stages: [],
      goal: 'Get any reply from someone who went quiet, whatever their stage.',
      steps: [
        { id: 's1', channel: 'whatsapp', waitDays: 3, ask: 'A short, friendly check-in', why: 'Most people simply missed the last message.', templateIds: [] },
        { id: 's2', channel: 'email', waitDays: 7, ask: 'Leave the choice to them, no pressure', why: 'An easy way out often brings an honest answer.', templateIds: ['t-nudge'] },
      ],
      responses: [{ id: 'r1', when: 'They say now is not a good time', approach: 'Ask when to check back, then leave it.', templateIds: [] }],
      lessons: [],
    },
    {
      id: 'pb-thinking', name: 'Thinking it over', situation: 'conversation', stages: ['Thinking about it'],
      goal: 'Answer the open question and get a yes or a call booked.',
      steps: [
        { id: 's1', channel: 'whatsapp', waitDays: 2, ask: 'Answer their question and offer a short call', why: 'Most people decide after one more conversation.', templateIds: ['t-split'] },
        { id: 's2', channel: 'email', waitDays: 4, ask: 'Send a recap with the dates of the next group', why: 'A concrete start date helps them decide.', templateIds: ['t-welcome'] },
      ],
      responses: [
        { id: 'r1', when: 'They ask about paying in parts', approach: 'Say yes, three monthly payments, and offer to hold their place.', templateIds: ['t-split'] },
        { id: 'r2', when: 'They need to talk to their partner', approach: 'Offer a short call for both of them.', templateIds: [] },
      ],
      lessons: ['Keep it under three sentences on WhatsApp.', 'Name the start date of the next group.'],
    },
    {
      id: 'pb-noreply', name: 'No reply after the price', situation: 'no-reply', stages: ['Not answered'],
      goal: 'Get any reply, even a no.',
      steps: [
        { id: 's1', channel: 'email', waitDays: 3, ask: 'Check in on the plan, short and warm', why: 'A light nudge gets more replies than a long one.', templateIds: ['t-nudge'] },
        { id: 's2', channel: 'whatsapp', waitDays: 5, ask: 'Ask one simple yes/no question', why: 'Easy to answer from the phone.', templateIds: [] },
        { id: 's3', channel: 'any', waitDays: 10, ask: 'Close the loop kindly', why: 'A last message often brings the reply.', templateIds: [] },
      ],
      responses: [{ id: 'r1', when: 'They say it is too expensive', approach: 'Offer the three-payment option once, no pressure.', templateIds: ['t-split'] }],
      lessons: ['Shorter, warmer — from your note on Tom Becker.'],
    },
    {
      id: 'pb-book', name: 'Book the first session', situation: 'conversation', stages: ['To be booked', 'No show'],
      goal: 'A date in the calendar.',
      steps: [{ id: 's1', channel: 'whatsapp', waitDays: 1, ask: 'Offer two concrete times', why: 'Two options are easier than an open question.', templateIds: ['t-book'] }],
      responses: [],
      lessons: [],
    },
  ],
  // Which playbook step each person is on (GET /api/people/:id/history → scenario).
  scenarios: {
    daniel: { playbookId: 'pb-thinking', stepId: 's1', candidates: ['r1', 'r2'] },
    tom: { playbookId: 'pb-noreply', stepId: 's1', dueInDays: 0 },
    lukas: { playbookId: 'pb-book', stepId: 's1', dueInDays: 0 },
    chris: { playbookId: 'pb-book', stepId: 's1', dueInDays: 0 },
  },
  changes: [
    { id: 'ch1', at: M(2 * H), summary: 'Shorter, warmer follow-ups when there is no reply', undone: false, trigger: { kind: 'regenerate', personName: 'Tom Becker', note: 'shorter, warmer' },
      ops: [{ op: 'setPlaybook', id: 'pb-noreply', stepsBefore: { s1: { ask: 'Check in on the plan and repeat the main benefits' } }, reason: 'You asked for a shorter, warmer version.' }] },
    { id: 'ch2', at: M(8 * H), summary: 'Name the start date of the next group', undone: false, trigger: { kind: 'approve', personName: 'Daniel Hart' },
      ops: [{ op: 'setPlaybook', id: 'pb-thinking', stepsBefore: { s1: { ask: 'Answer their question' } }, reason: 'You added the January date to the draft.' }] },
  ],
  coachLog: [
    { id: 'run1', at: M(2 * H), trigger: 'regenerate', count: 1, summary: 'Follow-ups without a reply: shorter and warmer.', changeId: 'ch1',
      handled: [{ id: 'h1', personName: 'Tom Becker', note: 'shorter, warmer', outcome: 'changed', what: 'No reply after the price: keep it to one line.' }] },
    { id: 'run2', at: M(8 * H), trigger: 'approve', count: 2, summary: 'You add the start date of the next group.', changeId: 'ch2',
      handled: [{ id: 'h2', personName: 'Daniel Hart', edited: true, outcome: 'changed', what: 'Thinking it over: name the start date.' }, { id: 'h3', personName: 'Petr Sova', outcome: 'already' }] },
  ],

  // GET /api/personal (You)
  personal: {
    portrait: {
      identity: "I'm a warm, direct coach for people who want to get fit and stay that way. I find out what they really want and whether it matters to them now before I offer the program, and I'd rather get a clear no than chase a maybe.",
      models: [{ id: 'm1', name: 'One next step', headline: 'Every message ends with one clear next step', line: 'A question they can answer in a word, or a time for a call.', apply: 'Follow-ups and replies', limits: 'Not for a thank-you after payment.', evidence: [{ quote: "Shall I hold your place while you decide?", label: 'to Daniel Hart' }] }],
      heuristics: [{ id: 'h1', headline: 'Price questions get numbers', when: 'Someone asks what it costs', then: 'Give the full price and the three-payment option in the same message.', case: 'Tom Becker', evidence: [{ quote: 'It comes to 1,200 € (or three payments of 400 €).', label: 'to Tom Becker' }] }],
      values: [{ id: 'v1', text: 'No pressure: one gentle nudge is enough.', evidence: [{ quote: 'Did you get a chance to look at the plan I sent? Happy to answer anything.', label: 'to Tom Becker' }] }, { id: 'v2', text: 'Be concrete: dates, times, amounts.', evidence: [{ quote: 'The next group starts on 12 January.', label: 'to Daniel Hart' }, { quote: 'Here are the details for your first installment of 400 €.', label: 'to Petr Sova' }] }],
      never: [{ id: 'n1', headline: 'No discounts in writing', text: 'Prices are discussed on a call, never discounted by message.', evidence: [{ quote: 'Happy to send you the plan.', label: 'to Tom Becker' }] }],
      tensions: [{ id: 'x1', between: 'Warm vs. brief', text: 'Warm on WhatsApp, but never more than three sentences.', evidence: [{ quote: 'Hi Chris, see you tomorrow at 18:00 for our intro call!', label: 'to Chris Moll' }] }],
      conversation: [{ id: 'c1', lens: 'Opening', headline: 'First names and a smile', text: 'Hi + first name; an emoji only on WhatsApp.', evidence: [{ quote: 'Hi Lukas, welcome aboard! When would you like your first session?', label: 'to Lukas Weber' }] }],
      limits: [],
    },
    questions: [
      { id: 'q1', at: M(5 * H), status: 'open', ask: 'When someone asks about paying in parts, do you always offer three payments, or does it depend?', case: 'Daniel asked twice whether he could pay in parts. You offered three monthly payments and to hold his place in the January group.', options: ['Always three', 'It depends on the person', 'Ask me each time', 'No fixed rule, I go by feel'], why: 'You offered three payments twice this week.' },
      { id: 'q3', at: M(5 * H), status: 'open', ask: 'When someone says they need to talk to their partner first, what do you do next?', case: 'Chris said he would ask his wife before joining. You waited three days, then asked if a short call for both of them would help.', options: ['Wait for them to come back', 'Offer a call for both', 'Ask what the partner is worried about', 'No fixed rule, I go by feel'], why: 'You handled this two different ways this month.' },
      { id: 'q4', at: M(5 * H), status: 'open', ask: "When someone hasn't answered you at all, how many times do you write before you stop?", case: 'Tom has not replied to two messages since your call on Monday.', options: ['Once more, then stop', 'Twice more', 'Until they say no', 'No fixed rule, I go by feel'], why: 'Your follow-ups after silence vary from one to four.' },
      { id: 'q2', at: M(2 * D), status: 'answered', ask: 'Do you follow up on a no-show the same day?', options: ['Same day', 'Next day'], answer: { option: 'Same day', text: '', at: M(2 * D - 30) } },
    ],
    notes: [{ text: 'I never offer discounts by message.', at: M(6 * D), source: 'user' }],
    facts: [{ id: 'f1', text: 'The January group starts on 12 January.', status: 'active' }, { id: 'f2', text: 'The program costs 1,200 € or three payments of 400 €.', status: 'active' }],
  },

  // GET /api/settings
  settings: {
    // The model list and default prompts are the app's own (build.js reads them from lib/settings.js).
    model: 'sonnet', models: APP_SETTINGS.MODELS,
    // A learned guide in the same shape the app's style learning writes (sections in its order).
    styleGuide: [
      '# Style guide: Anna Novak (coach)',
      '',
      '## Summary',
      '- Writes in English, always first name, informal; short and to the point, few exclamation marks.',
      '- Replies answer the question first, then add one personal line ("Happy to send you the plan.").',
      '- Almost every message ends with one question that moves the client to the next step ("Shall I hold your place?", "Does Monday or Wednesday suit you better?").',
      '- Warm but never pushy: offers options and an easy way out ("No worries, Chris!").',
      '- Emails are short with a greeting line and "Anna" as sign-off; WhatsApp is looser, no sign-off, often no full stop at the end.',
      '- Once she has talked to a client, she never introduces herself again.',
      '',
      '## Numbers',
      '- WhatsApp (142 messages): median 19 words, 61 % end with a question, 4 % emoji, 38 % no full stop at the end.',
      '- Email (42 messages): median 54 words, 100 % start with "Hi {name}," and end with "Anna".',
      '',
      '## Addressing',
      '- First name only, on both channels ("Hi Daniel,", "Hi Tom!"); never "Dear" or the surname.',
      '',
      '## Openings and sign-offs',
      '- WhatsApp: "Hi {name}," or "Hi {name}!" in the first message of the day, none after that.',
      '- Email: "Hi {name}," on its own line; sign-off "Anna" alone, or "Best,\\nAnna" for a first email.',
      '',
      '## Never',
      '- "I hope this message finds you well", "Just circling back", "Feel free to reach out".',
      '- More than one question in a message; long paragraphs on WhatsApp.',
    ].join('\n'),
    draftPrompt: '', stylePrompt: '', coachPrompt: '', buildPrompt: '',
    defaults: {
      draftPrompt: APP_SETTINGS.DRAFT_PROMPT, stylePrompt: APP_SETTINGS.STYLE_PROMPT,
      coachPrompt: APP_SETTINGS.COACH_PROMPT, buildPrompt: APP_SETTINGS.BUILD_PROMPT,
    },
    styleLearnedAt: M(10 * D), styleCount: 184, learning: { running: false, count: 0 },
  },

  // GET /api/connections
  connections: [
    // Same names, descriptions and status wording as lib/connections.js (counts of this data).
    { id: 'crm', name: 'ResultsON', what: 'Contacts, stages and tasks', state: 'live', detail: '6 contacts', flow: 'in' },
    { id: 'whatsapp', name: 'WhatsApp', what: 'Chats, sent from your phone', state: 'live', detail: '6 chats', flow: 'both' },
    { id: 'email', name: 'Email', what: 'Inbox and sending', state: 'live', detail: '3 threads', flow: 'both' },
    { id: 'calendar', name: 'Google Calendar', what: 'Your free time and meetings with the client, for the AI (read-only)', state: 'live', detail: '8 events this week', flow: 'in' },
  ],
  // GET /api/connections/:id/log
  connLog: {
    toAI: [{ at: M(40), person: 'Daniel Hart', purpose: 'draft', text: 'The conversation with Daniel Hart (5 messages) and the playbook step.' }],
    out: [{ at: M(5 * D), person: 'Tom Becker', purpose: 'send', to: 'tom@beckerdesign.example', subject: 'Re: Our call on Monday', text: "Hi Tom! It's a 12-week program with one call a week." }],
  },
  // POST /api/connect: the canned answer of the connections assistant
  connectReply: 'In this prototype the connections are simulated. In the app I would walk you through connecting it step by step.',

  // Copilot replies (POST /api/copilot/:id): a redo is offered when the message sounds like one.
  copilotReply: {
    thinking: 'They want a different version of the draft. Keep the facts, follow the note.',
    redo: 'Done, I wrote a new version with your note. It is in the chat.',
    talk: 'Good question. Based on the conversation, the main open point is the price. I would answer that first and offer one concrete next step.',
  },
};
