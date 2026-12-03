import { routes } from "@/libs/dashboard/routes";
import { TopBar } from "@/components/dashboard/AppShell";
import { Button, EmptyState, PageBody } from "@/components/dashboard/ui";
import { SlidesIcon } from "@/components/dashboard/icons";

export default function SlideshowNotFound() {
  return (
    <>
      <TopBar crumbs={[{ label: "Slideshows", href: routes.slideshows }, { label: "Not found" }]} />
      <PageBody>
        <EmptyState
          icon={<SlidesIcon size={26} strokeWidth={1.6} />}
          title="This slideshow doesn’t exist"
          action={
            <Button variant="primary" href={routes.slideshows}>
              Back to slideshows
            </Button>
          }
        >
          It may have been removed, or the link is wrong. Browse the slideshow examples instead.
        </EmptyState>
      </PageBody>
    </>
  );
}
