import { useEffect, useRef, type RefObject } from "react";
import { makeTurntable, garmentUnit } from "./turntable";
const circle = 2 * Math.PI;
// Each stop marks the inspected seam or fastening in model space.
const points: Record<string, number[][]> = {
  "shirt-": [
    [0.112, 0.01],
    [0.09, 0.379],
    [0.003, 0.206],
    [0.128, -0.428],
  ],
  "trousers-": [
    [-0.084, -0.09],
    [0.069, 0.471],
    [0.008, 0.479],
    [0.092, -0.464],
  ],
  "": [
    [0.335, -0.037],
    [0.335, -0.07],
    [0.235, -0.442],
  ],
};
// The garment stays whole in frame: it only eases closer at a stop.
const spinZoom = 0.88,
  stopZoom = 0.94;
export const stopFor = (i: number, count: number) =>
  0.4 + i * (0.5 / (count - 1));

// A damped spring: a damping ratio below one overshoots, then settles.
type Spring = { x: number; v: number };
function advance(
  s: Spring,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
) {
  const drag = 2 * damping * Math.sqrt(stiffness);
  const n = Math.max(1, Math.ceil(dt / 0.004)),
    h = dt / n;
  for (let i = 0; i < n; i++) {
    s.v += (-stiffness * (s.x - target) - drag * s.v) * h;
    s.x += s.v * h;
  }
}
const clamp = (value: number, limit: number) =>
  Math.max(-limit, Math.min(limit, value));

