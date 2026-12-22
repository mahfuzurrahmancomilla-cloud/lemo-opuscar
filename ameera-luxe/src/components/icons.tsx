const P = {
  bag: 'M5 8h14l1 13H4L5 8Zm4 3V6a3 3 0 0 1 6 0v5', search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Zm5-1.5L21 21',
  heart: 'M12 20.5S3.5 15.6 3.5 9.4A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.4c0 6.2-8.5 11.1-8.5 11.1Z', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9c.6-4 3.8-6 8-6s7.400 2 8 6',
  menu: 'M3 7h18M3 12h18M3 17h18', close: 'M5 5l14 14M19 5 5 19', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', arrow: 'M4 12h16m-6-6 6 6-6 6', left: 'M20 12H4m6 6-6-6 6-6', check: 'm5 12.500 4.500 4.500L19 7.500',
  zoom: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Zm5-1.5L21 21M10.500 8v5M8 10.500h5', filter: 'M4 7h16M7 12h10M10 17h4', turn: 'M4 12a8 8 0 0 1 14-5.300L20 9m0-5v5h-5M20 12a8 8 0 0 1-14 5.300L4 15m0 5v-5h5', trash: 'M5 7h14M10 7V4h4v3m-7 0 1 13h8l1-13', star: 'm12 4 2.500 5.200 5.700.8-4.100 4 1 5.700L12 17l-5.100 2.700 1-5.700-4.100-4 5.700-.8L12 4Z',
}
export function Icon({ name, className = 'size-6', fill }: { name: keyof typeof P; className?: string; fill?: boolean }) {
  return <svg viewBox="0 0 24 24" className={className} fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={P[name]} /></svg>
}
export const WhatsAppIcon = ({ className = 'size-6' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden><path d="M12 2.100a9.800 9.800 0 0 0-8.400 14.800L2.200 22l5.200-1.400A9.800 9.800 0 1 0 12 2.100Zm0 17.900c-1.500 0-2.900-.4-4.200-1.200l-.3-.2-3.100.8.800-3-.2-.3A8.100 8.100 0 1 1 12 20Zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.200-.3.200-.5.100a6.700 6.700 0 0 1-3.300-2.900c-.3-.4.300-.4.700-1.300.1-.2 0-.3 0-.4l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.300 3 3 0 0 0-.9 2.200c0 1.300.900 2.500 1.100 2.700.1.200 1.900 2.900 4.500 4 1.700.7 2.300.8 3.100.6.500-.1 1.500-.6 1.700-1.200.2-.6.200-1.100.2-1.200-.1-.1-.3-.2-.5-.3l-.4-.7Z" /></svg>
)
