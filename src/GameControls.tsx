import type { DirectionName, GameStatus } from "./gameEngine"

type GameControlsProps = {
  status: GameStatus
  onDirection: (direction: DirectionName) => void
  onCenter: () => void
}

function Arrow({ direction }: { direction: DirectionName }) {
  const symbols: Record<DirectionName, string> = {
    up: "▲",
    down: "▼",
    left: "◀",
    right: "▶",
  }
  return <span aria-hidden="true">{symbols[direction]}</span>
}

export default function GameControls({ status, onDirection, onCenter }: GameControlsProps) {
  const centerLabel =
    status === "menu"
      ? "Start game"
      : status === "gameOver"
        ? "Restart game"
        : status === "paused"
          ? "Resume game"
          : "Pause game"

  return (
    <div className="controls-wrap">
      <div className="d-pad" aria-label="Game controls">
        <button
          aria-label="Move up"
          className="d-pad-key d-pad-up"
          onClick={() => onDirection("up")}
          type="button"
        >
          <Arrow direction="up" />
        </button>
        <button
          aria-label="Move left"
          className="d-pad-key d-pad-left"
          onClick={() => onDirection("left")}
          type="button"
        >
          <Arrow direction="left" />
        </button>
        <button className="d-pad-center" onClick={onCenter} type="button" aria-label={centerLabel}>
          <span>OK</span>
        </button>
        <button
          aria-label="Move right"
          className="d-pad-key d-pad-right"
          onClick={() => onDirection("right")}
          type="button"
        >
          <Arrow direction="right" />
        </button>
        <button
          aria-label="Move down"
          className="d-pad-key d-pad-down"
          onClick={() => onDirection("down")}
          type="button"
        >
          <Arrow direction="down" />
        </button>
      </div>
    </div>
  )
}
