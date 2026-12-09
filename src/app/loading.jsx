export default function Loading() {
    return <section className="mx-auto min-h-[60vh] max-w-7xl px-4 py-8 sm:px-6 lg:px-8" aria-busy="true" aria-label="Loading page">
        <div className="mb-6 h-8 w-56 animate-pulse rounded-lg bg-paper" />
        <div className="mb-4 h-20 animate-pulse rounded-2xl bg-paper" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="card h-48 animate-pulse" />)}</div>
    </section>;
}
