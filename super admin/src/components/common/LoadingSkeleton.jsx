export function LoadingSkeleton({ rows = 5, columns = 6 }) {
  return (
    <div className="w-full animate-pulse p-5 space-y-3">
      <div className="h-8 bg-[#F1F5F9] rounded-[10px] w-full" />
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }).map((__, cIdx) => (
            <div key={cIdx} className="h-6 bg-[#F1F5F9] rounded-[8px]" />
          ))}
        </div>
      ))}
    </div>
  );
}
