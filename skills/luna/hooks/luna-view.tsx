import type { ClientModule } from 'claude-code'

import { paint, watch } from './cat'

type Props = { rows: string[]; width: number; canWatch: boolean }
type State = { x: number | null }

// Luna as drawn, plus the pointer: she watches it, and a click pets her.
const LunaView: ClientModule<Props, State> = (props, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) {
    surface.setState({ x: null })
    surface.onPointer(event => {
      if (event.type === 'leave') surface.setState({ x: null })
      else if (event.type === 'move' || event.type === 'enter') surface.setState({ x: event.x })
      else if (event.type === 'down') surface.post({ kind: 'pet' })
    })
  }
  const x = surface.state?.x ?? null
  const rows = props.canWatch && x !== null ? watch(x) : props.rows

  return (
    <Box flexDirection="column" width={props.width}>
      {rows.map(row => (
        <Text wrap="truncate-end">
          {paint(row.padEnd(props.width)).map(run => (
            <Text color={run.color}>{run.text}</Text>
          ))}
        </Text>
      ))}
    </Box>
  )
}

export default LunaView
