import { Composition } from "remotion";
import { A_SECONDS, PriceTags } from "./A-PriceTags";
import { LAUNCH_SECONDS, Launch } from "./Launch";
import { B_SECONDS, Questions } from "./B-Questions";
import { C_SECONDS, Receipt } from "./C-Receipt";

const FPS = 30;
const WIDE = { width: 1920, height: 1080, fps: FPS };

export const Root = () => (
  <>
    <Composition id="Launch" component={Launch} durationInFrames={Math.round(LAUNCH_SECONDS * FPS)} {...WIDE} />
    <Composition id="A-PriceTags" component={PriceTags} durationInFrames={Math.round(A_SECONDS * FPS)} {...WIDE} />
    <Composition id="B-Questions" component={Questions} durationInFrames={Math.round(B_SECONDS * FPS)} {...WIDE} />
    <Composition id="C-Receipt" component={Receipt} durationInFrames={Math.round(C_SECONDS * FPS)} {...WIDE} />
  </>
);
