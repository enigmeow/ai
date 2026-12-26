import type { ClientModule } from 'claude-code'

import type { Picture } from './pixels'

// `gazes` is her looking left, at you and right, when she may watch the pointer.
type Props = { who: string; picture: Picture; gazes: Picture[] | null; width: number }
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
  const gaze = x === null ? undefined : props.gazes?.[x < 3 ? 0 : x > 5 ? 2 : 1]

  return (
    <Box flexDirection="column" width={props.width}>
      {(gaze ?? props.picture).map(row => (
        <Text wrap="truncate-end">
          {row.map(run => (
            <Text {...(run.color ? { color: run.color } : {})} {...(run.bg ? { backgroundColor: run.bg } : {})}>
              {run.text}
            </Text>
          ))}
        </Text>
      ))}
    </Box>
  )
}

export default LunaView
