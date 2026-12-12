import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/libs/supabase/server";
import { getCatalog } from "@/libs/catalog/server";
import type { LibraryItem } from "@/types/dashboard";
import { VideoThumb } from "@/components/dashboard/AdCard";
import { AppBadge, Tag } from "@/components/dashboard/ui";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Row returned by the get_shared_collection database function.
interface SharedCollection {
  name: string;
  description: string | null;
  item_ids: string[];
  updated_at: string;
}

interface SharedCollectionPageProps {
  params: Promise<{ token: string }>;
}

// Anyone with the link can read the collection, signed in or not. The
// database function returns it only while its owner keeps sharing on.
const getShared = cache(async (token: string): Promise<SharedCollection | null> => {
  if (!UUID.test(token)) return null;
  const { data, error } = await (await createClient()).rpc("get_shared_collection", { p_token: token });
  if (error) throw error;
  return data;
});

export async function generateMetadata({ params }: SharedCollectionPageProps): Promise<Metadata> {
  const { token } = await params;
  const collection = await getShared(token);
  return {
    title: collection ? `${collection.name} · Feectory` : "Collection not found · Feectory",
    robots: { index: false, follow: false },
  };
}

function SharedCard({ item }: { item: LibraryItem }) {
  return (
    <article className="flex w-full flex-col overflow-hidden rounded-[14px] border border-fc-line bg-white">
      <VideoThumb item={item} showPlay={false} captionClass="text-sm leading-5 sm:text-[17px] sm:leading-[23px]" />
      <div className="flex flex-col gap-2.5 px-3 pb-3 pt-3 sm:px-3.5 sm:pt-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <AppBadge initial={item.initial} color={item.appColor} />
          <span className="truncate text-[13px] font-medium text-fc-ink-2">{item.app}</span>
          <Tag className="ml-auto hidden h-[22px] sm:inline-flex">{item.platform}</Tag>
        </div>
        <p className="m-0 truncate text-sm font-medium leading-5">“{item.hook}”</p>
        <span className="truncate text-xs text-fc-muted">
          {item.format} · {item.date}
          {item.advertiser && ` · ${item.advertiser}`}
        </span>
        {item.sourceUrl && (
          <a
            href={item.sourceUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="self-start text-xs font-medium text-fc-accent-ink underline-offset-2 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent"
          >
            View original on {item.platform}
          </a>
        )}
      </div>
    </article>
  );
}

export default async function SharedCollectionPage({ params }: SharedCollectionPageProps) {
  const { token } = await params;
  const collection = await getShared(token);
  if (!collection) notFound();

  const catalog = await getCatalog();
  const itemById = new Map(catalog.items.map((i) => [i.id, i]));
  const items = collection.item_ids.map((id) => itemById.get(id)).filter((item): item is LibraryItem => Boolean(item));
  const updated = new Date(collection.updated_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  return (
    <div className="min-h-screen bg-white text-fc-ink">
      <header className="flex h-16 items-center justify-between border-b border-fc-line px-4 md:px-6 lg:px-10">
        <Link href="/" className="inline-flex items-center gap-2.5 text-[15px] font-semibold text-fc-ink no-underline">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" width={15} height={25} alt="" aria-hidden="true" />
          Feectory
        </Link>
        <Tag>Shared collection</Tag>
      </header>
      <main className="mx-auto flex w-full max-w-[1240px] flex-col gap-7 px-4 pb-16 pt-6 md:px-6 md:pt-9 lg:px-10">
        <div className="flex flex-col gap-1.5">
          <h1 className="m-0 wrap-break-word text-[26px] font-semibold leading-8 tracking-[-0.02em] md:text-[32px] md:leading-10">{collection.name}</h1>
          <p className="m-0 max-w-[640px] text-[15px] leading-[22px] text-fc-muted">
            {collection.description ? `${collection.description} ` : ""}
            {items.length} {items.length === 1 ? "item" : "items"} · Updated {updated}
          </p>
        </div>
        {items.length === 0 ? (
          <p className="m-0 rounded-2xl border border-fc-line bg-fc-panel px-6 py-12 text-center text-sm text-fc-muted">This collection is empty.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(232px,1fr))] sm:gap-6">
            {items.map((item) => (
              <SharedCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
