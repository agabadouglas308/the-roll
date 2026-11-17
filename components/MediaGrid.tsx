'use client';
import type { PostMedia } from '@/lib/posts';

export default function MediaGrid({ media }: { media: PostMedia[] }) {
  if (!media || media.length === 0) return null;

  const video = media.find(m => m.kind === 'video');
  if (video) {
    return (
      <div className="mt-2 overflow-hidden rounded-xl border" style={{ borderColor: 'var(--line)' }}>
        <video
          src={video.url}
          controls
          playsInline
          preload="metadata"
          className="max-h-[510px] w-full bg-black object-contain"
        />
      </div>
    );
  }

  const images = media.slice(0, 4);

  if (images.length === 1) {
    return (
      <a href={images[0].url} target="_blank" rel="noreferrer"
         className="mt-2 block min-h-[160px] overflow-hidden rounded-xl border bg-[var(--card)]"
         style={{ borderColor: 'var(--line)' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={images[0].url} alt="Post attachment" loading="lazy"
             className="max-h-[510px] w-full object-cover" />
      </a>
    );
  }

  return (
    <div className="mt-2 grid grid-cols-2 gap-1 overflow-hidden rounded-xl">
      {images.map((m, i) => {
        const wide = images.length === 3 && i === 2;
        return (
          <a key={m.id ?? m.url} href={m.url} target="_blank" rel="noreferrer"
             className={`block overflow-hidden border ${wide ? 'col-span-2' : ''}`}
             style={{ borderColor: 'var(--line)' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.url} alt={`Post attachment ${i + 1}`} loading="lazy"
                 className={`w-full object-cover ${wide ? 'aspect-[2/1]' : 'aspect-square'}`} />
          </a>
        );
      })}
    </div>
  );
}
