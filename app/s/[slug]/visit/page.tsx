import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MapPin, Clock, Phone, Navigation } from "lucide-react";
import { getStoreSettings } from "@/lib/store-data";
import StoryShell from "../StoryShell";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const store = await getStoreSettings((await params).slug);
  return store ? { title: `Visit us | ${store.name}`, description: store.address ? `Find ${store.name} at ${store.address}.` : undefined } : { title: "Not found" };
}

export default async function Visit({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await getStoreSettings(slug);
  if (!store) notFound();
  const brand = store.primaryColor || "#0c513f";
  const card = "flex items-start gap-3 rounded-2xl border border-ink/10 bg-white p-5";
  return (
    <StoryShell store={store} slug={slug} active="visit">
      <p className="text-xs font-extrabold uppercase tracking-widest" style={{ color: brand }}>Visit us</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Come and eat with us</h1>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className={card}><MapPin className="mt-0.5 shrink-0" style={{ color: brand }} /><div><p className="font-extrabold">Address</p><p className="text-ink/80">{store.address || "Ask us for directions."}</p>{store.mapLink && <a href={store.mapLink} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-sm font-extrabold underline" style={{ color: brand }}><Navigation size={14} /> Get directions</a>}</div></div>
        <div className={card}><Phone className="mt-0.5 shrink-0" style={{ color: brand }} /><div><p className="font-extrabold">Phone</p>{store.phone ? <a href={`tel:${store.phone.replace(/\s+/g, "")}`} className="text-ink/80 underline">{store.phone}</a> : <p className="text-ink/70">Not added yet</p>}</div></div>
        <div className={card}><Clock className="mt-0.5 shrink-0" style={{ color: brand }} /><div><p className="font-extrabold">Opening hours</p><p className="text-ink/80">Online ordering follows our opening hours. Check the menu page to see if we are open now.</p></div></div>
        {store.visitNote && <div className={card}><MapPin className="mt-0.5 shrink-0" style={{ color: brand }} /><div><p className="font-extrabold">Good to know</p><p className="whitespace-pre-line text-ink/80">{store.visitNote}</p></div></div>}
      </div>
    </StoryShell>
  );
}
