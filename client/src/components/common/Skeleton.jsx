export function Skeleton({ className = '', ...props }) {
  return (
    <div
      className={`bg-gray-200/80 dark:bg-gray-800/80 animate-pulse rounded-md ${className}`}
      {...props}
    />
  );
}

export function StatCardSkeleton() {
  return (
    <div className="glass rounded-xl p-4 sm:p-5 flex items-center gap-4">
      <Skeleton className="w-12 h-12 rounded-xl shrink-0" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-3.5 w-20" />
        <Skeleton className="h-7 w-28 rounded-lg" />
      </div>
    </div>
  );
}

export function TaskCardSkeleton() {
  return (
    <div className="glass rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-24 rounded-full" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-3.5 w-1/2" />
      <div className="pt-2 flex items-center justify-between border-t border-gray-100 dark:border-gray-800/80">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-20" />
      </div>
    </div>
  );
}

export function TableRowSkeleton({ cols = 5, rows = 4 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <tr key={rIdx} className="border-b border-gray-100 dark:border-gray-800/60">
          {Array.from({ length: cols }).map((_, cIdx) => (
            <td key={cIdx} className="px-4 py-3.5">
              <Skeleton className={`h-4 ${cIdx === 0 ? 'w-32' : cIdx === 1 ? 'w-20' : 'w-16'}`} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function ChartSkeleton({ height = 'h-64' }) {
  return (
    <div className={`w-full ${height} glass rounded-xl p-5 flex flex-col justify-end gap-3`}>
      <div className="flex items-end justify-between gap-2 h-full pt-6">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
            <Skeleton
              className="w-full rounded-t-md"
              style={{ height: `${20 + ((i * 17) % 75)}%` }}
            />
            <Skeleton className="h-3 w-8" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default Skeleton;
