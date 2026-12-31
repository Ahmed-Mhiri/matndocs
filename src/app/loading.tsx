export default function HomeLoading() {
  return (
    <div className="min-h-dvh">
      <div
        className="h-16 border-b"
        style={{
          backgroundColor: "var(--bg-page)",
          borderColor: "var(--border-warm)",
        }}
      />
      <div className="mx-auto max-w-5xl px-4 py-10 text-center space-y-4">
        <div className="mx-auto h-6 w-48 rounded-full shimmer-box" />
        <div className="mx-auto h-10 w-72 rounded-xl shimmer-box" />
        <div className="mx-auto h-12 max-w-xl rounded-2xl shimmer-box" />
      </div>
      <div className="mx-auto max-w-6xl px-4 py-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="overflow-hidden rounded-2xl border"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-warm)",
            }}
          >
            <div className="aspect-[16/10] shimmer-box" />
            <div className="p-5 space-y-3">
              <div className="h-6 w-3/4 rounded-lg shimmer-box" />
              <div className="h-4 w-full rounded-lg shimmer-box" />
              <div className="h-4 w-5/6 rounded-lg shimmer-box" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
