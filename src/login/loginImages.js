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

const EXTENSIONS = ['.png', '.gif', '.jpg', '.jpeg', '.webp'];

// Lookup keeps working after the optimization pipeline converts an image to a
// smaller format (e.g. login-bg-mobile.png -> login-bg-mobile.webp): the
// requested name is tried first, then the same base name in every supported
// extension.
export const findImage = (fileName) => {
  const name = String(fileName).toLowerCase();
  const exact = imagesByName.get(name);
  if (exact) {
    return exact;
  }
  const dot = name.lastIndexOf('.');
  if (dot === -1) {
    return null;
  }
  const base = name.slice(0, dot);
  for (const ext of EXTENSIONS) {
    const candidate = imagesByName.get(`${base}${ext}`);
    if (candidate) {
      return candidate;
    }
  }
  return null;
};
