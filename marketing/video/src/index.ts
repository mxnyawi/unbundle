import { registerRoot } from "remotion";
import { Root } from "./Root";
import { fontReady } from "./theme";

void fontReady;
registerRoot(Root);
