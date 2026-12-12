"use client";

import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useWorkspace } from "./WorkspaceProvider";
import { Button, Field, Modal, inputClass } from "./ui";
import { LinkIcon } from "./icons";

export function isValidLink(value: string): boolean {
  try {
    const u = new URL(value.trim());
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

// Inline "paste a link" row, used by the Library empty state.
export function AddLinkInline() {
  const { addLink } = useWorkspace();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isValidLink(url)) return setError("Paste a full link that starts with https://");
    addLink(url.trim());
    toast.success("Link added. Import is queued.");
    setUrl("");
    setError("");
  }
  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-1.5">
      <div className="flex w-full flex-wrap justify-center gap-2">
        <label className="flex h-10 flex-[1_1_260px] items-center gap-2 rounded-[10px] border border-fc-field bg-white px-3 text-fc-label focus-within:border-fc-accent focus-within:shadow-fc-focus">
          <LinkIcon size={16} />
          <span className="sr-only">Ad link</span>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            aria-invalid={!!error}
            placeholder="Paste an ad or post link"
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-fc-ink outline-hidden placeholder:text-fc-label focus:ring-0"
          />
        </label>
        <Button type="submit" variant="primary">
          Add to library
        </Button>
      </div>
      {error && <span className="text-left text-xs text-fc-danger">{error}</span>}
    </form>
  );
}

export default function AddLinkModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addLink } = useWorkspace();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  function close() {
    setUrl("");
    setError("");
    onClose();
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isValidLink(url)) return setError("Paste a full link that starts with https://");
    addLink(url.trim());
    toast.success("Link added. Import is queued.");
    close();
  }

  return (
    <Modal open={open} onClose={close} title="Add a link" description="Paste a link to any ad or organic post from TikTok, Instagram, Meta or YouTube. Feectory pulls in the video, caption and app details.">
      <form onSubmit={submit} className="mt-2 flex flex-col gap-4">
        <Field label="Link" error={error}>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            aria-invalid={!!error}
            placeholder="https://www.tiktok.com/@app/video/…"
            className={inputClass}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Add to library
          </Button>
        </div>
      </form>
    </Modal>
  );
}
