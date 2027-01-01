// Sweet Home — the cars that have a realistic picture from above (Car card), by their key in CAR_MODELS: rendered from a
// model of our own (no photo of the maker's). Two images of the same size: the car with white paint, and where its paint is
// (white on black), which carPhoto (carart.js) tints with the car's color. Only the bundle can read them (esbuild, dataurl).
import tucson from './pics/hyundai_tucson.webp';
import tucsonPaint from './pics/hyundai_tucson-paint.webp';

export const CAR_PICS = { hyundai_tucson: { car: tucson, paint: tucsonPaint } };
