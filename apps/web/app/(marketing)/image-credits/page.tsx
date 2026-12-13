import Image from "next/image";
import { CAR_IMAGE_CREDITS, CAR_STUDIO_VISUALS } from "@/lib/catalog/car-images";

export default function ImageCreditsPage() {
  return (
    <main className="mx-auto max-w-[1200px] space-y-10 px-4 py-10 sm:px-6">
      <header className="max-w-3xl space-y-3 border-b border-[var(--border)] pb-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
          Catalog Visuals &amp; Credits
        </p>
        <h1 className="text-3xl font-semibold text-[var(--text)]">
          Vehicle Studio Renders &amp; Photo Credits
        </h1>
        <p className="text-sm leading-relaxed text-[var(--muted)]">
          Core high-volume models use clean GroupDrive warm-studio renders with blank plates and
          zero third-party dealership signage. Additional catalog models display Wikimedia Commons
          photographs with source, author, and license information below. Visuals identify the
          vehicle model only and do not imply manufacturer endorsement.
        </p>
      </header>

      <section aria-labelledby="studio-renders-heading" className="space-y-4">
        <div className="space-y-1">
          <h2 id="studio-renders-heading" className="text-xl font-semibold text-[var(--text)]">
            GroupDrive Warm-Studio Renders ({CAR_STUDIO_VISUALS.length} models)
          </h2>
          <p className="text-xs text-[var(--muted)]">
            Custom non-branded studio illustrations on a consistent warm neutral cyclorama stage.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAR_STUDIO_VISUALS.map((item) => (
            <article
              key={item.file}
              className="overflow-hidden rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)]"
            >
              <Image
                src={`/images/cars/${item.file}`}
                alt={`${item.model} studio render`}
                width={1280}
                height={720}
                className="aspect-video w-full object-cover"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              />
              <div className="space-y-1 p-4 text-sm">
                <h3 className="font-semibold text-[var(--text)]">{item.model}</h3>
                <p className="text-xs text-[var(--muted)]">GroupDrive Catalog Studio Asset</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="commons-credits-heading" className="space-y-4">
        <div className="space-y-1">
          <h2 id="commons-credits-heading" className="text-xl font-semibold text-[var(--text)]">
            Additional Wikimedia Commons Photographs ({CAR_IMAGE_CREDITS.length} models)
          </h2>
          <p className="text-xs text-[var(--muted)]">
            Original Creative Commons files resized for responsive delivery.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAR_IMAGE_CREDITS.map((credit) => (
            <article
              key={credit.file}
              className="overflow-hidden rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)]"
            >
              <Image
                src={`/images/cars/${credit.file}`}
                alt={`${credit.model} photo credited to ${credit.author}`}
                width={1280}
                height={960}
                className="aspect-video w-full object-cover"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              />
              <div className="space-y-1 p-4 text-sm">
                <h3 className="font-semibold text-[var(--text)]">{credit.model}</h3>
                <p className="text-xs text-[var(--muted)]">“{credit.title}”</p>
                <p className="text-xs text-[var(--muted)]">
                  Photo by {credit.author} · {credit.license}
                </p>
                <div className="flex flex-wrap gap-x-3 text-xs">
                  <a
                    href={credit.source}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-[var(--accent)] underline underline-offset-2"
                  >
                    Source
                  </a>
                  <a
                    href={credit.licenseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-[var(--accent)] underline underline-offset-2"
                  >
                    License details
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
