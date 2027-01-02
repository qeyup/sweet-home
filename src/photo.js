// The picture of the 3D view a card opens with (panels/startview.js): what was seen when it was left, shown at once while the
// house is built under it. Pure: what is kept in the browser and when it can be shown.
export const PHOTO_W = 1600; // at most this wide
// a short fingerprint of the card's config: another house, another picture
export const configMark = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return `${s.length.toString(36)}.${h.toString(36)}`; };
// what was kept, if it is this card's picture of the very view it opens on and about the shape of its window (`shape`:
// width / height, 0 when not known yet)
export const photoOk = (text, { mark, view, shape = 0 }) => {
  let p = null; try { p = JSON.parse(text || 'null'); } catch (e) { return null; }
  if (!p || typeof p !== 'object' || !view || p.mark !== mark || p.view !== view || !/^data:image\/webp;base64,[\w+/=]+$/.test(p.img || '') || !(p.shape > 0)) return null;
  if (shape > 0 && Math.abs(shape / p.shape - 1) > 0.15) return null;
  return p;
};
