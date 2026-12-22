import localFont from 'next/font/local'
export const bodoni = localFont({
  src: '../fonts/bodoni.woff2', weight: '400 900',
  variable: '--font-bodoni', display: 'swap', preload: true,
})
export const hanken = localFont({ src: '../fonts/hanken.woff2', weight: '100 900', variable: '--font-hanken', display: 'swap' })
