"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import toast from "react-hot-toast";
import { createClient } from "@/libs/supabase/client";
import type { WorkspaceUser } from "@/types/dashboard";
import { useWorkspace } from "../WorkspaceProvider";
import { displayName } from "../AppShell";
import { Avatar, Button, Field, inputClass, cx } from "../ui";
import SettingsFrame from "./SettingsFrame";
import { SectionHeader, SettingsCard, comingSoon } from "./parts";

const MAX_NAME = 80;

function initialName(user: WorkspaceUser | null): string {
  const meta: WorkspaceUser["user_metadata"] = user?.user_metadata || {};
  return meta.full_name || meta.name || "";
}

function ProfilePhoto({ user }: { user: WorkspaceUser | null }) {
  const avatarUrl = user?.user_metadata?.avatar_url;
  return (
    <div className="flex flex-wrap items-center gap-4">
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt="" width={64} height={64} referrerPolicy="no-referrer" className="h-16 w-16 shrink-0 rounded-full object-cover" />
      ) : (
        <Avatar initial={displayName(user).charAt(0)} size={64} className="!text-2xl" />
      )}
      <Button size="sm" className="h-9 rounded-[10px]" onClick={() => comingSoon("Photo uploads are coming soon.")}>
        Upload photo
      </Button>
      <Button variant="ghost" size="sm" className="h-9 rounded-[10px] text-fc-ink-3" disabled={!avatarUrl} onClick={() => comingSoon("Removing photos is coming soon.")}>
        Remove
      </Button>
    </div>
  );
}

export default function ProfileView() {
  const { user } = useWorkspace();
  const [savedName, setSavedName] = useState(() => initialName(user));
  const [name, setName] = useState(savedName);

  // The user loads on the client after first render; fill the form once it
  // arrives, unless the person has already started typing.
  const loadedName = initialName(user);
  const lastLoaded = useRef(loadedName);
  useEffect(() => {
    const prev = lastLoaded.current;
    lastLoaded.current = loadedName;
    setSavedName(loadedName);
    setName((current) => (current === prev ? loadedName : current));
  }, [loadedName]);
  const [saving, setSaving] = useState(false);

  const trimmed = name.trim();
  const dirty = trimmed !== savedName.trim();
  const invalid = trimmed.length === 0;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!dirty || invalid || saving) return;
    setSaving(true);
    try {
      const { error } = await createClient().auth.updateUser({ data: { full_name: trimmed } });
      if (error) throw error;
      setSavedName(trimmed);
      setName(trimmed);
      toast.success("Profile saved.");
      // The workspace listens for USER_UPDATED, so the sidebar updates itself.
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsFrame section="profile">
      <SettingsCard as="form" aria-labelledby="profile-heading" onSubmit={onSubmit} noValidate className="flex flex-col gap-5 p-5 md:p-6">
        <SectionHeader id="profile-heading" title="Profile" description="How you appear to your team and reviewers." />
        <ProfilePhoto user={user} />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-4">
          <Field label="Full name" error={invalid && dirty ? "Enter your name." : undefined}>
            <input
              type="text"
              name="full_name"
              autoComplete="name"
              maxLength={MAX_NAME}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={invalid && dirty ? true : undefined}
              className={inputClass}
            />
          </Field>
          <Field label="Work email" hint="Used to sign in. It can’t be changed here.">
            <input
              type="email"
              name="email"
              value={user?.email || ""}
              readOnly
              aria-readonly="true"
              placeholder="you@company.com"
              className={cx(inputClass, "cursor-default bg-fc-panel text-fc-muted focus:border-fc-field focus:shadow-none")}
            />
          </Field>
          <Field label="Role" hint="Coming soon.">
            <input type="text" name="role" disabled placeholder="Founder" className={cx(inputClass, "disabled:cursor-not-allowed disabled:bg-fc-panel")} />
          </Field>
          <Field label="Language" hint="Coming soon.">
            <select name="language" disabled defaultValue="en" className={cx(inputClass, "px-2.5 disabled:cursor-not-allowed disabled:bg-fc-panel")}>
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
          </Field>
        </div>
        <div className="flex justify-end gap-2 border-t border-fc-line-soft pt-4">
          <Button variant="ghost" disabled={!dirty || saving} onClick={() => setName(savedName)}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!dirty || invalid || saving} aria-busy={saving || undefined}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </SettingsCard>
    </SettingsFrame>
  );
}
