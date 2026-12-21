import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStoreSettings } from "@/lib/store-data";
import StoryShell from "../StoryShell";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const store = await getStoreSettings((await params).slug);
  return store ? { title: `About us | ${store.name}`, description: store.about?.slice(0, 150) } : { title: "Not found" };
}

export default async function About({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await getStoreSettings(slug);
  if (!store) notFound();
  const brand = store.primaryColor || "#0c513f";
  return (
    <StoryShell store={store} slug={slug} active="about">
      <p className="text-xs font-extrabold uppercase tracking-widest" style={{ color: brand }}>About us</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{store.name}</h1>
      {store.about ? (
        <div className="mt-6 space-y-4 text-lg font-medium leading-relaxed text-ink/85">
          {store.about.split(/\n+/).map((para, i) => <p key={i}>{para}</p>)}
        </div>
      ) : (
        <p className="mt-6 text-ink/70">Our story is coming soon. Come and taste the food in the meantime.</p>
      )}
      {!!store.highlights?.length && (
        <ul className="mt-10 grid gap-3 sm:grid-cols-2">
          {store.highlights.map((h) => (
            <li key={h} className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-white p-4 font-bold">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: brand }} />{h}
            </li>
          ))}
        </ul>
      )}
      <a href={`/s/${slug}`} className="mt-10 inline-flex rounded-2xl px-6 py-3 font-extrabold text-white" style={{ background: brand }}>See the menu</a>
    </StoryShell>
  );
}