export function useTurntable(
  root: RefObject<HTMLElement | null>,
  prefix: string,
  steps: number,
  setStep: (n: number) => void,
) {
  const manual = useRef<(i: number) => void>(() => {});
  useEffect(() => {
    const el = root.current!,
      stage = el.querySelector<HTMLElement>(".craftStage")!;
    const viewer = el.querySelector<HTMLElement>(".turntable")!,
      canvas = viewer.querySelector("canvas")!,
      loupe = viewer.querySelector<HTMLElement>(".craftLoupe")!;
    const photos = Array.from(
      viewer.querySelectorAll<HTMLImageElement>(":scope > img"),
    );
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const stops = points[prefix] ?? [[0, 0]];
    // The macro photo sits on the emptier side of the garment.
    const side = stops[0][0] > 0.2 ? -1 : 1;
    viewer.dataset.side = side > 0 ? "right" : "left";
    let model: ReturnType<typeof makeTurntable>,
      depths = stops.map(() => 0),
      raf = 0,
      disposed = false;
    let offset = 0,
      last = 0,
      drag: number | undefined,
      previous = 0,
      scrolled = window.scrollY,
      kick = 0;
    let selected = -1,
      free = false,
      dragProgress = 0;
    const angle: Spring = { x: 0, v: 0 },
      shift: Spring = { x: 0, v: 0 },
      zoom: Spring = { x: spinZoom, v: 0 },
      bob: Spring = { x: 0, v: 0 },
      px: Spring = { x: stops[0][0], v: 0 },
      py: Spring = { x: stops[0][1], v: 0 },
      pz: Spring = { x: 0, v: 0 };
    function paint(time: number) {
      raf = 0;
      const rect = el.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) {
        kick = 0;
        last = 0;
        return;
      }
      const travel = rect.height - stage.offsetHeight;
      const progress =
        travel > 1 ? Math.max(0, Math.min(1, -rect.top / travel)) : 0;
      const span = steps > 1 ? 0.5 / (steps - 1) : 1;
      if (
        travel > 1 &&
        steps &&
        free &&
        Math.abs(progress - dragProgress) > 0.018
      ) {
        free = false;
        offset = 0;
      }
      const step =
        travel > 1
          ? Math.max(
              0,
              Math.min(steps - 1, Math.round((progress - 0.4) / span)),
            )
          : Math.max(0, selected);
      setStep(step);
      const inspect =
        steps > 0 &&
        (travel > 1 ? progress > 0.32 && progress < 0.97 : selected >= 0) &&
        !free;
      const cw = canvas.clientWidth,
        ch = canvas.clientHeight;
      const unit = garmentUnit(prefix, cw, ch);
      const [tx, ty] = stops[step];
      // Turn the inspected detail a little towards the viewer.
      const yaw = inspect && model ? clamp(-tx * 2.2, 0.3) : 0;
      const goal =
        (travel > 1 ? Math.min(1, progress / (steps ? 0.32 : 1)) * circle : 0) +
        yaw +
        offset;
      const zoomGoal = inspect ? stopZoom : spinZoom;
      // Step aside for the macro photo as far as the frame allows.
      const room = Math.max(
        0,
        (cw / 2 - (unit.width * stopZoom) / 2) / (unit.size * stopZoom),
      );
      const shiftGoal = inspect ? side * Math.min(0.09, room * 0.8) : 0;
      const dt = Math.min(0.064, (time - last) / 1000);
      if (reduced.matches || !last) {
        angle.x = goal;
        shift.x = shiftGoal;
        zoom.x = zoomGoal;
        px.x = tx;
        py.x = ty;
        pz.x = depths[step];
        bob.x = 0;
        angle.v = shift.v = zoom.v = px.v = py.v = pz.v = bob.v = 0;
      } else {
        // Scrolling nudges the garment, which then swings back to rest.
        const push = clamp(kick, 240);
        bob.v += push * 0.00165;
        angle.v += push * 0.003;
        advance(angle, goal, 155, 0.77, dt);
        advance(shift, shiftGoal, 150, 0.5, dt);
        advance(zoom, zoomGoal, 170, 0.72, dt);
        advance(bob, 0, 185, 0.48, dt);
        advance(px, tx, 130, 0.55, dt);
        advance(py, ty, 130, 0.55, dt);
        advance(pz, depths[step], 130, 0.55, dt);
        bob.x = clamp(bob.x, 0.02);
      }
      kick = 0;
      last = time;
      const stretch = clamp(bob.x * 0.7, 0.018);
      model?.draw(
        angle.x,
        shift.x,
        bob.x,
        zoom.x,
        stretch,
        clamp(angle.v * 0.012, 0.09),
      );

      // Pin the callout to the detail as the garment moves beneath it.
      const turn = model ? angle.x : 0;
      const depth = pz.x * Math.cos(turn) - px.x * Math.sin(turn);
      const scale = (unit.size * zoom.x) / (1 - 0.095 * depth);
      const hx =
        cw / 2 +
        (px.x * Math.cos(turn) + pz.x * Math.sin(turn) - shift.x) *
          scale *
          (1 - stretch);
      const hy =
        ch / 2 - (py.x + depth * 0.035 - bob.x) * scale * (1 + stretch);
      const r = (loupe?.offsetWidth ?? 0) / 2;
      const lx = side > 0 ? viewer.clientWidth - r : r;
      const ly = Math.max(r, Math.min(viewer.clientHeight - r, hy));
      const reach =
        Math.abs(lx - hx) - Math.sqrt(Math.max(0, r * r - (ly - hy) ** 2));
      viewer.style.setProperty("--hx", hx.toFixed(1) + "px");
      viewer.style.setProperty("--hy", hy.toFixed(1) + "px");
      viewer.style.setProperty("--lx", lx.toFixed(1) + "px");
      viewer.style.setProperty("--ly", ly.toFixed(1) + "px");
      viewer.style.setProperty("--reach", Math.max(0, reach).toFixed(1) + "px");

      const springs: [Spring, number][] = [
        [angle, goal],
        [shift, shiftGoal],
        [zoom, zoomGoal],
        [bob, 0],
        [px, tx],
        [py, ty],
        [pz, depths[step]],
      ];
      let resting = true;
      for (const [s, target] of springs) {
        if (Math.abs(s.x - target) < 0.0004 && Math.abs(s.v) < 0.004) {
          s.x = target;
          s.v = 0;
        } else resting = false;
      }
      const near =
        Math.abs(angle.x - goal) < 0.08 &&
        Math.abs(shift.x - shiftGoal) < 0.02 &&
        Math.abs(px.x - tx) + Math.abs(py.x - ty) < 0.03;
      viewer.classList.toggle("focusing", inspect);
      viewer.classList.toggle("inspecting", inspect && near);
      const around = (((angle.x / circle) % 1) + 1) % 1;
      const frame = Math.round(around * photos.length) % photos.length;
      photos.forEach((img, i) => img.classList.toggle("active", frame === i));
      viewer.setAttribute("aria-valuenow", String(Math.round(around * 360)));
      viewer.style.setProperty("--turn", Math.round(around * 360) + "deg");
      if (!resting) schedule();
    }
    function schedule() {
      if (!raf) raf = requestAnimationFrame(paint);
    }
    function scroll() {
      kick += window.scrollY - scrolled;
      scrolled = window.scrollY;
      schedule();
    }
    function init() {
      if (disposed) return;
      try {
        model = makeTurntable(canvas, prefix, photos);
      } catch {
        model = undefined;
      }
      depths = stops.map(([x, y]) => model?.depth(x, y) ?? 0);
      viewer.classList.toggle("rendered", !!model);
      schedule();
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        Promise.all(photos.map((photo) => photo.decode()))
          .then(init)
          .catch(() => {
            /* Keep the photo viewer available. */
          });
      },
      { rootMargin: "600px" },
    );
    observer.observe(viewer);
    function lost(e: Event) {
      e.preventDefault();
      model = undefined;
      viewer.classList.remove("rendered");
    }
    function rotate() {
      free = true;
      dragProgress = Math.max(
        0,
        Math.min(
          1,
          -el.getBoundingClientRect().top /
            Math.max(1, el.offsetHeight - stage.offsetHeight),
        ),
      );
    }
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      viewer.setPointerCapture(e.pointerId);
      drag = e.pointerId;
      previous = e.clientX;
    }
    function move(e: PointerEvent) {
      if (drag !== e.pointerId) return;
      rotate();
      offset += ((e.clientX - previous) * circle) / viewer.clientWidth;
      previous = e.clientX;
      schedule();
    }
    function up() {
      drag = undefined;
    }
    function key(e: KeyboardEvent) {
      if (
        ![
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "Home",
          "End",
        ].includes(e.key)
      )
        return;
      e.preventDefault();
      rotate();
      if (e.key === "Home" || e.key === "End")
        offset += (e.key === "End" ? circle : 0) - angle.x;
      else
        offset +=
          ((e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : -1) * circle) /
          24;
      schedule();
    }
    manual.current = (i) => {
      free = false;
      offset = 0;
      selected = i;
      schedule();
    };
    const resize = new ResizeObserver(schedule);
    resize.observe(stage);
    window.addEventListener("scroll", scroll, { passive: true });
    viewer.addEventListener("pointerdown", down);
    viewer.addEventListener("pointermove", move);
    viewer.addEventListener("lostpointercapture", up);
    viewer.addEventListener("keydown", key);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", init);
    schedule();
    return () => {
      disposed = true;
      model?.dispose();
      cancelAnimationFrame(raf);
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener("scroll", scroll);
      viewer.removeEventListener("pointerdown", down);
      viewer.removeEventListener("pointermove", move);
      viewer.removeEventListener("lostpointercapture", up);
      viewer.removeEventListener("keydown", key);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", init);
    };
  }, [root, prefix, steps, setStep]);
  return manual;
}
