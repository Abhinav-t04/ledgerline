# Motion and interaction (v1.2)

Astra Flow rule: smooth beats flashy. Every effect animates only `transform` and `opacity` (GPU-composited), uses Kern's motion tokens, and switches off when the OS asks for reduced motion (`MotionConfig reducedMotion="user"` plus CSS media queries).

| Token | Value | Used for |
| --- | --- | --- |
| fast | 120 ms | hovers, palette highlight |
| base | 200 ms | toggles, sliding indicators |
| slow | 320 ms | page enter, toasts, drawers |
| page | 480 ms | theme reveal |
| ease-standard | cubic-bezier(0.2, 0, 0, 1) | most transitions |
| ease-enter | cubic-bezier(0, 0, 0, 1) | things arriving |

| Interaction | Where | Why it earns its place |
| --- | --- | --- |
| Hero flow: sources → ledger → answers | Empty state | Explains the product in one look; particles loop, static under reduced motion |
| Rolling numbers (`Ticker`) | KPI tiles, India panel, backtest race | Shows *that* a number changed and by how much when switching method, currency or year; writes text directly, no re-render per frame; screen readers get the final value only |
| Lot-flow diagram | Sale drawer | Makes the cost-basis method visible: ribbon width = units, colour + sign = gain or loss |
| Backtest race (play, pause, scrub) | Backtest | Lets people *watch* DCA catch up as prices fall; axes fixed so lines grow across a stable frame |
| Command palette (Ctrl/Cmd+K) | Everywhere | Keyboard speed; combobox/listbox roles, focus kept inside, focus restored on close |
| Toasts with Undo | Imports, removals, clears, price fills | Replaces confirm dialogs with reversible actions |
| Sliding indicators | Nav, segmented controls, palette | Shared layout animation shows where you moved |
| Skeletons | Prices loading, sparklines | Holds layout steady while data arrives |
| Circular theme reveal | Theme button | View Transitions API; instant fallback |
| Sparklines | Holdings | 90-day trend at a glance, arrow + % so colour isn't the only cue |

Tested: Playwright covers the palette, toast Undo, lot-flow render and backtest playback.
