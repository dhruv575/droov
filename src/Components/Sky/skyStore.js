// What the page asks the sky to show. Kept outside React so moving the pointer never re-renders a page.
let state = { lit: null, hot: -1, bear: null, look: null };
export const readSky = () => state;
export const setSky = (patch, quiet) => { state = { ...state, ...patch }; if (!quiet) window.dispatchEvent(new Event('sky')); };

