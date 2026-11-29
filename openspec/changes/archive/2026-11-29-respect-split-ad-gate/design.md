# Design

## Context

Observed on 2026-11-29 in desktop Chrome, on the live site with the extension installed, signed in with a subscriber account, plus the site's own scripts (chunks `3503-*.js`, `2654-*.js`, `1771-*.js`, `4371.*.js`, read from `akamai.sscdn.co/ccn/_next/static/chunks/`). See proposal.md for why this matters.

**The gate.** The "Dividir em colunas" menu opens freely and shows the three radios and the steppers as before. The gate sits behind the pick: choosing "Dividir na tela normal" or "Dividir em tela cheia" runs the site's check, in this order:

1. the account is a subscriber (`isSponsor`, React state), or the 24-hour pass is active (cookie `cifraclub:fullscreen-rewarded-unlock=true`) → the split is applied;
2. Google Funding Choices reports an ad blocker → the site's own interstitial (`view_modal:tela_cheia_adblock`);
3. signed in → the ad prompt;
4. signed out → the site's sign-in dialog.

When the gate answers, nothing changes on the song: the radio stays on "Não dividir", the steppers stay disabled, the menu stays open, and `.mainContainer` gets no `data-fullscreen`. "Não dividir" is never gated.

**The ad prompt** renders into `#modal-root` (a sibling of `#chord-tools-root` and `#chord-modal-root`; `content.css` never hides it):

```
#modal-root.modalRoot > .portal > .modalContainer[data-visible="true"][data-centralized="true"][aria-modal="true"]
  > .modalContent
    > button[title="Fechar"]                       (close; overlay click and Esc also close)
    > .dialog.existentSubscriptionDialog
      > illustration (aria-hidden), h2 "Assista um anúncio rápido e ative agora, de graça."
      > button "Ativar de graça — ver 1 anúncio"     (plays a rewarded video ad)
      > a[href="/pagamento/"] "Usar sempre, sem anúncios"   (query: ?product=pro&plan=anual)
```

It is code-loaded on first use (chunk `9125.*.js`), so it appears ~100–500 ms after the pick. Watching the ad to the end sets the pass cookie for 24 hours (`expires: Date.now() + 864e5`, written with js-cookie, so host-only: a pass on www.cifraclub.com.br does not unlock www.cifraclub.com) and then applies the split. The sign-in dialog of step 4 was not captured live (the only Chrome profile available is signed in); `test/fake-site.js` stands it in with a generic `[aria-modal]` dialog in `#modal-root`.

**Why a subscriber saw the prompt.** `isSponsor` starts `false` and is set only when the site's subscription request answers. That request is scheduled with `requestIdleCallback(…, { timeout: 1500 })` after the page mounts. The extension picks the split as soon as it can (D5 of `remember-column-split`), so on a full page load it often picks before the site knows the user is a subscriber. Measured from navigation start, with the resource timing of the menu chunk (first time the menu opens), the prompt chunk (prompt shown) and `/v4/sponsor` (subscription known):

| Load | Menu opened | Prompt | `/v4/sponsor` answered | Prompt shown |
|---|---|---|---|---|
| cifraclub.com.br `/djavan/samurai/` | 1833 ms | 2380 ms | 2626 ms | yes |
| cifraclub.com.br `/tribalistas/velha-infancia/` | 1636 ms | 1904 ms | 1954 ms | yes |
| cifraclub.com `/titas/epitafio/` | 1767 ms | 2440 ms | 3150 ms | yes |
| cifraclub.com.br `/toquinho/aquarela/` | 1728 ms | none | 2474 ms | no (pick lost before hydration) |

In each prompted case a later retry (after `/v4/sponsor`) did apply the split, so the song ended up split *behind* the prompt. An in-site song change (link click) never showed the prompt: the subscription is known by then.

