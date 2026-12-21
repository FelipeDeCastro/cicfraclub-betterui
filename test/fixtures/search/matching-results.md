# Matching results, live search, 2026-12-20

Expected first result per song. `test/match.test.js` reads this table and runs it against the answers recorded in
`recorded.json` (same day). "match": same song by the same artist; "other artist": same title by someone else,
offered as such; "none": nothing offered. "(invented)" marks a made-up title and isn't part of it.

The live run before the Jobim alias offered `tom-jobim/garota-de-ipanema` as "other artist"; with the alias
(`antonio carlos jobim` = `tom jobim`) it is a match.

| Title on Spotify | Artist(s) | Result | Page |
|---|---|---|---|
| Here Comes The Sun - Remastered 2009 | The Beatles | match | the-beatles/here-comes-the-sun-483 |
| Sweet Child O' Mine | Guns N' Roses | match | guns-n-roses/sweet-child-omine |
| Back In Black | AC/DC | match | ac-dc/back-in-black |
| Pós - Ao Vivo | Felipe e Rodrigo | match | felipe-e-rodrigo/pos |
| Quase Sem Querer | Legião Urbana | match | legiao-urbana/quase-sem-quere |
| Evidências - Ao Vivo | Chitãozinho & Xororó | match | chitaozinho-e-xororo/evidencias |
| Garota De Ipanema | Antônio Carlos Jobim | match | tom-jobim/garota-de-ipanema |
| Águas de Março | Elis Regina, Antônio Carlos Jobim | match | elis-regina/aguas-de-marco |
| Você Não Soube Me Amar | Blitz | match | blitz/voce-nao-soube-me-amar |
| Construção | Chico Buarque | match | chico-buarque/construcao |
| Wonderwall - Remastered | Oasis | match | oasis/wonderwall |
| (I Can't Get No) Satisfaction - Mono Version | The Rolling Stones | match | the-rolling-stones/satisfaction |
| Hallelujah | Jeff Buckley | match | jeff-buckley/hallelujah |
| Shallow | Lady Gaga, Bradley Cooper | match | lady-gaga/shallow |
| Live and Let Die | Paul McCartney, Wings | match | paul-mccartney/live-and-let-die |
| Anunciação | Alceu Valença | match | alceu-valenca/anunciacao |
| Mas, Que Nada! | Jorge Ben Jor | match | jorge-ben-jor/mas-que-nada |
| Better Together | Jack Johnson | match | jack-johnson/better-together |
| Creep - Acoustic | Radiohead | match | radiohead/creep |
| Canção do Mar | Dulce Pontes | match | dulce-pontes/cancao-do-mar |
| Não é uma musica zzqx (invented) | Ninguém | none | |
| Com Você - Ao Vivo | Marisa Monte | other artist | sandy-e-junior-musicas/com-voce |
