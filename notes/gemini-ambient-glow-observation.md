# Gemini ambient glow: UI observation

Observed in the installed Gemini for macOS app on 2026-11-03. This records visible behavior from one account and one app build; it does not claim to describe every Gemini rollout or platform.

## New chat

- The ambient color occupies the broad conversation canvas to the right of the sidebar, rather than appearing as a small glow attached only to the composer.
- The brightest color sits behind and below the composer, around the suggested prompt rows. It spreads across most of the canvas and fades softly toward the top and outer edges.
- In the observed light theme, the main wash is pale blue/cyan; a faint lavender/pink tint appears higher and toward the edges. The prompt surface remains a light, nearly white rounded panel above the color.
- The centered greeting sits above the composer. Suggestions sit below it within the colored field. The effect therefore visually groups the greeting, prompt, and suggestions.
- The sidebar remains a separate pale surface; the ambient color is chiefly on the conversation side.
- Two screenshots about a second apart looked broadly similar. These still images do not establish the animation's exact speed or movement. A report of the Gemini redesign describes a colorful pulsating gradient, but this session did not measure its animation cycle.

## After submitting a prompt

- The greeting and suggested prompts disappear; the prompt becomes a right-aligned message near the top, response content appears in the conversation column, and the composer moves to the bottom.
- On a fresh chat's first submitted message, an immediate screenshot still showed the broad pale-blue ambient wash across the canvas behind the user prompt and the three-dot waiting mark. It was visible during this initial handoff/loading frame, before response text appeared.
- During a longer generation, Gemini showed a three-dot activity mark and a short task label (“Drafting rainbow formation explanation”) above/alongside the streaming answer. The new-chat wash was still faintly visible in the earliest submitted/loading frame, then was very faint or absent in the mid-stream screenshot. The completed conversation was mostly white.
- So the observed transition is: new-chat ambient field → field briefly remains as the first message is submitted and Gemini starts → field fades away as the active conversation fills in. It does not appear to remain as a strong full-canvas effect for the whole stream.
- The short greeting response completed too quickly to capture its streaming interval; the longer rainbow response supplied the mid-stream observation. This is a small number of visual samples, not a measured fade duration or proof of exact animation timing.

## Follow-up: longer first response and stronger color wash

- Repeated the test from a second fresh chat with a harder 12-coin counterfeit puzzle prompt, requesting a complete decision tree and proof under the Auto High model setting.
- Immediately after send, the conversation canvas showed a distinctly stronger blue/periwinkle color wash across nearly its full width and height, behind both the submitted prompt and Gemini's three animated waiting dots. This is a separate, more saturated *active first-response color state* from the softer empty-chat field, even though both occupy the same broad canvas.
- In the next screenshot about 1.3 seconds later, the response had started streaming. Most of the canvas had already faded toward white; a faint blue area remained near the bottom, just above and behind the composer. The response began with an “Information-Theoretic Lower Bound” section while the three-dot activity mark remained visible.
- The request completed shortly afterward. The completed conversation did not retain the strong full-canvas color.
- Visual sequence from this run: soft blue-centered empty-chat field → stronger blue/periwinkle full-canvas wash immediately after the first send, with thinking dots → quick fade toward white as answer text streams, with a residual pale blue patch near the composer → mostly white completed chat.
- The first post-send screenshot was captured immediately; the next was captured about 1.3 seconds later. Treat these as observed states, not a precise duration. We did not capture enough frames to distinguish a continuously moving gradient from a color/opacity transition between UI states.

## Gemini's own point-by-point explanation (unverified)

Asked Gemini in a separate new chat to explain the described effect point by point. It characterized the visuals as one continuous background theme whose intensity changes: a soft ambient wash while idle, stronger blue/periwinkle on prompt submission/thinking, then a fade toward neutral as text streams, sometimes leaving a residual tint near the composer. It described the color as spread behind the prompt/thinking indicator across the conversation area, rather than confined to a small indicator, and said visually it behaves like both a moving/pulsing gradient and smooth state transitions.

