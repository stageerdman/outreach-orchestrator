# Core features page — copy and visual briefs

**The promise (hero):** *Every reply, every follow-up. Already written.*
**Audience:** a solo coach or salesperson whose clients write on WhatsApp
and email, and who loses leads because replies and follow-ups slip.
**The one thing to remember:** the work is done before you open the app.
You check it and press send.

The page shows **four angles of one feature**: the drafts. Each angle is
one reason the promise is true, in the order of the story the loop video
tells: the mess goes away, the reply is waiting in your voice, nobody is
forgotten, and it gets better every time you touch it.

| # | One-liner | The benefit in plain words |
|---|---|---|
| 1 | **One person. One conversation.** | WhatsApp and email, together. |
| 2 | **Sounds like you. On a good day.** | Every draft in your voice, with your facts. |
| 3 | **Nobody goes cold.** | The next follow-up is due, and already written. |
| 4 | **Say it once. It remembers.** | A short note fixes this draft and teaches the next. |

---

## Hero

**Headline:** Every reply, every follow-up. Already written.
**Subline:** Outreach drafts your WhatsApp and email messages in your
voice. You just press send.
**Visual:** the loop video (`marketing/loop-video/outreach-loop.mov`),
autoplay, muted, looping, no controls, rounded 12 px, one soft shadow. A
poster frame from S4 (the draft under Daniel's message) for reduced motion
and slow connections.

---

## 1. One person. One conversation.

**Eyebrow:** Every channel
**One-liner:** One person. One conversation.
**Description:** Your client writes on WhatsApp in the morning and replies
to your email at night. Outreach puts it all in one thread, in order, so
you always see the whole story before you answer.
**Detail line (small, muted):** WhatsApp and email today. Every new
channel joins the same thread.

**Why it's here:** it's the pain every reader knows (one client, two apps,
no single story) and the ground the drafts stand on: the AI can only write
the right reply because it read everything.

### Visual brief
- **The picture:** two worlds becoming one. On the left, two loose
  notification cards, slightly rotated (−4° and 3°), half-faded: one with
  a green WhatsApp edge (`--wa`), "Is paying in parts possible?" (Daniel
  Hart, Wed 09:12); one with a blue Mail edge, "Re: Our call on Monday"
  (Daniel Hart, Tue 18:40). On the right, the same two messages settled as
  bubbles in one clean Outreach thread, sorted by time, under a slim
  header "Daniel Hart · Thinking about it". Between them, nothing but
  space: no arrows, the eye does the work.
- **Not in it:** the rail, the list, the composer, channel tags in the
  thread (the real UI has none, which is the point).
- **Thread content (top to bottom):** client email bubble "Thanks for the
  call on Monday. I need to think about the price." (Tue 18:40); client
  WhatsApp bubble "Is paying in parts possible?" (Wed 09:12). Same bubble
  style for both.
- **Motion (optional, once, on entering view):** the two cards drift right
  and become the bubbles (700 ms, `cubic-bezier(.2,.8,.2,1)`), as in video
  shots S1→S2. Static under `prefers-reduced-motion`: show the end state
  with the faded cards still at left.

---

## 2. Sounds like you. On a good day.

**Eyebrow:** Your voice
**One-liner:** Sounds like you. On a good day.
**Description:** Outreach learns how you write from the messages you've
already sent: your greeting, your length, your warmth. It knows your offer
and the free times in your calendar. So the draft reads like you wrote it,
on a day you had time.
**Detail line (small, muted):** Change a word, or nothing. You always
press send.

**Why it's here:** "already written" only matters if you'd actually send
it. This is the moment the reader thinks *that's what I would have said*.

### Visual brief
- **The picture:** one exchange, close up. Daniel's bubble "Is paying in
  parts possible?" and under it the gray dashed draft bubble (`--draft`,
  the real one), large and readable: *"Hi Daniel, yes, you can split it
  into three monthly payments. Shall I hold your place in the January
  group while you decide? I'm free Thursday at 10 if a quick call helps."*
  Its two round buttons below it: ↑ (`--ok`) and × (`--err`).
- **One accent, one proof:** "Thursday at 10" has a soft accent underline
  (`--accent`, 2 px, 30% opacity). From it, a tiny calendar chip floats
  just outside the bubble's right edge: "Thu 10:00 · free". That's the
  only annotation; it shows the draft knows your week without a word of
  explanation.
- **Not in it:** the scenario line, the window, the list, any "AI" sparkle
  or badge. The draft should look like a message, not like a feature.
- **Size:** the bubble reads at body size on desktop (≈ 17 px text); the
  whole visual ≈ 560 × 380 px at 1×, rendered crisp at 2×.
- **Motion (optional, once):** the draft fades in whole (250 ms) after
  Daniel's bubble; the chip appears 300 ms later. Text never types out.

---

## 3. Nobody goes cold.

**Eyebrow:** Follow-ups
**One-liner:** Nobody goes cold.
**Description:** When a client goes quiet, Outreach knows what comes next
and when, from the follow-up playbook you set for each stage. On the right
day, the next message is waiting, written for that person.
**Detail line (small, muted):** One playbook per stage. Your steps, your
timing.

**Why it's here:** this is the job people hire it for. Lost leads aren't
lost to bad replies; they're lost to the follow-up nobody sent.

