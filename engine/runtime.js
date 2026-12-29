// One clock, resize, and frame loop.
// ?t=12.5 freezes the clock, ?demo=1 plays the story by itself, ?system=cache picks a system file.
const q = new URLSearchParams(location.search);
export const mode = { demo: q.get('demo') === '1', t: q.has('t') && isFinite(+q.get('t')) ? +q.get('t') : null, system: q.get('system') || 'queue' };
export function run({ renderer, scene, camera, update, after, resized }) {
  const info = window.__stackmarbles = { ready: false, fps: 0, T: 0, hold: null }   // set hold to a time to record frame by frame;
  const size = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); resized(); };
  addEventListener('resize', size); size();
  let start = null, frames = 0, mark = 0;
  renderer.setAnimationLoop((ms) => {
    start ??= ms; const T = info.hold ?? mode.t ?? (ms - start) / 1000;
    update(T); renderer.render(scene, camera); after();
    info.T = T; info.ready = true; frames++;
    if (ms - mark >= 1000) { info.fps = Math.round(frames * 1000 / (ms - mark)); frames = 0; mark = ms; }
  });
}
