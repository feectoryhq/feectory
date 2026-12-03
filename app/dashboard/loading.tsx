// Shown instantly inside the shell while a workspace page loads, so a click
// in the sidebar always responds right away.
export default function DashboardLoading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col">
      <div className="hidden h-16 items-center border-b border-fc-line px-6 md:flex lg:px-10">
        <div className="h-3 w-40 animate-pulse rounded-md bg-fc-skel-2" />
      </div>
      <div className="h-14 border-b border-fc-line md:hidden" />
      <div className="flex w-full max-w-[1240px] flex-col gap-7 px-4 pt-5 md:px-6 md:pt-9 lg:px-10">
        <div className="flex flex-col gap-3">
          <div className="h-8 w-64 animate-pulse rounded-lg bg-fc-skel-2" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded-md bg-fc-skel" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(232px,1fr))] sm:gap-6">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="overflow-hidden rounded-[14px] border border-fc-line bg-white">
              <div className="animate-pulse bg-fc-skel" style={{ aspectRatio: "4 / 5" }} />
              <div className="flex flex-col gap-3 p-3.5">
                <div className="h-2.5 w-24 animate-pulse rounded-md bg-fc-skel-2" />
                <div className="h-3 w-[85%] animate-pulse rounded-md bg-fc-skel-2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