### Visual brief
- **The picture:** a quiet client's path, drawn as one thin vertical line
  with three steps of the "No reply" playbook, and the draft attached
  where today is.
  1. **Sent the plan** · 5 days ago · a filled dot (`--ok`), a tiny ✓.
     Under it, Tom Becker's last words, muted: "Send me the plan, I'll
     have a look."
  2. **Check in** · **due today** · a filled accent dot (`--accent`) with
     a soft ring. To its right, the gray dashed draft bubble: *"Hi Tom,
     just checking in. Did you get a chance to look at the plan I sent?"*
  3. **Last nudge** · in 7 days · a hollow dot, the line dashed after
     step 2 (the future).
- **Header above the line (small, muted):** "Tom Becker · No reply
  playbook". (Changed in review: "Not answered" and "No reply" said the
  same thing twice.)
- **Not in it:** dates on a calendar grid, the Playbooks editor, more
  than three steps.
- **Motion (optional, once):** the line draws top to bottom (600 ms), the
  "due today" ring breathes once, the draft fades in.

---

## 4. Say it once. It remembers.

**Eyebrow:** It learns
**One-liner:** Say it once. It remembers.
**Description:** Not quite right? Type a plain note, like "shorter,
warmer", and the draft is rewritten. Then Outreach learns from it, and
from every edit you make, so next time it's right from the start.
**Detail line (small, muted):** See what it learned. Undo anything.

**Why it's here:** it answers the reader's last doubt ("but what if the
drafts aren't good?") and turns it into the best part: it gets better the
more you use it.

### Visual brief
- **The picture:** three layers, top to bottom, one idea each, read in a
  second:
  1. **The note:** the composer pill (the real `#ctext` look) holding
     "shorter, warmer", the cursor right after it.
  2. **This draft, fixed:** the old draft ghosted behind at 25% opacity
     ("Hi Tom, just checking in. Did you get a chance to look at the plan
     I sent?"), the new gray dashed draft in front: *"Hey Tom 🙂 still
     keen? Happy to answer anything."*
  3. **Every draft after:** a small "What I learned" card: "From your note
     on Tom Becker" → **No-reply follow-ups: shorter and warmer.** with
     two quiet links, Show change · Undo.
- **Not in it:** the Copilot panel, arrows, a brain or sparkle icon.
- **Motion (optional, once):** the note types in calmly (≈ 12 chars/s,
  the only text that ever types: it's the user's own), the draft
  crossfades, then the learned card rises 8 px into place. (The hairline
  draw from video shot S10 was cut in review: a fourth move, no new point.)

---

## Closing: the surprise

**The picture:** the Requests list, rows sliding away one by one (90 ms
apart) until only a quiet line is left in the middle: *All caught up.*
(static: just the line, on `--bg`).
**Headline under it:** Your follow-ups, already written.
**Below, small:** the **Outreach** wordmark.

It's the video's end card, so the page closes on the same promise it
opened with, and on the feeling the user buys: an empty list, done.

---

## One visual system for every picture

- **Rebuilt, never screenshotted.** Every visual is HTML/CSS using
  `public/index.html`'s own variables (`--bg #f7f7f5`, `--panel`, `--text`,
  `--muted`, `--accent #2f5bd3`, `--wa`, `--draft`, `--ok`, `--err`),
  spacing `--s1…--s5` and radius. Crisp at any zoom. Light mode.
- **Fragments, not windows.** Each visual floats on `--bg` with one soft
  shadow and 12 px corners where a surface is needed; no window chrome, no
  rail. One focal point per picture; everything else is space.
- **Type:** the system font (SF Pro). Eyebrow 14 px Semibold, `--accent`,
  tracking +0.02 em. One-liner 56 px Semibold, −0.02 em (40 px on phone).
  Description 21 px Regular, `--text`, ≤ 34 em wide. Detail 15 px,
  `--muted`.
- **Layout:** text and visual side by side, alternating sides (1 and 3:
  text left; 2 and 4: text right), generous vertical space (≥ 160 px
  between features on desktop). On phone: eyebrow, one-liner, visual,
  description.
- **Motion:** at most one gentle move per visual, once, when it enters
  view; easing `cubic-bezier(.2,.8,.2,1)`; no bounce, no loop. All of it
  off under `prefers-reduced-motion`.
- **Cast and data:** fake only, the loop video's cast (Daniel Hart, Tom
  Becker) and messages, word for word.

## Words we never use
auto-reply · answered for you · sends for you · autopilot · AI-powered ·
omnichannel · CRM · workflow · any time-saved number.

## Cut, and why
- **The Copilot (discuss a draft with the AI).** Impressive, but it's a
  second story and needs reading time. "Say it once" covers the need with
  less.
- **You: the portrait of how you think.** Deep and true, but hard to show
  in one picture and easy to oversell. Its effect lives inside feature 2.
- **Connections, calendar as its own feature.** The calendar is shown as
  one chip in feature 2, where it earns its place; the Connections reactor
  is for people who already use the app.
- **Tasks / the call queue.** The user's own CRM logic; it needs
  explaining and a stranger won't feel it in two seconds.
- **A fifth feature.** Three to four points is what people remember. Four
  angles, one promise.
