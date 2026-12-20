import Link from "next/link"
import { Breadcrumbs } from "@/components/breadcrumbs"
export const metadata = { title: "Tokens — Design System" }
export default function Page(){ return (<div className="mx-auto w-full max-w-[860px] px-4 py-8 sm:px-6 lg:px-8"><Breadcrumbs className="mb-4" /><h1 className="text-3xl font-semibold">Tokens</h1><p className="mt-2 text-sm text-muted-foreground">Reusable values that power the system.</p><div className="mt-6 grid sm:grid-cols-2 gap-3">{["primitive","semantic","component","custom"].map(s=> <Link prefetch={false} key={s} href={`/design-system/tokens/${s}`} className="rounded-xl border p-4 hover:bg-muted/30"><p className="text-sm font-medium capitalize">{s}</p></Link>)}</div></div>) }
