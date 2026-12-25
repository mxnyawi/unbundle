import { Composition } from "remotion";
import { H, REELS, ROLL, SHAKE, SUB, W } from "./beats";
import { ComesWith } from "./ComesWith";
import { SausageRoll } from "./SausageRoll";
import { Shake } from "./Shake";

const size = { width: W, height: H, fps: SUB };

export const Shorts = () => (
  <>
    <Composition id="shake" component={Shake} durationInFrames={Math.round(SHAKE.len * SUB)} {...size} />
    <Composition id="comes-with" component={ComesWith} durationInFrames={Math.round(REELS.len * SUB)} {...size} />
    <Composition id="sausage-roll" component={SausageRoll} durationInFrames={Math.round(ROLL.len * SUB)} {...size} />
  </>
);
