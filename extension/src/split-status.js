// @ts-check
// The popup asks the active tab whether the site holds the remembered split back (respect-split-ad-gate, design D6).

/** Runtime message the content script answers with a SplitStatus. */
export const SPLIT_STATUS = 'cbu:split-status';

/** @typedef {'held-back' | 'applied' | 'idle'} SplitStatus */
