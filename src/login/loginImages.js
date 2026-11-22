// Build-time catalogue of the raster images shipped in src/resources/images.
// import.meta.glob only matches files that actually exist, so a lookup for a
// missing image simply returns null and the caller keeps the default styling.

const images = import.meta.glob('../resources/images/*.{png,gif,jpg,jpeg,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
});

const imagesByName = new Map(
  Object.entries(images).map(([path, url]) => [path.split('/').pop().toLowerCase(), url]),
);

export const findImage = (fileName) => imagesByName.get(String(fileName).toLowerCase()) ?? null;
