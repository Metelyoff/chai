/** Date of the build, set in vite.config.js. */
declare const __BUILD_DATE__: string

declare module 'zzfx' {
  export function zzfx(...parameters: (number | undefined)[]): AudioBufferSourceNode
  export const ZZFX: { audioContext: AudioContext; volume: number }
}

declare module 'canvas-confetti' {
  interface Options {
    particleCount?: number
    angle?: number
    spread?: number
    startVelocity?: number
    decay?: number
    gravity?: number
    ticks?: number
    origin?: { x?: number; y?: number }
    colors?: string[]
    scalar?: number
    disableForReducedMotion?: boolean
  }
  interface Confetti {
    (options?: Options): Promise<null> | null
    reset(): void
  }
  const confetti: Confetti & {
    create(canvas: HTMLCanvasElement, options?: { resize?: boolean; useWorker?: boolean }): Confetti
  }
  export default confetti
}