Gemini also guessed that a reactive state change adjusts gradient opacity/spread/scale. This implementation detail is speculation. Crucially, Gemini was given our verbal description and was not shown a screenshot or connected to UI/source inspection, so its point-by-point answer is not an independent observation. Keep the direct screenshots above as the evidence; treat Gemini's single-theme/animation interpretation as a hypothesis to verify with recorded frames if implementation fidelity matters.

## Argon synthesis and implementation decision

Selected Gemini's **4 Argon (Complex tasks)** model and asked for a visual spec strictly from the direct observations above. Argon organized the effect as four UI states: idle empty chat, submitted/thinking, streaming, and complete. Its practical recommendation was a broad canvas wash behind the conversation with a separate lower composer wash: expand/strengthen across the canvas for the first thinking phase, fade the broad layer when text starts, retain a faint blue lower patch during streaming, and return to neutral after completion. Its claims about a multi-layer architecture are design inference, not something Argon could know about Google's code.

During Argon's own long response, another screenshot showed a pale yellow-green tint over the upper/left canvas, while adjacent screenshots showed mostly blue/periwinkle or near-white. This suggests the wash may also change hue over time, beyond an opacity-only fade. The captures were not frame-synchronized to generation events, so treat hue cycling as a visual clue, not a measured sequence.

Implementation in this project now follows the observed state sequence for the first user turn: centered idle wash, stronger full-canvas submitted-thinking wash, dimmed full wash plus a lower composer remnant during streaming, then fade to neutral. The exact hue path, animation period, whether the same flare repeats on later turns, and whether Gemini uses one gradient or separate layers remain unverified.
- This was one request and one visual run; it does not establish whether a separate generation glow appears under other models, themes, or app versions.

## Phase-by-phase comparison against code and final adjustments

| Phase | Observed Gemini Evidence | Prior Sara Code (`ChatWindow.tsx` & `index.css`) | Final Adjustments Applied |
| :--- | :--- | :--- | :--- |
| **1. Idle (Fresh Chat)** | **OBSERVED:** Broad soft blue/lavender wash over conversation canvas, strongest center-low around/below composer and suggestions; sidebar separate; foreground readable. | **OBSERVED:** `.chat-canvas-ambient-wash` (`opacity: 0.52`, `blur(96px)`) + `.chat-canvas-composer-wash` (`opacity: 0.58`, `blur(80px)`). However, `@keyframes new-chat-accent-drift` animated `opacity` (`0.5` → `0.92`) and `transform` (`scale(0.94)` → `scale(1.06)`), overriding the static `.58` composer opacity and transform. | **INFERRED / UPDATED:** Positioned broad and composer radial gradients slightly lower around the centered composer (`translate3d(0, 3%, 0) scale(1)` on broad layer; `inset: 28% -8% -18%` on composer layer) and restricted `@keyframes new-chat-accent-drift` to subtle `filter` (`blur(80px–86px)` + `hue-rotate`) so declared layer opacities (`.52` / `.58`) and transforms stay exact. |
| **2. First-Turn Thinking (Post-Submit)** | **OBSERVED:** Immediately after submit, a stronger blue/periwinkle field spans nearly the full width and height of the canvas behind the top prompt and three thinking dots. | **OBSERVED:** Broad wash set `opacity: 0.88`, `transform: translate3d(0, -8%, 0) scale(1.12)`, `transition-duration: 450ms, 1200ms, 1800ms`, and `animation: chat-canvas-color-drift 18s`. Composer wash kept default `1500ms / 1800ms` transitions and `new-chat-accent-drift`. | **INFERRED / UPDATED:** Fixed three bottlenecks preventing an immediate full-canvas bloom: (1) `@keyframes chat-canvas-color-drift` previously overrode `transform` to `scale(0.98)` and dropped `filter` from `blur(96px)` to `blur(64px)` at `0%`, waiting 9s (`50%` of `18s`) to reach `scale(1.12)`; it now animates only `filter: blur(96px–102px) hue-rotate(-4deg..6deg)`. (2) Set fast entry transitions on both layers (`opacity 420ms cubic-bezier(0.16, 1, 0.3, 1)`, `transform 520ms cubic-bezier(0.16, 1, 0.3, 1)`) so both layers expand upward (`-8%` / `-10%`, `scale(1.12)` / `scale(1.08)`) within the first ~0.5s. (3) Updated `isFirstChatTurn` in `ChatWindow.tsx` to `userTurnCount <= 1` so `thinking` activates on the initial render frame even before the optimistic user message commit finishes. |
| **3. First-Turn Streaming (~1.3s later)** | **OBSERVED:** ~1.3s after submit, as answer text streams, most of the canvas fades toward white with a faint blue remnant near the bottom composer. | **OBSERVED:** Broad layer faded to `0.09` and composer layer to `0.32` over `1400ms / 1600ms`. Removing the keyframe animation on state change caused an abrupt transform/opacity jump on the composer layer. | **INFERRED / UPDATED:** With keyframe overrides removed from `opacity` and `transform`, both layers now smoothly interpolate from their `thinking` bloom into `streaming` (`opacity: 0.08` broad / `0.28` composer over `1350ms–1450ms cubic-bezier(0.25, 0.8, 0.25, 1)`), settling downward (`translate3d(0, 4%, 0)` / `translate3d(0, 8%, 0)`) to leave a soft bottom remnant. |
| **4. Completed / Settled** | **OBSERVED:** Completed conversation is mostly white. | **OBSERVED:** `ChatWindow.tsx` emitted `data-chat-ambient-state="settled"`, which had no explicit CSS selector (falling back to base `opacity: 0` and upward `scale(0.94)`), and `isThinking`/`isResponding` waited for the post-stream message save `POST` before clearing. | **INFERRED / UPDATED:** Added explicit `[data-chat-ambient-state="settled"]` and `[data-chat-ambient-state="neutral"]` CSS rules (`opacity: 0` broad, `0.04` settled composer remnant, `1600ms–1800ms ease-out`) and cleared `isThinking`/`isResponding` in `ChatWindow.tsx` as soon as `consumeChatStream` completes so the fade to white begins immediately when streaming finishes. |
| **5. Later Turns & Hue Path** | **UNKNOWN:** Unmeasured in current captures. | **OBSERVED:** Scoped to first turn (`userTurnCount <= 1`). | **UNKNOWN:** Kept first-turn scoping and gentle `hue-rotate` drift (`-4deg` to `6deg`) intact; reduced-motion (`prefers-reduced-motion: reduce`) disables drift animations cleanly. |

