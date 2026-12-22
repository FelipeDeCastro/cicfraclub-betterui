// The release history, newest first. Add an entry here for each release with something for users to know;
// test/website.test.js fails when the version announced inside the extension (NEWS) has no entry.
// `image` is a file in public/img, `video` one in public/video (in each language, wide and vertical). Texts for 2.2.0 and 2.3.0 are the ones shown inside the extension.

/**
 * @typedef {{ title: string, text: string, steps?: string[], alt?: string }} Copy
 * @typedef {{ image?: string, video?: string, pt: Copy, en: Copy }} Item
 * @type {{ version: string, date: string, note?: { pt: string, en: string }, items: Item[] }[]}
 */
export const RELEASES = [
  {
    version: '2.3.0',
    date: '2026-12-21',
    items: [
      {
        video: 'spotify',
        pt: {
          title: 'Cifras no Spotify',
          text: 'Cada música das listas do Spotify ganha um ícone de cifra. Toque nele e a cifra abre ao lado, com o seu tom, capotraste, afinação e formatos de acordes. Vem desligado: nada é enviado até você ativar.',
          steps: [
            'No botão da extensão, em "Cifras no Spotify", toque em "Ativar" e aceite o pedido do Chrome.',
            'No Spotify (open.spotify.com), abra uma playlist, um álbum ou a fila.',
            'Toque no ícone de cifra ao lado de uma música. Na cifra, as setas levam à anterior e à próxima da lista. As teclas vírgula (,) e ponto (.) também.',
          ],
          alt: 'Vídeo: cifras do Cifra Club abrindo ao lado do Spotify',
        },
        en: {
          title: 'Chords on Spotify',
          text: "Every song in Spotify's lists gets a chord icon. Tap it and the chords open beside it, with your key, capo, tuning and chord shapes. It's off until you turn it on: nothing is sent before that.",
          steps: [
            'In the extension\'s button, under "Chords on Spotify", tap "Turn on" and accept Chrome\'s prompt.',
            'On Spotify (open.spotify.com), open a playlist, an album or the queue.',
            'Tap the chord icon next to a song. On the chords page, the arrows go to the previous and next song in the list. So do the comma (,) and period (.) keys.',
          ],
          alt: 'Video: Cifra Club chords opening beside Spotify',
        },
      },
    ],
  },
  {
    version: '2.2.2',
    date: '2026-12-03',
    items: [
      {
        pt: { title: 'Correção no menu de colunas', text: 'O menu "Dividir em colunas" do site agora sempre se fecha depois que a extensão aplica a sua divisão.' },
        en: { title: 'Columns menu fix', text: 'The site\'s "Dividir em colunas" menu now always closes after the extension applies your split.' },
      },
    ],
  },
  {
    version: '2.2.1',
    date: '2026-12-01',
    items: [
      {
        pt: { title: 'Pagar um café', text: 'Quem quiser apoiar a extensão encontra um PIX no botão dela, com valor livre ou sugerido. É opcional, e a extensão continua gratuita.' },
        en: { title: 'Buy me a coffee', text: "Anyone who wants to support the extension finds a PIX code in its button, for any amount or a suggested one. It's optional, and the extension stays free." },
      },
    ],
  },
  {
    version: '2.2.0',
    date: '2026-11-29',
    note: {
      pt: 'A extensão foi refeita para o novo Cifra Club. As versões 2.0 e 2.1 não chegaram à Chrome Web Store: tudo saiu junto na 2.2.',
      en: 'The extension was rebuilt for the new Cifra Club. Versions 2.0 and 2.1 never reached the Chrome Web Store: it all came out together in 2.2.',
    },
    items: [
      {
        image: 'columns',
        pt: {
          title: 'Colunas em todas as músicas',
          text: 'Escolha a divisão em colunas uma vez e toda música abre do mesmo jeito: em páginas novas, pelos links do site e pelos botões da sua lista. O Cifra Club libera as colunas para assinantes, ou por 24 horas depois de um anúncio.',
          steps: [
            'Em qualquer música, toque em "Dividir em colunas".',
            'Escolha "Dividir na tela normal" ou "Dividir em tela cheia" e ajuste a altura e a largura da coluna, se quiser.',
            'Pronto: as próximas músicas já abrem divididas. "Não dividir" volta ao normal.',
          ],
          alt: 'Uma cifra dividida em duas colunas.',
        },
        en: {
          title: 'Columns on every song',
          text: "Pick the column split once and every song opens the same way: fresh pages, links inside the site, and your list's buttons. Cifra Club lets columns through for subscribers, or for 24 hours after an ad.",
          steps: [
            'On any song, press "Dividir em colunas".',
            'Pick "Dividir na tela normal" or "Dividir em tela cheia", and adjust the column height and width if you like.',
            'That\'s it: the next songs open split. "Não dividir" turns it off.',
          ],
          alt: 'A song split into two columns.',
        },
      },
      {
        image: 'shapes',
        pt: {
          title: 'Seus formatos de acordes, por música',
          text: 'O formato que você escolhe em "Variar" fica guardado para aquela música e volta sempre que você a abre, também na versão Simplificada.',
          steps: [
            'Passe o mouse ou toque num acorde e escolha "Variar".',
            'Escolha o formato e toque em "Aplicar".',
            'Para voltar ao padrão, aplique o primeiro formato de novo.',
          ],
          alt: 'O seletor "Variar" aberto em um acorde de Bm, com o botão "Aplicar".',
        },
        en: {
          title: 'Your chord shapes, per song',
          text: 'The shape you pick in "Variar" is kept for that song and comes back whenever you open it, also in its Simplificada version.',
          steps: [
            'Hover or tap a chord and press "Variar".',
            'Pick the shape and press "Aplicar".',
            'To go back to the default, apply the first shape again.',
          ],
          alt: 'The "Variar" picker open on a Bm chord, with the "Aplicar" button.',
        },
      },
      {
        image: 'key',
        pt: {
          title: 'Tom, capotraste e afinação, por cifra',
          text: 'Mudou o tom, pôs capotraste ou trocou a afinação? A extensão guarda isso para aquela cifra e aplica sempre que você volta a ela. Cada versão (Principal, Simplificada) guarda os seus.',
          steps: [
            'Em qualquer cifra, ajuste "Tom", "Capotraste" ou "Afinação" na barra lateral.',
            'Pronto: da próxima vez a cifra já abre assim. Numa lista, o tom da lista continua valendo.',
            'Para esquecer, volte ao original. "Esquecer ajustes", no botão da extensão, apaga tudo.',
          ],
          alt: 'Barra lateral com Tom em A e Capotraste na 2ª casa, e a linha "Tom: A (com forma de G)".',
        },
        en: {
          title: 'Key, capo and tuning, per song',
          text: 'Changed the key, put on a capo or picked another tuning? The extension keeps it for that song and applies it every time you come back. Each version (Principal, Simplificada) keeps its own.',
          steps: [
            'On any song, set "Tom", "Capotraste" or "Afinação" in the sidebar.',
            "That's it: next time the song opens that way. In a list, the list's key still wins.",
            'To forget it, go back to the original. "Esquecer ajustes" in the extension\'s button clears everything.',
          ],
          alt: 'The sidebar with Tom set to A and Capotraste on the 2nd fret, and the line "Tom: A (com forma de G)".',
        },
      },
    ],
  },
  {
    version: '1.0.10',
    date: '2025-01-19',
    note: {
      pt: 'A primeira versão, feita para a página "Imprimir" do Cifra Club antigo. Nada dela continua na 2.x.',
      en: 'The first version, made for the "Imprimir" (print) page of the old Cifra Club. None of it carries on in 2.x.',
    },
    items: [
      {
        pt: { title: 'Folhas lado a lado', text: 'As folhas da cifra apareciam lado a lado, em duas colunas e sem tablaturas, para tocar rolando menos a página. Também dava para esconder o compositor, o tom e a afinação, e o logo.' },
        en: { title: 'Sheets side by side', text: 'Song sheets showed side by side, in two columns and without tablature, so you could play with less scrolling. You could also hide the composer, the key and tuning, and the logo.' },
      },
    ],
  },
];
