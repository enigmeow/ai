export type Mood = 'idle' | 'happy' | 'puffed' | 'purring' | 'eating' | 'stretching' | 'asleep'
export type Look = { mood: Mood; frame: number; line: string }

// Where she is on an outing, in cells: in from the right edge, up from the prompt.
export type Spot = { right: number; up: number; pose: 'left' | 'right' | 'climb' | 'sit' }

declare module 'claude-code' {
  interface PluginState {
    luna: { look: Shaped<Look>; isHidden: boolean; spot: Spot | null; hasMouse: boolean }
  }
}