## Summary of exact files changed

1. `frontend/src/index.css`:
   - Decoupled `@keyframes chat-canvas-color-drift` and `@keyframes new-chat-accent-drift` from `opacity` and `transform` (keeping `blur(96px–102px)` and `blur(80px–86px)` with gentle `hue-rotate`) so CSS animations no longer override state opacities, shrink the thinking scale at `0%`, or drop blur from `96px` to `64px`.
   - Tuned `[data-chat-ambient-state="thinking"]` on both `.chat-canvas-ambient-wash` (`opacity: 0.88`, `translate3d(0, -8%, 0) scale(1.12)`) and `.chat-canvas-composer-wash` (`opacity: 0.64`, `translate3d(0, -10%, 0) scale(1.08)`) to enter in `420ms` (`opacity`) / `520ms` (`transform`) with `cubic-bezier(0.16, 1, 0.3, 1)` so the full-canvas periwinkle bloom peaks immediately after submit.
   - Tuned `[data-chat-ambient-state="streaming"]` (`opacity: 0.08` broad / `0.28` composer over `1350ms–1450ms`) and added explicit `[data-chat-ambient-state="settled"]` (`0` / `0.04` over `1600ms`) and `[data-chat-ambient-state="neutral"]` (`0` / `0`) rules.
2. `frontend/src/features/chat/components/ChatWindow.tsx`:
   - Changed `isFirstChatTurn` to `userTurnCount <= 1` so the canvas enters `data-chat-ambient-state="thinking"` on the very first frame `isThinking` turns `true`.
   - Cleared `isThinking` and `isResponding` immediately after `consumeChatStream` finishes so the canvas transitions from `streaming` to `settled` without waiting on background message-persistence network calls.
3. `notes/gemini-ambient-glow-observation.md`:
   - Recorded the phase-by-phase comparison, root-cause analysis of the animation/transition conflict, and exact code changes.
