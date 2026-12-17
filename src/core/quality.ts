/** Keep the original high-resolution assets for offline capture and explicit high quality. */
const params = new URLSearchParams(location.search);
export const realtime = !params.has('shot') && !params.has('cinematic') && params.get('quality') !== 'high';
