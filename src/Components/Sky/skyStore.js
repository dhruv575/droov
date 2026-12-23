// What the page asks the sky to show. Kept outside React so moving the pointer never re-renders a page.
// `open` is the long exposure: rings of light around the star, with the bear up on its hind legs beneath it.
let state = { lit: null, hot: -1, bear: null, look: null, open: false };
export const readSky = () => state;
export const setSky = (patch, quiet) => { state = { ...state, ...patch }; if (!quiet) window.dispatchEvent(new Event('sky')); };

