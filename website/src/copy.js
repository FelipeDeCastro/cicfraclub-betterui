// Every text on the site, in both languages. Portuguese is the default and lives at the root.
export const COPY = {
  pt: {
    lang: 'pt-BR',
    home: '/',
    news: '/novidades',
    title: 'Cifra Club Better UI: arrume uma vez, toque sempre',
    description: 'Extensão gratuita para o Chrome que lembra colunas, tom, capotraste, afinação e formatos de acordes no Cifra Club e aplica em toda música.',
    newsTitle: 'Novidades do Cifra Club Better UI',
    newsDescription: 'O que mudou em cada versão da extensão Cifra Club Better UI.',
    skip: 'Pular para o conteúdo',
    nav: { label: 'Principal', news: 'Novidades', coffee: 'Pagar um café', other: 'English', otherLabel: 'Read this page in English' },
    install: 'Adicionar ao Chrome',
    hero: {
      h1: ['Arrume uma vez.', 'Toque sempre.'],
      lead: 'O Cifra Club esquece suas colunas, seu tom e seu capotraste a cada música. Esta extensão lembra.',
      note: 'Gratuita, sem conta e sem coleta de dados.',
    },
    video: { play: 'Assistir ao vídeo', length: '30 segundos, com música', label: 'Vídeo: como o Cifra Club Better UI funciona', posterAlt: 'Uma cifra dividida em colunas, com o título "Você divide a cifra em colunas."' },
    features: [
      { id: 'columns', wide: true, title: 'Toda música já abre em colunas', text: 'Escolha a divisão uma vez no menu do próprio site. As próximas músicas abrem do mesmo jeito, também pelos botões da sua lista.', alt: 'Uma cifra dividida em duas colunas.' },
      { id: 'key', title: 'Seu tom e seu capotraste ficam', text: 'Tom, capotraste e afinação voltam sempre que você abre aquela cifra. Cada versão guarda os seus.', alt: 'Barra lateral com Tom em A e Capotraste na 2ª casa.' },
      { id: 'shapes', title: 'Seu formato de acorde também', text: 'Troque o formato em "Variar" e ele volta naquela música, inclusive na versão Simplificada.', alt: 'O seletor "Variar" aberto em um acorde de Bm.' },
      { id: 'spotify', wide: true, dark: true, title: 'No Spotify, a cifra abre ao lado', text: 'Um ícone ao lado de cada música abre a cifra no painel do Chrome, com os seus ajustes. As setas seguem a sua playlist. É opcional e vem desligado.', alt: 'Uma playlist com ícones de cifra e, ao lado, a cifra aberta no painel do Chrome.' },
    ],
    faqTitle: 'Bom saber',
    faq: [
      ['Preciso assinar o Cifra Club?', 'Não. Sem assinatura, o Cifra Club pede um anúncio rápido antes de dividir em colunas e libera por 24 horas. A extensão aplica as suas colunas nesse período. Ela não pula nem esconde o anúncio. Tom, capotraste, afinação e formatos de acordes não dependem disso.'],
      ['O que a extensão guarda?', 'Só as suas escolhas, no seu perfil do Chrome: até 400 músicas. Com a sincronização do Chrome ligada, elas vão com você para outros computadores. Nada é coletado.'],
      ['E com o Spotify ligado?', 'O título e o artista da música que você pede vão para a busca do Cifra Club, sem cookies. Se você ligar "Mostrar quais músicas têm cifra", isso vale para cada música que aparece na tela. Nada da sua conta do Spotify é lido.'],
      ['Como faço para pausar ou esquecer?', 'No botão da extensão, na barra do Chrome. Lá você vê o que está lembrado, pausa tudo ou apaga os ajustes.'],
    ],
    coffee: {
      title: 'Ajudou a tocar? Pague um café.',
      text: 'A extensão é gratuita e continua assim. Se quiser apoiar, um PIX de qualquer valor é bem-vindo.',
      amounts: 'Valor do café', free: 'Livre', copy: 'Copiar PIX Copia e Cola', copied: 'PIX copiado!', failed: 'Não deu para copiar. Use o QR Code.', qr: 'QR Code PIX para apoiar o autor', scan: 'Aponte a câmera do app do seu banco.',
    },
    newsPage: { h1: 'Novidades', lead: 'O que mudou em cada versão da extensão.', version: 'Versão', jump: 'Versões', latest: 'Mais recente' },
    footer: { by: 'Feito por', linkedin: 'LinkedIn', source: 'Código aberto no GitHub', rate: 'Avaliar na Chrome Web Store', unofficial: 'Extensão não oficial, sem ligação com o Cifra Club ou o Spotify. As músicas e os artistas das imagens são inventados.' },
  },
  en: {
    lang: 'en',
    home: '/en',
    news: '/en/whats-new',
    title: 'Cifra Club Better UI: set it once, just play',
    description: 'A free Chrome extension that remembers your columns, key, capo, tuning and chord shapes on Cifra Club and applies them to every song.',
    newsTitle: "What's new in Cifra Club Better UI",
    newsDescription: 'What changed in each version of the Cifra Club Better UI extension.',
    skip: 'Skip to content',
    nav: { label: 'Main', news: "What's new", coffee: 'Buy me a coffee', other: 'Português', otherLabel: 'Ler esta página em português' },
    install: 'Add to Chrome',
    hero: {
      h1: ['Set it once.', 'Just play.'],
      lead: 'Cifra Club forgets your columns, key and capo on every song. This extension remembers them.',
      note: 'Free, with no account and no data collection.',
    },
    video: { play: 'Watch the video', length: '30 seconds, with music', label: 'Video: how Cifra Club Better UI works', posterAlt: 'A song split into columns, with the title "You split the chords into columns."' },
    features: [
      { id: 'columns', wide: true, title: 'Every song opens in columns', text: "Pick the split once in the site's own menu. The next songs open the same way, also from your list's buttons.", alt: 'A song split into two columns.' },
      { id: 'key', title: 'Your key and capo stay put', text: 'Key, capo and tuning come back whenever you open that song. Each version keeps its own.', alt: 'The sidebar with Tom (key) set to A and Capotraste (capo) on the 2nd fret.' },
      { id: 'shapes', title: 'So does your chord shape', text: 'Swap a shape in "Variar" and it comes back on that song, in its simplified version too.', alt: 'The "Variar" picker open on a Bm chord.' },
      { id: 'spotify', wide: true, dark: true, title: 'On Spotify, chords open alongside', text: "An icon next to each song opens its chords in Chrome's side panel, with your settings. The arrows follow your playlist. It's optional, and off until you turn it on.", alt: "A playlist with chord icons and, beside it, the chords open in Chrome's side panel." },
    ],
    faqTitle: 'Good to know',
    faq: [
      ['Do I need a Cifra Club subscription?', "No. Without one, Cifra Club asks for a short ad before splitting a song into columns, then unlocks them for 24 hours. The extension applies your columns during that time. It never skips or hides the ad. Key, capo, tuning and chord shapes don't depend on it."],
      ['What does the extension keep?', 'Only your choices, in your Chrome profile: up to 400 songs. With Chrome sync on, they follow you to other computers. Nothing is collected.'],
      ['And with Spotify turned on?', 'The title and artist of the song you ask for go to Cifra Club\'s search, without cookies. If you also turn on "Show which songs have chords", that covers every song that shows on screen. Nothing from your Spotify account is read.'],
      ['How do I pause it or make it forget?', "In the extension's button, on Chrome's toolbar. It shows what is remembered, pauses everything or clears your settings."],
    ],
    coffee: {
      title: 'Did it help you play? Buy me a coffee.',
      text: 'The extension is free and stays that way. If you want to support it, a PIX of any amount is welcome. PIX works with Brazilian bank accounts.',
      amounts: 'Coffee amount', free: 'Any amount', copy: 'Copy PIX code', copied: 'PIX code copied!', failed: "Couldn't copy. Use the QR code.", qr: 'PIX QR code to support the author', scan: "Scan it with your bank's app.",
    },
    newsPage: { h1: "What's new", lead: 'What changed in each version of the extension.', version: 'Version', jump: 'Versions', latest: 'Latest' },
    footer: { by: 'Made by', linkedin: 'LinkedIn', source: 'Open source on GitHub', rate: 'Rate it in the Chrome Web Store', unofficial: 'Unofficial extension, not affiliated with Cifra Club or Spotify. The songs and artists in the pictures are made up.' },
  },
};

/** One page for both languages: the server can't tell which one was meant. */
export const NOT_FOUND = { title: 'Página não encontrada', text: 'Este endereço não existe. / This page does not exist.', back: 'Ir para o início' };
