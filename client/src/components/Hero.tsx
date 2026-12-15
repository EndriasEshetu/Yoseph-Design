import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { YozaWordmark } from './YozaWordmark';

export const Hero = () => {
  return (
    <section className="relative h-[80vh] flex items-end overflow-hidden bg-[#EAF1F6]">
      <h1 className="sr-only">Yoza, Beyond Imagination</h1>

      {/* Hero Image Background */}
      <div className="absolute inset-0 z-0">
        <picture className="block h-full w-full">
          <source
            type="image/webp"
            srcSet="/hero/yoza-hero-768.webp 768w, /hero/yoza-hero-1280.webp 1280w, /hero/yoza-hero-1853.webp 1853w"
            sizes="100vw"
          />
          <img
            src="/hero/yoza-hero-1280.jpg"
            srcSet="/hero/yoza-hero-768.jpg 768w, /hero/yoza-hero-1280.jpg 1280w, /hero/yoza-hero-1853.jpg 1853w"
            sizes="100vw"
            width={1853}
            height={849}
            fetchPriority="high"
            decoding="async"
            alt=""
            className="w-full h-full object-cover"
          />
        </picture>
        <div className="absolute inset-0 bg-black/10" />
      </div>

      <YozaWordmark
        className="absolute left-1/2 top-[18%] z-10 w-[80%] max-w-[360px] -translate-x-1/2 md:left-[5%] md:top-[22%] md:w-[38%] md:max-w-[560px] md:translate-x-0"
        wordmarkColor="#7A1230"
      />

      <div className="container mx-auto px-4 md:px-6 pb-12 md:pb-16 relative z-10">
        <div className="max-w-2xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
          >
            <a 
              href="#collection"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="group bg-primary text-primary-foreground px-8 py-4 text-xs font-bold uppercase tracking-widest inline-flex items-center gap-3 hover:bg-primary-hover transition-all duration-300 shadow-lg hover:shadow-xl"
            >
              Shop The Collection
              <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
            </a>
          </motion.div>
        </div>
      </div>
    </section>
  );
};