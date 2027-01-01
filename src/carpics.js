// Sweet Home — the cars that have a realistic picture, from above (Car card) and from the front (Charging card), by their key in CAR_MODELS: drawn by us
// as vector shapes (no photo of the maker's in them). Two images of the same size for each: the car with white paint, and where its paint is
// (white on black), which carPhoto / carFront (carart.js) tint with the car's color. Only the bundle can read them (esbuild, dataurl).
import tucson from './pics/hyundai_tucson.webp';
import tucsonPaint from './pics/hyundai_tucson-paint.webp';
import tucsonSunroof from './pics/hyundai_tucson-sunroof.webp'; // its sunroof open, put over the picture
import tucsonFront from './pics/hyundai_tucson-front.webp';
import tucsonFrontPaint from './pics/hyundai_tucson-front-paint.webp';

export const CAR_PICS = { hyundai_tucson: { car: tucson, paint: tucsonPaint, sunroof: tucsonSunroof, front: { car: tucsonFront, paint: tucsonFrontPaint } } };
