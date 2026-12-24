import { useEffect, useRef, useState } from "react";
import type { CarScene, Light } from "../car/scene";
import { Text } from "./kit";

/** The car on the play page. Its lamps show whether the game is off, about to start or running. */
export function Car({ light }: { light: Light }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<CarScene | null>(null);
  const before = useRef<Light>("off");
  const wanted = useRef(light);
  wanted.current = light;
  const [damaged, setDamaged] = useState(false);

  useEffect(() => {
    let gone = false;
    void import("../car/scene")
      .then(({ createCar }) => {
        if (gone) return;
        scene.current = createCar(canvas.current!, { still: matchMedia("(prefers-reduced-motion: reduce)").matches, onDamage: setDamaged });
        scene.current.light(wanted.current);
        canvas.current!.dataset.ready = "";
      })
      .catch(() => {
        // No graphics support: the page works without the car
      });
    return () => {
      gone = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    scene.current?.light(light, light === "on" && before.current !== "on");
    before.current = light;
  }, [light]);

  return (
    <>
      <canvas ref={canvas} aria-hidden className="car absolute inset-0 size-full touch-none" />
      {damaged && <Text className="fade absolute right-6 bottom-4 z-10" onClick={() => scene.current?.repair()}>Repair the car</Text>}
    </>
  );
}