**Site flags readable from the page.**
- `html[data-sponsor]`: an inline `<head>` script sets it before the app runs, from the `isSponsor` and `jwt` cookies, and the site's CSS uses it to hide ad slots. When the subscription request answers, the site calls `setAttribute("data-sponsor", "")` again (or removes it). A `MutationObserver` with `attributeFilter: ["data-sponsor"]` sees that call even when the value does not change, which marks the moment the site knows.
- `document.cookie` contains `cifraclub:fullscreen-rewarded-unlock=true` while the pass is active (not `HttpOnly`).

**Other changes seen, not acted on here.**
- The column steppers now step through fixed values: height 50 → 80 → 100 %, width 80 → 90 → 100 % (`test/fake-site.js` still steps height by 20 from 40, width by 10 from 50).
- The list bar's previous/next buttons now save the split in `sessionStorage["cifraclub:fullscreen-navigation"]` and the next song restores it on mount, without running the gate.

## Goals / Non-Goals

**Goals:**
- The extension never causes the site's ad or sign-in prompt.
- A subscriber, or a user with an active pass, gets the remembered split on every song as before.
- Everything testable in jsdom against the captured markup.

**Non-Goals:**
- Any way around the gate: skipping, faking or hiding the ad, setting the pass cookie, our own CSS columns, replaying the list bar's `sessionStorage` entry. The site decides who gets the split.
- A message on the song page. The popup carries the explanation; an on-page hint can be its own change if users miss it.
- Closing the prompt when the extension caused it anyway (D4).
- Updating the steppers' values and using the site's list-bar memory (follow-ups).

## Decisions

### D1. Decide before touching the menu
`site.js` gains `splitAccess(doc)`: `"pass"` when the pass cookie is present, `"subscriber"` when `html[data-sponsor]` is present, otherwise `"locked"`. The controller's check treats `"locked"` like "nothing to apply": no menu, no hiding, the song as the site renders it. The pass is read on every check, so its expiry is noticed on the next song.
- *Alternative: pick, then detect the prompt and stop.* Rejected as the main mechanism: the prompt would show once per page load for every free user.
- *Alternative: ask the site's API whether the user is a subscriber.* Rejected: it would call the site's private API and handle account data.
- *Privacy.* The extension reads these two flags on the page only to decide whether to act; it never stores or sends them. AGENTS.md and the README's privacy text say so (they currently say the extension "never reads account data").

### D2. Wait for the site's subscription check on a full page load
For `"subscriber"`, the controller applies only once the site has confirmed: a `data-sponsor` attribute mutation on `<html>` seen since the controller started, then one more rendered frame (React applies `isSponsor` in the same task). Until then nothing is hidden: on a full load the song is already on screen, and blanking the chords for up to 1.5 s (table above) is worse than one switch to columns. Once confirmed, the document stays confirmed, so in-site song changes keep the no-jump path of `remember-column-split` D15.
- If no confirmation arrives within `subscriberCheckMs` (6 s) from navigation start (`performance.now()`), the controller treats the check as settled and applies: either it started after the confirmation, or the site's request failed. D4 bounds the cost of being wrong to one prompt.
- A `data-sponsor` that appears later (first visit after signing in) schedules a check.
- *Alternative: a fixed delay.* Rejected: the subscription answered between 1.9 and 3.2 s in four loads; any fixed delay is either slow or racy.

### D3. "Dividir em tela cheia" and "Não dividir"
A remembered "Dividir em tela cheia" is applied as "Dividir na tela normal" (unchanged), which the site gates the same way. "Não dividir" is never applied by the extension and never gated.

### D4. Stop after a prompt
`applySplit` returns a new result `"gated"` when, after its pick, the split is not applied and an `[aria-modal]` element appears in `#modal-root`. It waits for either outcome within the existing `menuTimeoutMs`. The controller then:
- stops applying on this document (no retries; the five-attempt loop is what produced repeated prompts), until `splitAccess` reports `"pass"` (the user watched the ad);
- reveals the song as the site renders it, and closes the menu as today;
- leaves the prompt alone.
- *Alternative: close the prompt with its "Fechar" button, since the user did not ask for it.* Rejected for now: the prompt is the site's monetised UI, and clicking it away is acting on the site's ad rather than its settings.

