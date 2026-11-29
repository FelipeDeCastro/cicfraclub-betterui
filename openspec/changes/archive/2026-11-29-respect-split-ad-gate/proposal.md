# Proposal

## Why

Since mid-October 2026 Cifra Club asks for something before it splits a song into columns: a subscriber account ("Pro"), or a short ad that unlocks the split for 24 hours. The extension applies the remembered split by picking it in the site's own menu, so the site's ad prompt ("Assista um anúncio rápido e ative agora, de graça.") now pops up on song pages the user never asked to split. On 2026-11-29 it showed on 3 of 4 full page loads even for a Pro account, because the extension picks the split before the site has finished checking the subscription. Installs have risen since 2026-10-30, most likely from people who want columns without the ad; an extension that puts the ad in front of them on every song works against why they installed it.

## What Changes

- The extension picks the remembered split only when the site will let it through: the account is a confirmed subscriber, or the site's 24-hour pass from a watched ad is active. Otherwise it leaves the page as the site renders it and never opens the site's menu.
- On a full page load of a subscriber, it waits for the site's own subscription check to finish before picking the split, so the site never mistakes a subscriber for a free account.
- If the site still answers the extension's pick with its ad or sign-in prompt, the extension stops trying on that page: no retries, no further prompts. It never closes, hides or answers the site's prompt.
- When the user picks a split themselves and the site asks for an ad, the extension still remembers the choice but shows no "Colunas salvas em todas as cifras." notice unless the song actually splits.
- The popup says, on a Cifra Club song tab where the site is holding the split back, that Cifra Club asks for an ad or a subscription to split in columns, that one ad unlocks it for 24 hours, and that the extension then applies the remembered split on every song in that period.
- Test support: the captured ad prompt in `test/fixtures/`, and `test/fake-site.js` emulating the gate (subscriber, 24-hour pass, free account, signed out, the late subscription check).

Never in scope: skipping, faking or hiding the ad, reproducing the split with the extension's own CSS, or any other way around the site's gate.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `song-display-memory`: adds requirements for respecting the site's gate on "Dividir em colunas" (apply only when the site allows it, wait for the subscription check, stop after a prompt, no saved-notice for a held-back pick, popup explanation). The capability is introduced by the in-flight change `remember-column-split`, not yet archived; these are written as ADDED requirements so they merge cleanly once it is.

## Impact

- `extension/src/site.js`: new hooks for the site's split access (the `data-sponsor` flag on `<html>`, the `cifraclub:fullscreen-rewarded-unlock` cookie, the site's prompt in `#modal-root`).
- `extension/src/controller.js`, `extension/src/apply.js`: access check before each apply, the wait on a full page load, stop after a prompt.
- `extension/src/learn.js` / controller notice: no saved-notice for a held-back pick.
- `extension/src/main.js`, `extension/src/popup-view.js`, `extension/popup.js`, `_locales/*/messages.json`: the popup asks the active tab whether the split is held back and shows the explanation.
- `test/fixtures/`, `test/fake-site.js` and tests for all of the above.
- No new permissions. Nothing stored or sent: the extension reads two site flags on the page to decide whether to act, and keeps no copy of them.
