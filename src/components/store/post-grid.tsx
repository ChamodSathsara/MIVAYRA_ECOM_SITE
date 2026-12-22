import Link from "next/link";
import { Img } from "@/components/image";
import { href, pick, type Locale } from "@/i18n";
import { formatDate } from "@/lib/utils";
import type { PostCard } from "@/server/data";

export const PostGrid = ({ posts, locale }: { posts: PostCard[]; locale: Locale }) => (
  <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
    {posts.map((p) => (
      <li key={p.id} className="group relative">
        <div className="relative aspect-[3/2] overflow-hidden bg-blush">{p.cover && <Img src={p.cover} alt={p.coverAlt ?? ""} fill sizes="(min-width:1024px) 30vw, (min-width:640px) 45vw, 94vw" className="object-cover" />}</div>
        <h3 className="mt-4 font-display text-2xl leading-tight"><Link href={href(locale, `/blog/${p.slug}`)} className="after:absolute after:inset-0 group-hover:text-burgundy">{pick(locale, p.titleEn, p.titleSi)}</Link></h3>
        <p className="mt-2 line-clamp-3 text-muted">{pick(locale, p.excerptEn, p.excerptSi)}</p>
        <time dateTime={p.publishAt} className="mt-2 block text-[0.95rem] text-muted">{formatDate(p.publishAt, locale)}</time>
      </li>
    ))}
  </ul>
);
