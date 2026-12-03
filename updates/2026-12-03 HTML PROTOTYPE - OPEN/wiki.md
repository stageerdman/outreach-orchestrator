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
_to fill in_
