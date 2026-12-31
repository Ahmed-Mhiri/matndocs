export default function FigureLoading() {
  return (
    <div className="min-h-dvh">
      <div
        className="h-14 border-b"
        style={{
          backgroundColor: "var(--bg-page)",
          borderColor: "var(--border-warm)",
        }}
      />
      <div
        className="border-b py-8 px-4"
        style={{ borderColor: "var(--border-warm)" }}
      >
        <div className="mx-auto max-w-5xl space-y-3">
          <div className="h-5 w-32 rounded-full shimmer-box" />
          <div className="h-9 w-5/6 rounded-xl shimmer-box" />
          <div className="h-5 w-2/3 rounded-lg shimmer-box" />
          <div className="flex gap-2 pt-2">
            <div className="h-9 w-40 rounded-full shimmer-box" />
            <div className="h-9 w-28 rounded-full shimmer-box" />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-3xl px-4 py-8 space-y-4">
        <div className="h-32 w-full rounded-2xl shimmer-box" />
        <div className="h-6 w-1/2 rounded-lg shimmer-box mt-6" />
        <div className="h-4 w-full rounded shimmer-box" />
        <div className="h-4 w-11/12 rounded shimmer-box" />
        <div className="h-4 w-10/12 rounded shimmer-box" />
      </div>
    </div>
  );
}
