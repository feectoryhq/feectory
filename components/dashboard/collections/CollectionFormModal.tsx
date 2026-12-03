"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Button, Field, Modal, Switch, Textarea, inputClass } from "../ui";

// Create or edit a collection: name, optional description, private/shared.
// Mount it only while open so the fields start from `initial` each time.
export interface CollectionFormValues {
  name: string;
  description: string;
  shared: boolean;
}

interface CollectionFormModalProps {
  open?: boolean;
  onClose: () => void;
  onSubmit: (values: CollectionFormValues) => void;
  initial?: Partial<CollectionFormValues>;
  mode?: "create" | "rename";
}

export default function CollectionFormModal({ open = true, onClose, onSubmit, initial, mode = "create" }: CollectionFormModalProps) {
  const [name, setName] = useState(initial?.name || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [shared, setShared] = useState(Boolean(initial?.shared));
  const [error, setError] = useState("");

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) return setError("Give the collection a name.");
    onSubmit({ name: name.trim(), description: description.trim(), shared });
  }

  const creating = mode === "create";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={creating ? "New collection" : "Rename collection"}
      description={creating ? "Group ads and organic posts by idea, campaign or client." : undefined}
      size="md"
    >
      <form onSubmit={submit} className="mt-2 flex flex-col gap-4" noValidate>
        <Field label="Name" error={error}>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError("");
            }}
            aria-invalid={!!error}
            maxLength={80}
            placeholder="e.g. POV openers"
            className={inputClass}
          />
        </Field>
        <Field label="Description" hint="Optional. Shown under the title.">
          <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder="What ties these posts together?" />
        </Field>
        {creating && (
          <div className="flex items-center justify-between gap-4 rounded-xl border border-fc-line bg-fc-panel px-3.5 py-3">
            <span className="flex flex-col">
              <span className="text-sm font-medium text-fc-ink">Share with reviewers</span>
              <span className="text-xs text-fc-muted">Anyone with the link can view it. You can change this later.</span>
            </span>
            <Switch checked={shared} onChange={setShared} label="Share with reviewers" />
          </div>
        )}
        <div className="mt-1 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {creating ? "Create collection" : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
