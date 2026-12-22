import Script from 'next/script'
import type { Settings } from '@/lib/settings'
const safe = (s: string) => s.replace(/[^A-Za-z0-9_/-]/g, '')

/** Loads nothing at all until the shop owner enters an ID in admin settings. */
export function Tracking({ t }: { t: Settings['tracking'] }) {
  const ga = safe(t.ga4), ads = safe(t.google_ads), label = safe(t.google_ads_label), px = safe(t.meta_pixel), g = ga || ads
  return (
    <>
      {g && <><Script src={`https://www.googletagmanager.com/gtag/js?id=${g}`} strategy="afterInteractive" /><Script id="gtag" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());${ga ? `gtag('config','${ga}');` : ''}${ads ? `gtag('config','${ads}');window.__ads='${ads}/${label}';` : ''}`}</Script></>}
      {px && <Script id="pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${px}');fbq('track','PageView');`}</Script>}
    </>
  )
}