### D5. Notice only for a split that shows
`learn.js` keeps remembering the pick on its trusted `click` (it is the user's choice). The controller's "Colunas salvas em todas as cifras." notice for a split other than "Não dividir" waits until `isSplitApplied` is true, up to `noticeConfirmMs` (1 s); if the site shows its prompt instead, no notice. "Não dividir" and size notices are unchanged.

### D6. The popup asks the tab
The content script answers a runtime message `{ type: "cbu:split-status" }` with `"held-back"` (a split is remembered, the extension is on, and access is `"locked"` or the document is gated), `"applied"`, or `"idle"`. The popup sends it to the active tab (`chrome.tabs.query({ active: true, currentWindow: true })` returns the tab id without the `tabs` permission) and shows the explanation only for `"held-back"`; no answer (not a Cifra Club tab) shows nothing.
- *Alternative: write the state to `chrome.storage.local`.* Rejected: it would be stale across tabs and adds stored data.
- Words, in the site's own vocabulary (pt_BR; en translated): "O Cifra Club pede um anúncio ou a assinatura para dividir em colunas. Toque em Dividir em colunas e em "Ativar de graça — ver 1 anúncio": fica liberado por 24 horas, e a extensão aplica em todas as músicas."

### D8. Key settings and chord shapes don't depend on the split
`remember-song-key` (merged after this proposal) applies key, capo, tuning and chord shapes after the split in the same pass, and a split that isn't `"applied"` skipped them (seen in its live check: the ad prompt left the key unapplied). Now a locked split (D1), a split waiting for the subscription check (D2) and a gated split (D4) are all "nothing to do for the split" for that pass: key settings and shapes still apply and the song is revealed. Only a split that is still being worked on (`"not-ready"`, `"failed"` with retries left) holds them back.

### D7. Test support
- `test/fixtures/song-page.html` gains `#modal-root`; `test/fixtures/ad-gate.html` holds the captured prompt, reduced to its stable hooks (no illustration, no hashed classes beyond those kept for reading).
- `test/fake-site.js` options: `subscriber` (default `true`: `data-sponsor` set and known at once, so existing tests keep their behaviour), `subscriberCheckMs` (subscriber known only after this delay, then `data-sponsor` re-set), `pass`, `signedIn`. Picking a gated split renders the prompt (or the sign-in stand-in) into `#modal-root` and changes nothing else; helpers `closePrompt()`, `watchAd()` (sets the pass cookie and applies the split) and counters `promptsShown`.

## Risks / Trade-offs

- [Cifra Club renames `data-sponsor` or the pass cookie] → `splitAccess` says `"locked"` and the extension stops splitting, quietly. Caught by a live check; fixed in `site.js` and the fixture.
- [Cifra Club drops the gate] → free users without the flags would still get nothing from the extension. Watch the site; the check is one function to change.
- [Subscriber confirmation missed, extension applies at 6 s while the site still thinks "free"] → one prompt, then D4 stops. Measured confirmations came well before 6 s.
- [The `data-sponsor` cookie hint is stale (subscription ended)] → treated as a subscriber until the site's check removes the flag; the confirmation wait (D2) means the extension acts on the site's answer, not the hint.
- [A pass on one site does not cover the other] → the two sites keep separate cookies; the popup explanation applies per site.
- [First switch to columns on a full load is visible] → accepted (D2); in-site changes stay seamless.

## Migration Plan

Ships in the next release through `dev` → `test` → `main`. Before promoting, check on the live site with the Test build: a subscriber reloading songs sees no prompt, a free account without the pass sees no prompt and an unsplit song, and after watching the ad songs split for the day. Rollback: release the previous version under a higher number.
