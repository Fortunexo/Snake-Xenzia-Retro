import { useEffect, useRef } from "react"
import {
  DIRECTIONS,
  GRID_COLUMNS,
  GRID_ROWS,
  type GameData,
  type GameStatus,
} from "./gameEngine"

type GameCanvasProps = {
  game: GameData
  status: GameStatus
  frame: number
}

export default function GameCanvas({ game, status, frame }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const container = frameRef.current
    if (!canvas || !container) return

    const render = () => {
      const cssWidth = Math.floor(container.clientWidth)
      const cssHeight = Math.floor((cssWidth * GRID_ROWS) / GRID_COLUMNS)
      const dpr = Math.min(window.devicePixelRatio || 1, 3)
      canvas.style.width = `${cssWidth}px`
      canvas.style.height = `${cssHeight}px`
      canvas.width = Math.floor(cssWidth * dpr)
      canvas.height = Math.floor(cssHeight * dpr)

      const context = canvas.getContext("2d")
      if (!context) return

      context.imageSmoothingEnabled = false
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      context.fillStyle = "#c7d6a3"
      context.fillRect(0, 0, cssWidth, cssHeight)

      const cell = cssWidth / GRID_COLUMNS
      const pixelInset = Math.max(0.6, cell * 0.08)

      context.fillStyle = "#344a25"
      game.snake.forEach((segment, index) => {
        const x = Math.round(segment.x * cell)
        const y = Math.round(segment.y * cell)
        const nextX = Math.round((segment.x + 1) * cell)
        const nextY = Math.round((segment.y + 1) * cell)
        context.fillRect(x, y, nextX - x, nextY - y)

        if (index === 0) {
          const direction = DIRECTIONS[game.direction]
          const eyeSize = Math.max(1, Math.floor(cell * 0.16))
          const eyeX =
            direction.x > 0
              ? nextX - eyeSize * 2
              : direction.x < 0
                ? x + eyeSize
                : x + Math.floor((nextX - x) / 2)
          const eyeY =
            direction.y > 0
              ? nextY - eyeSize * 2
              : direction.y < 0
                ? y + eyeSize
                : y + Math.floor((nextY - y) / 2)
          context.fillStyle = "#c7d6a3"
          context.fillRect(eyeX, eyeY, eyeSize, eyeSize)
          context.fillStyle = "#344a25"
        }
      })

      const foodX = Math.round(game.food.x * cell)
      const foodY = Math.round(game.food.y * cell)
      const foodRight = Math.round((game.food.x + 1) * cell)
      const foodBottom = Math.round((game.food.y + 1) * cell)
      const blink = status !== "playing" || Math.floor(Date.now() / 360) % 2 === 0
      if (blink) {
        context.fillRect(
          foodX + pixelInset,
          foodY + pixelInset,
          foodRight - foodX - pixelInset * 2,
          foodBottom - foodY - pixelInset * 2,
        )
        context.clearRect(
          foodX + (foodRight - foodX) * 0.38,
          foodY + (foodBottom - foodY) * 0.38,
          (foodRight - foodX) * 0.24,
          (foodBottom - foodY) * 0.24,
        )
      }

      if (game.bonusFood) {
        const bonusX = Math.round(game.bonusFood.x * cell)
        const bonusY = Math.round(game.bonusFood.y * cell)
        const bonusRight = Math.round((game.bonusFood.x + 2) * cell)
        const bonusBottom = Math.round((game.bonusFood.y + 2) * cell)
        context.fillStyle = "#24351b"
        context.fillRect(
          bonusX + pixelInset,
          bonusY + pixelInset,
          bonusRight - bonusX - pixelInset * 2,
          bonusBottom - bonusY - pixelInset * 2,
        )
        context.fillStyle = "#c7d6a3"
        const cutout = Math.max(2, Math.floor(cell * 0.35))
        context.fillRect(bonusX, bonusY, cutout, cutout)
        context.fillRect(bonusRight - cutout, bonusBottom - cutout, cutout, cutout)
        context.fillStyle = "#344a25"
      }

      context.strokeStyle = "#607a42"
      context.lineWidth = Math.max(1, Math.floor(dpr) / dpr)
      context.strokeRect(0.5, 0.5, cssWidth - 1, cssHeight - 1)
    }

    render()
    const observer = new ResizeObserver(render)
    observer.observe(container)
    return () => observer.disconnect()
  }, [frame, game, status])

  return (
    <div className="game-canvas-frame" ref={frameRef}>
      <canvas
        ref={canvasRef}
        aria-label="Snake game board"
        className="game-canvas"
        role="img"
      />
    </div>
  )
}
