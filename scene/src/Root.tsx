import React from "react";
import { Composition } from "remotion";
import { Survive } from "./Survive";
import { FPS, Props } from "./engine/plan";
const demo: Props = { plan: { id: "demo", lines: ["You have ten seconds."], shots: [{ line: 0, cam: "wide" }] }, words: [{ w: "In", line: 0, s: 0, e: 0.3 }], total: 60 };
export const Root: React.FC = () => (
  <Composition id="Survive" component={Survive as any} fps={FPS} width={1080} height={1920} durationInFrames={60}
    defaultProps={demo} calculateMetadata={({ props }) => ({ durationInFrames: (props as Props).total })} />
);
