/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */

/** How much of the picture this device can draw. The program chooses, the player never has to. */
export type Grade = 'full' | 'light' | 'spare';
export interface Quality {
  /** Pixels of the picture for one of the page, and copies of each edge. */
  ratio: number; samples: number;
  shadow: [number, number]; shadowEvery: number;
  /** Steps of the contact shade, of the light in the dust, and of the floor reflection. */
  shade: number; dust: number; mirror: number;
  /** Lamps lit for real over the lane and beside the bays. */
  pools: number; glows: number;
  /** Shortest time between two pictures, in ms. */
  pace: number;
}
export const grades: Record<Grade, Quality> = {
  full: { ratio: 1.5, samples: 4, shadow: [2560, 1792], shadowEvery: 2, shade: 10, dust: 12, mirror: 20, pools: 5, glows: 4, pace: 16 },
  light: { ratio: 1.25, samples: 4, shadow: [1536, 1024], shadowEvery: 3, shade: 6, dust: 7, mirror: 0, pools: 3, glows: 2, pace: 32 },
  spare: { ratio: 0.6, samples: 0, shadow: [1024, 704], shadowEvery: 6, shade: 0, dust: 0, mirror: 0, pools: 2, glows: 0, pace: 90 },
};
const lower: Record<Grade, Grade | null> = { full: 'light', light: 'spare', spare: null };

export interface Device { coarse: boolean; card: string; memory?: number }
/** A picture drawn by the processor starts sober, a phone or a small memory starts light. */
export function firstGrade({ coarse, card, memory = 8 }: Device): Grade {
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)) return 'spare';
  return coarse || memory < 4 || /mali|adreno|powervr|videocore|tegra/i.test(card) ? 'light' : 'full';
}

/** Steps down when pictures stay slow. Never up again during a visit: a picture that hesitates is worse than a sober one. */
export class Governor {
  private times: number[] = [];
  private skip = 25;
  constructor(public grade: Grade) {}
  /** `ms` is the time since the last picture. Returns the new grade when it changes. */
  frame(ms: number): Grade | null {
    if (ms > 400) { this.times = []; return null; }
    if (this.skip > 0) { this.skip--; return null; }
    this.times.push(ms);
    if (this.times.length < 40) return null;
    const middle = [...this.times].sort((a, b) => a - b)[20]!;
    this.times = [];
    const next = middle > (this.grade === 'full' ? 48 : 85) ? lower[this.grade] : null;
    if (!next) return null;
    this.skip = 25;
    return (this.grade = next);
  }
}
export function deviceOf(gl: WebGLRenderingContext | WebGL2RenderingContext): Device {
  const named = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    coarse: window.matchMedia?.('(pointer: coarse)').matches ?? false,
    card: String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ''),
    memory: (navigator as { deviceMemory?: number }).deviceMemory,
  };
}
