import { UploadIcon } from "../collections/icons";

// Project file uploads need storage that does not exist yet, so the panel says
// so instead of pretending to upload.
export default function ProjectAssets() {
  return (
    <section aria-labelledby="project-assets-title" className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5 rounded-2xl border border-fc-line bg-white p-4">
      <div className="flex items-baseline justify-between px-1">
        <h2 id="project-assets-title" className="m-0 text-base font-semibold">
          Assets
        </h2>
      </div>
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-[#D0D0D8] bg-fc-panel px-4 py-6 text-center">
        <span aria-hidden="true" className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-fc-field bg-white text-fc-muted">
          <UploadIcon size={18} />
        </span>
        <span className="text-sm font-medium">File uploads are coming soon</span>
        <span className="text-xs text-fc-muted">You’ll be able to keep videos and images for this project here.</span>
      </div>
    </section>
  );
}
