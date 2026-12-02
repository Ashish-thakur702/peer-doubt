import Link from 'next/link';

export default function NotFound() {
    return <section className="mx-auto flex min-h-[58vh] w-full max-w-3xl items-center px-4 py-12 sm:px-6">
        <div className="card w-full p-6 sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-pencil">404 · Page not found</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">That page is not in this workspace.</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-graphite">The link may be old, or the page may have moved. Head back to your questions or search the verified knowledge library.</p>
            <div className="mt-6 flex flex-wrap gap-3"><Link href="/doubts/mine" className="btn-primary">My questions</Link><Link href="/knowledge" className="btn-quiet">Knowledge library</Link></div>
        </div>
    </section>;
}
