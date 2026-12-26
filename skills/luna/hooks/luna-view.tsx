import type { ClientModule } from 'claude-code'

import type { Fur } from '../types'
import { paint, watch } from './cat'

type Props = { who: string; fur: Fur; rows: string[]; width: number; canWatch: boolean }
type State = { x: number | null }

// A cat as drawn, plus the pointer: she watches it, and a click tells the mod.
const LunaView: ClientModule<Props, State> = (props, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) {
    surface.setState({ x: null })
    surface.onPointer(event => {
      if (event.type === 'leave') surface.setState({ x: null })
      else if (event.type === 'move' || event.type === 'enter') surface.setState({ x: event.x })
      else if (event.type === 'down') surface.post({ clicked: props.who })
    })
  }
  const x = surface.state?.x ?? null
  const rows = props.canWatch && x !== null ? watch(x) : props.rows

  return (
    <Box flexDirection="column" width={props.width}>
      {rows.map((row, place) => (
        <Text wrap="truncate-end">
          {paint(row.padEnd(props.width), props.fur, place).map(run => (
            <Text color={run.color}>{run.text}</Text>
          ))}
        </Text>
      ))}
    </Box>
  )
}

export default LunaView
