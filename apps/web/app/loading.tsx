import { Skeleton } from "@/components/ui/skeleton";

export default function RootLoading() {
  return (
    <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-10 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-6 w-4/5" />
          <div className="flex gap-3 pt-2">
            <Skeleton className="h-11 w-40" />
            <Skeleton className="h-11 w-36" />
          </div>
        </div>
        <div className="lg:col-span-5">
          <Skeleton className="h-64 w-full rounded-[var(--r-md)]" />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <Skeleton key={idx} className="h-72 w-full rounded-[var(--r-md)]" />
        ))}
      </div>
    </div>
  );
}
