// @ts-check
// Content scripts can't be ES modules: load the real code as one (design D9).
(async () => {
  try {
    const { start } = await import(chrome.runtime.getURL('src/main.js'));
    await start();
  } catch (error) {
    // Never break the page (spec "Never break the page").
    console.debug('[Cifra Club Better UI] not started:', error);
  }
})();
