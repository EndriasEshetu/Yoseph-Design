import { StudioModelGrid } from '../components/StudioModelGrid';
import yosephImage from '../assets/yoseph.webp';
import { useDocumentMetadata } from '../hooks/useDocumentMetadata';
import { SITE_NAME } from '../config/site';

export const StudioPage = () => {
  useDocumentMetadata(
    `3D Design Studio | ${SITE_NAME}`,
    `Explore architectural 3D models and design resources from ${SITE_NAME}.`,
  );

  return (
    <>
      <StudioModelGrid />

      {/* Philosophy Section - Studio */}
      <section className="py-24 bg-neutral-50 relative overflow-hidden">
        <div className="container mx-auto px-4 text-center max-w-3xl">
          <span className="text-[10px] font-bold uppercase tracking-[0.4em] text-muted-foreground block mb-8">
            Studio
          </span>
          <blockquote
            className="text-3xl md:text-4xl lg:text-5xl font-light italic leading-snug text-neutral-800 font-playfair"
          >
            "Every project tells a story of precision, vision and purpose  from concept sketches to fully realized designs."
          </blockquote>
          <div className="mt-10 flex items-center justify-center gap-3">
            <div className="w-12 h-12 rounded-full overflow-hidden bg-neutral-200 shrink-0">
              <img src={yosephImage} alt="Yoseph" width={896} height={1195} loading="lazy" decoding="async" className="w-full h-full object-cover" />
            </div>
            <p className="text-sm font-medium uppercase tracking-widest text-neutral-600">
              {SITE_NAME} Studio
            </p>
          </div>
        </div>
      </section>
    </>
  );
};
