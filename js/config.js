// Destaques por evento: vídeo de capa e imagem do botão na página inicial.
//
// "palavras": o evento recebe o destaque se o nome da pasta no Drive tiver TODAS essas palavras
// (sem acento, maiúscula ou minúscula tanto faz). Ex.: a pasta "Primeira eucaristia 2026"
// combina com ['primeira eucaristia 2026'], mas "Primeira Eucaristia Adultos 2026" não.
//
// Eventos sem destaque funcionam normalmente: o botão usa a primeira foto da pasta e a página
// do evento abre direto nas fotos.
export const DESTAQUES = [
  {
    palavras: ['primeira eucaristia 2026'],
    video: '/assets/capa.mp4',
    poster: '/assets/capa-poster.jpg',
    capa: '/assets/capa-900.jpg',
  },
];
