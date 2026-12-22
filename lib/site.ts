// lib/site.ts — sitenin sabitleri.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://zihinharitasi.org').replace(/\/$/, '');
export const SITE_NAME = 'Zihin Haritası';
export const AUTHOR_NAME = 'Muhammet Fatih Işık';
export const SITE_DESCRIPTION = 'Muhammet Fatih Işık’ın düşünce yazıları.';

/** Paylaşım görseli (public/og.png). */
export const OG_IMAGE = { url: '/og.png', width: 1200, height: 630, alt: SITE_NAME };
