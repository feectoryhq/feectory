"use client";

import { useMemo, useState, type FormEvent, type ReactNode, type SelectHTMLAttributes } from "react";
import type { NewProjectFields, ProjectStatus, TargetApp } from "@/types/dashboard";
import { PROJECT_STATUSES } from "@/libs/dashboard/sample-data";
import { APP_COLORS } from "@/libs/dashboard/project-data";
import { useWorkspace } from "../WorkspaceProvider";
import { AppBadge, Button, Field, Modal, PillTabs, inputClass } from "../ui";
import { ChevronDownIcon } from "../icons";

const OTHER = "__other";

const selectClass = `${inputClass} cursor-pointer appearance-none bg-none pr-9`;

// Native <select> with the design's chevron and an optional leading badge.
interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  /** Shown inside the field, before the value. */
  badge?: ReactNode;
}

function Select({ badge, className = "", children, ...rest }: SelectProps) {
  return (
    <span className="relative flex items-center">
      {badge && <span className="pointer-events-none absolute left-2.5 flex">{badge}</span>}
      <select className={`${selectClass} ${badge ? "pl-10" : ""} ${className}`} {...rest}>
        {children}
      </select>
      <ChevronDownIcon size={14} strokeWidth={2} className="pointer-events-none absolute right-3 text-fc-muted" />
    </span>
  );
}

// New project: name, target app, status, and optionally references from a collection.
// Mount it only while open so the fields reset each time.
interface ProjectFormModalProps {
  onClose: () => void;
  onCreate: (fields: NewProjectFields) => void;
}

interface FormErrors {
  name?: string;
  app?: string;
}

export default function ProjectFormModal({ onClose, onCreate }: ProjectFormModalProps) {
  const { projects, collections } = useWorkspace();
  const apps = useMemo(() => {
    // The user's own apps: the ones their earlier projects were made for.
    const byName = new Map<string, TargetApp>();
    projects.forEach((p) => p.targetApp && !p.targetApp.placeholder && !byName.has(p.targetApp.name) && byName.set(p.targetApp.name, p.targetApp));
    return [...byName.values()];
  }, [projects]);

  const [name, setName] = useState("");
  const [appName, setAppName] = useState(apps[0]?.name || OTHER);
  const [otherApp, setOtherApp] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("Idea");
  const [fromCollection, setFromCollection] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next: FormErrors = {};
    if (!name.trim()) next.name = "Give the project a name.";
    if (appName === OTHER && !otherApp.trim()) next.app = "Type the app this project is for.";
    setErrors(next);
    if (Object.keys(next).length) return;

    const targetApp: TargetApp | undefined =
      appName === OTHER
        ? { name: otherApp.trim(), initial: otherApp.trim().charAt(0).toUpperCase(), color: APP_COLORS[apps.length % APP_COLORS.length] }
        : apps.find((a) => a.name === appName);
    const refIds = fromCollection ? collections.find((c) => c.id === fromCollection)?.itemIds || [] : [];
    onCreate({ name: name.trim(), targetApp, status, refIds: [...refIds] });
  }

  const selected = apps.find((a) => a.name === appName);

  return (
    <Modal open onClose={onClose} title="New project" description="Pair saved references with a brief and the assets you upload." size="md">
      <form onSubmit={submit} noValidate className="mt-2 flex flex-col gap-4">
        <Field label="Name" error={errors.name}>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={!!errors.name}
            maxLength={80}
            placeholder="e.g. Sleep routine UGC batch"
            className={inputClass}
          />
        </Field>

        <Field label="Target app" hint="The app you are making content for.">
          <Select value={appName} onChange={(e) => setAppName(e.target.value)} badge={selected && <AppBadge initial={selected.initial} color={selected.color} size={20} />}>
            {apps.map((a) => (
              <option key={a.name} value={a.name}>
                {a.name}
              </option>
            ))}
            <option value={OTHER}>Another app…</option>
          </Select>
        </Field>
        {appName === OTHER && (
          <Field label="App name" error={errors.app}>
            <input type="text" value={otherApp} onChange={(e) => setOtherApp(e.target.value)} aria-invalid={!!errors.app} maxLength={40} placeholder="Your app’s name" className={inputClass} />
          </Field>
        )}

        <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
          <legend className="mb-1.5 p-0 text-[13px] font-medium text-fc-ink-2">Status</legend>
          <PillTabs label="Status" options={PROJECT_STATUSES} value={status} onChange={setStatus} />
        </fieldset>

        <Field label="Start from a collection" hint="Optional. Its items become the project’s references.">
          <Select value={fromCollection} onChange={(e) => setFromCollection(e.target.value)}>
            <option value="">No references yet</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.itemIds.length})
              </option>
            ))}
          </Select>
        </Field>

        <div className="mt-1 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Create project
          </Button>
        </div>
      </form>
    </Modal>
  );
}
