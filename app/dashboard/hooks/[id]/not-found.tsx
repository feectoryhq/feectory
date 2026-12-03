import { routes } from "@/libs/dashboard/routes";
import { TopBar } from "@/components/dashboard/AppShell";
import { Button, EmptyState, PageBody } from "@/components/dashboard/ui";
import { HookIcon } from "@/components/dashboard/icons";

export default function HookNotFound() {
  return (
    <>
      <TopBar crumbs={[{ label: "Hooks", href: routes.hooks }, { label: "Not found" }]} />
      <PageBody>
        <EmptyState
          icon={<HookIcon size={26} strokeWidth={1.6} />}
          title="This hook doesn’t exist"
          action={
            <Button variant="primary" href={routes.hooks}>
              Back to hooks
            </Button>
          }
        >
          It may have been removed, or the link is wrong. Pick another opener from the hook library.
        </EmptyState>
      </PageBody>
    </>
  );
}
