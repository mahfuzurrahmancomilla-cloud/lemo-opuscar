import type { Metadata } from 'next'
import { TrackForm } from '@/components/account-forms'
export const metadata: Metadata = { title: 'Track an order', description: 'Follow your Ameera Luxe order with your order number and phone.', alternates: { canonical: '/track' } }
export default function Page() { return <div className="wrap max-w-xl pt-10 pb-28 md:pt-20"><h1 className="display-2 mb-4">Track an order</h1><p className="mb-8 text-mauve">Your order number starts with AL and is on your confirmation page.</p><TrackForm /></div> }
