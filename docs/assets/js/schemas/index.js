import * as ddpm from "./ddpm.js";
import * as ae from "./autoencodeurs.js";
import * as ldm from "./ldm.js";
import * as cn from "./controlnet.js";
import * as dit from "./dit.js";
import * as evo from "./evolution.js";
import * as video from "./video.js";
import * as sd from "./sd.js";

export const schemas = {};
for (const m of [ddpm, ae, ldm, cn, dit, evo, video, sd]) for (const s of Object.values(m)) schemas[s.id] = s;
