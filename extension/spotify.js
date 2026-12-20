// @ts-check
// Registered on open.spotify.com only while Spotify lists are on (spotify-song-lists D2). Content scripts can't
// be ES modules: load the real code as one, like content.js.
(async () => {
  try {
    const { start } = await import(chrome.runtime.getURL('src/spotify-main.js'));
    await start();
  } catch (error) {
    // Never break Spotify's page.
    console.debug('[Cifra Club Better UI] not started on Spotify:', error);
  }
})();
