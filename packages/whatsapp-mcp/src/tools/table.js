// The tools both faces expose (MCP tools/list and POST /v1/tools/:name).
// Each maps validated arguments onto one service operation.
const CHAT = { type: 'string', description: 'A phone number (+420777123456) or a group (group:Name or its id ending @g.us)' };
const LIMIT = { type: 'integer', description: 'How many to return (max 500)' };
const WHEN = { type: ['string', 'integer'], description: 'ISO date or milliseconds since 1970' };

const DISAPPEARING = 'Each chat carries `disappearing`: state on/off/unknown (unknown = not seen since connecting; it may be on), timer (24h/7d/90d), changedBy, changedAt.';

const schema = (properties = {}, required = []) => ({ type: 'object', properties, required, additionalProperties: false });

export const TOOLS = [
  {
    name: 'whatsapp_status',
    description: 'Connection state (logged_out, waiting_for_qr, connecting, open, closed), own number, history sync progress and send settings.',
    inputSchema: schema(),
    run: (s) => s.status(),
  },
  {
    name: 'whatsapp_login',
    description: 'Link this WhatsApp account. method "qr" returns a QR to scan in WhatsApp > Linked devices; method "code" returns a pairing code for the given phone number. Returns state "open" if already logged in.',
    inputSchema: schema({ method: { type: 'string', enum: ['qr', 'code'] }, phone: { type: 'string', description: 'Needed for method "code"' } }),
    run: (s, scope, a) => s.login(scope, a),
  },
  {
    name: 'whatsapp_logout',
    description: 'Unlink this device from WhatsApp and delete the saved session. Log in again with whatsapp_login.',
    inputSchema: schema(),
    run: (s) => s.logout(),
  },
  {
    name: 'whatsapp_scope',
    description: 'The numbers and groups this session declared, the config allow/deny lists, and send settings.',
    inputSchema: schema(),
    run: (s, scope) => s.scope(scope),
  },
  {
    name: 'whatsapp_check_numbers',
    description: 'Check which phone numbers have WhatsApp.',
    inputSchema: schema({ phones: { type: 'array', items: { type: 'string' } } }, ['phones']),
    run: (s, scope, a) => s.checkNumbers(scope, a),
  },
  {
    name: 'whatsapp_list_chats',
    description: `Chats in this session's scope, newest first. ${DISAPPEARING}`,
    inputSchema: schema({ limit: LIMIT }),
    run: (s, scope, a) => s.listChats(scope, a),
  },
  {
    name: 'whatsapp_get_messages',
    description: 'Messages of one chat, oldest first: the newest `limit` (default 50) within the optional before/after window. Returns the chat with its `disappearing` setting, and a `warning` when messages in it vanish.',
    inputSchema: schema({ chat: CHAT, limit: LIMIT, before: WHEN, after: WHEN }, ['chat']),
    run: (s, scope, a) => s.getMessages(scope, a),
  },
  {
    name: 'whatsapp_search_messages',
    description: 'Find messages containing a text, newest first, in one chat or in every chat in scope.',
    inputSchema: schema({ query: { type: 'string' }, chat: CHAT, limit: LIMIT }, ['query']),
    run: (s, scope, a) => s.searchMessages(scope, a),
  },
  {
    name: 'whatsapp_list_groups',
    description: `Groups in this session's scope with their participants. ${DISAPPEARING}`,
    inputSchema: schema(),
    run: (s, scope) => s.listGroups(scope),
  },
  {
    name: 'whatsapp_get_group',
    description: 'One group with its current participants and its `disappearing` setting.',
    inputSchema: schema({ group: { type: 'string', description: 'Group name or id' } }, ['group']),
    run: (s, scope, a) => s.getGroup(scope, a),
  },
  {
    name: 'whatsapp_send_message',
    description: 'Send a text message (only if sending is enabled in the config; rate-limited). In a chat with disappearing messages on, it is sent with the chat\'s timer and the result has a `warning`.',
    inputSchema: schema({ to: CHAT, text: { type: 'string' }, reply_to: { type: 'string', description: 'Id of a message in this chat to quote' } }, ['to', 'text']),
    run: (s, scope, a) => s.sendMessage(scope, { to: a.to, text: a.text, replyTo: a.reply_to }),
  },
  {
    name: 'whatsapp_request_older_history',
    description: 'Ask the phone for up to 50 messages older than the oldest stored one in a chat. They arrive a few seconds later; read them with whatsapp_get_messages.',
    inputSchema: schema({ chat: CHAT, count: { type: 'integer', description: '1 to 50' } }, ['chat']),
    run: (s, scope, a) => s.requestOlderHistory(scope, a),
  },
  {
    name: 'whatsapp_compose_link',
    description: 'A wa.me link that opens WhatsApp with the text filled in, for a person to review and send. Works with sending disabled.',
    inputSchema: schema({ phone: { type: 'string' }, text: { type: 'string' } }, ['phone']),
    run: (s, scope, a) => s.composeLink(scope, a),
  },
];

// The public part of a tool (what clients see).
export const describeTool = ({ name, description, inputSchema }) => ({ name, description, inputSchema });
