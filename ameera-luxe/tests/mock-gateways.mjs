// Stand-ins for bKash and SSLCommerz. They copy the providers' request and reply shapes; they are not the real services.
import { createServer } from 'node:http'
const body = (q) => new Promise((r) => { let s = ''; q.on('data', (c) => (s += c)); q.on('end', () => r(s)) })
export const state = { bkash: new Map(), ssl: new Map(), calls: [], next: 'pay' } // next: pay | underpay | unpaid
export function startGateways(port) {
  const srv = createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x'), raw = await body(q)
    const json = (o) => { r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify(o)) }
    state.calls.push(u.pathname)
    if (u.pathname.endsWith('/token/grant')) return json(q.headers.username === 'u' && q.headers.password === 'p' ? { statusCode: '0000', id_token: 'tok', expires_in: 3600 } : { statusCode: '2001', statusMessage: 'Invalid' })
    if (u.pathname.startsWith('/bk/')) {
      if (q.headers.authorization !== 'tok' || q.headers['x-app-key'] !== 'k') return json({ statusCode: '2002', statusMessage: 'Unauthorised' })
      const b = JSON.parse(raw || '{}')
      if (u.pathname.endsWith('/create')) { const id = 'TR' + Math.random().toString(36).slice(2); state.bkash.set(id, { amount: b.amount, cb: b.callbackURL, inv: b.merchantInvoiceNumber, mode: state.next, done: false }); return json({ statusCode: '0000', paymentID: id, bkashURL: `http://localhost:${port}/pay?bk=${id}` }) }
      const p = state.bkash.get(b.paymentID)
      if (p && u.pathname.endsWith('/execute') && p.approved) p.done = true
      return json(p?.done ? { statusCode: '0000', transactionStatus: 'Completed', trxID: 'BK' + b.paymentID.slice(-8).toUpperCase(), amount: p.mode === 'underpay' ? '1.00' : p.amount, currency: 'BDT', paymentID: b.paymentID } : { statusCode: '2056', transactionStatus: 'Initiated' })
    }
    if (u.pathname === '/gwprocess/v4/api.php') { const f = new URLSearchParams(raw), t = f.get('tran_id'); state.ssl.set(t, { f, val: 'V' + Math.random().toString(36).slice(2), mode: state.next }); return json(f.get('store_id') === 's' ? { status: 'SUCCESS', GatewayPageURL: `http://localhost:${port}/pay?ssl=${t}` } : { status: 'FAILED', failedreason: 'Store' }) }
    if (u.pathname === '/validator/api/validationserverAPI.php') { const hit = [...state.ssl].find(([, v]) => v.val === u.searchParams.get('val_id')); return json(hit ? { status: 'VALID', tran_id: hit[0], amount: hit[1].mode === 'underpay' ? '1.00' : hit[1].f.get('total_amount'), currency_type: 'BDT', bank_tran_id: 'SS' + hit[1].val.slice(1), risk_level: '0' } : { status: 'INVALID_TRANSACTION' }) }
    if (u.pathname === '/pay') {
      const bk = u.searchParams.get('bk'), ssl = u.searchParams.get('ssl'); r.setHeader('Content-Type', 'text/html')
      if (bk) { const p = state.bkash.get(bk); p.approved = p.mode !== 'unpaid'; return r.end(`<h1>Mock bKash</h1><a id=ok href="${p.cb}?paymentID=${bk}&status=success">Pay</a> <a id=no href="${p.cb}?paymentID=${bk}&status=cancel">Cancel</a>`) }
      const p = state.ssl.get(ssl), form = (id, url, val) => `<form method=post action="${url}"><input name=tran_id value="${ssl}"><input name=val_id value="${val}"><button id=${id}>${id}</button></form>`
      return r.end('<h1>Mock SSLCommerz</h1>' + form('ok', p.f.get('success_url'), p.mode === 'unpaid' ? 'forged' : p.val) + form('no', p.f.get('fail_url'), ''))
    }
    r.statusCode = 404; r.end()
  })
  return new Promise((ok) => srv.listen(port, () => ok(srv)))
}
