import { useCallback, useEffect, useRef, useState } from "react"
import GameCanvas from "./GameCanvas"
import GameControls from "./GameControls"
import {
  createInitialGame,
  getBonusPoints,
  getLevel,
  getSpeed,
  queueDirection,
  stepGame,
  type DirectionName,
  type GameStatus,
} from "./gameEngine"

const HIGH_SCORE_KEY = "snake-xenzia-high-score"
const SOUND_KEY = "snake-xenzia-sound"

function loadNumber(key: string) {
  try {
    return Number.parseInt(localStorage.getItem(key) ?? "0", 10) || 0
  } catch {
    return 0
  }
}

function loadSoundPreference() {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off"
  } catch {
    return true
  }
}

function formatScore(value: number) {
  return value.toString().padStart(4, "0")
}

export default function App() {
  const gameRef = useRef(createInitialGame())
  const audioRef = useRef<AudioContext | null>(null)
  const pausedAtRef = useRef<number | null>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const statusRef = useRef<GameStatus>("menu")
  const [status, setStatusState] = useState<GameStatus>("menu")
  const [frame, setFrame] = useState(0)
  const [highScore, setHighScore] = useState(() => loadNumber(HIGH_SCORE_KEY))
  const [soundOn, setSoundOn] = useState(loadSoundPreference)

  const setStatus = useCallback((next: GameStatus) => {
    statusRef.current = next
    setStatusState(next)
  }, [])

  const beep = useCallback(
    (tone: "start" | "eat" | "pause" | "over" | "press") => {
      if (!soundOn) return
      try {
        const AudioContextClass = window.AudioContext
        const audio = audioRef.current ?? new AudioContextClass()
        audioRef.current = audio
        const oscillator = audio.createOscillator()
        const gain = audio.createGain()
        const now = audio.currentTime
        const frequencies = { start: 520, eat: 760, pause: 380, over: 170, press: 440 }
        const durations = { start: 0.12, eat: 0.07, pause: 0.08, over: 0.28, press: 0.04 }
        oscillator.type = "square"
        oscillator.frequency.setValueAtTime(frequencies[tone], now)
        if (tone === "over") oscillator.frequency.exponentialRampToValueAtTime(90, now + 0.28)
        gain.gain.setValueAtTime(0.035, now)
        gain.gain.exponentialRampToValueAtTime(0.001, now + durations[tone])
        oscillator.connect(gain).connect(audio.destination)
        oscillator.start(now)
        oscillator.stop(now + durations[tone])
      } catch {
        // Audio is an optional enhancement and can fail safely.
      }
    },
    [soundOn],
  )

  const persistHighScore = useCallback((score: number) => {
    setHighScore((current) => {
      const next = Math.max(current, score)
      if (next !== current) {
        try {
          localStorage.setItem(HIGH_SCORE_KEY, String(next))
        } catch {
          // The game remains playable when storage is unavailable.
        }
      }
      return next
    })
  }, [])

  const startGame = useCallback(() => {
    gameRef.current = createInitialGame()
    setStatus("playing")
    setFrame((value) => value + 1)
    beep("start")
  }, [beep, setStatus])

  const togglePause = useCallback(() => {
    if (statusRef.current === "playing") {
      pausedAtRef.current = Date.now()
      setStatus("paused")
      beep("pause")
    } else if (statusRef.current === "paused") {
      if (pausedAtRef.current && gameRef.current.bonusFood) {
        gameRef.current.bonusFood.expiresAt += Date.now() - pausedAtRef.current
      }
      pausedAtRef.current = null
      setStatus("playing")
      beep("start")
    }
  }, [beep, setStatus])

  const goToMenu = useCallback(() => {
    persistHighScore(gameRef.current.score)
    gameRef.current = createInitialGame()
    setStatus("menu")
    setFrame((value) => value + 1)
  }, [persistHighScore, setStatus])

  const changeDirection = useCallback(
    (direction: DirectionName) => {
      if (statusRef.current !== "playing") return
      queueDirection(gameRef.current, direction)
      beep("press")
    },
    [beep],
  )

  const handleCenter = useCallback(() => {
    if (statusRef.current === "menu" || statusRef.current === "gameOver") startGame()
    else togglePause()
  }, [startGame, togglePause])

  useEffect(() => {
    if (status !== "playing") return

    let timeoutId = 0
    const runStep = () => {
      const result = stepGame(gameRef.current)
      setFrame((value) => value + 1)

      if (result.ateFood || result.bonusPoints > 0) {
        persistHighScore(gameRef.current.score)
        beep("eat")
      }
      if (result.gameOver) {
        persistHighScore(gameRef.current.score)
        setStatus("gameOver")
        beep("over")
        return
      }

      timeoutId = window.setTimeout(runStep, getSpeed(gameRef.current.foodsEaten))
    }

    timeoutId = window.setTimeout(runStep, getSpeed(gameRef.current.foodsEaten))
    return () => window.clearTimeout(timeoutId)
  }, [beep, persistHighScore, setStatus, status])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const keyDirections: Record<string, DirectionName> = {
        ArrowUp: "up",
        w: "up",
        W: "up",
        ArrowDown: "down",
        s: "down",
        S: "down",
        ArrowLeft: "left",
        a: "left",
        A: "left",
        ArrowRight: "right",
        d: "right",
        D: "right",
      }
      const direction = keyDirections[event.key]

      if (direction && statusRef.current === "playing") {
        event.preventDefault()
        changeDirection(direction)
      } else if (event.key === "Enter") {
        if (statusRef.current === "menu" || statusRef.current === "gameOver") {
          event.preventDefault()
          startGame()
        }
      } else if (event.code === "Space") {
        if (statusRef.current === "playing" || statusRef.current === "paused") {
          event.preventDefault()
          togglePause()
        }
      } else if (event.key === "Escape") {
        if (statusRef.current === "playing") togglePause()
        else if (statusRef.current === "paused" || statusRef.current === "gameOver") goToMenu()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [changeDirection, goToMenu, startGame, togglePause])

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden && statusRef.current === "playing") {
        pausedAtRef.current = Date.now()
        setStatus("paused")
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange)
    return () => document.removeEventListener("visibilitychange", onVisibilityChange)
  }, [setStatus])

  const handleSoundToggle = () => {
    const next = !soundOn
    setSoundOn(next)
    try {
      localStorage.setItem(SOUND_KEY, next ? "on" : "off")
    } catch {
      // Preference persistence is optional.
    }
    if (next) window.setTimeout(() => beep("press"), 0)
  }

  const handleTouchStart = (event: React.TouchEvent) => {
    const touch = event.changedTouches[0]
    touchStartRef.current = { x: touch.clientX, y: touch.clientY }
  }

  const handleTouchEnd = (event: React.TouchEvent) => {
    const start = touchStartRef.current
    if (!start) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    touchStartRef.current = null
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return
    changeDirection(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up")
  }

  const game = gameRef.current
  const level = getLevel(game.foodsEaten)

  return (
    <main className="app-shell">
      <section
        aria-label="Snake Xenzia retro game"
        className="game-unit"
        onTouchEnd={handleTouchEnd}
        onTouchStart={handleTouchStart}
      >
        <div className="screen-bezel">
          <div className="lcd">
            <header className="game-header">
              <div>
                <span>SCORE</span>
                <strong>{formatScore(game.score)}</strong>
              </div>
              <p>SNAKE II</p>
              <div>
                <span>BEST</span>
                <strong>{formatScore(highScore)}</strong>
              </div>
            </header>

            <div className="board-wrap">
              <GameCanvas frame={frame} game={game} status={status} />

              {status !== "playing" && (
                <div className="screen-overlay">
                  {status === "menu" && (
                    <>
                      <p className="overlay-kicker">CLASSIC GAME</p>
                      <h1>SNAKE<br />XENZIA</h1>
                      <div className="pixel-snake" aria-hidden="true">■ ■ ■ ■◆</div>
                      <button onClick={startGame} type="button">START GAME</button>
                      <small>PRESS ENTER OR TAP START</small>
                    </>
                  )}
                  {status === "paused" && (
                    <>
                      <p className="overlay-kicker">GAME HALTED</p>
                      <h2>PAUSED</h2>
                      <button onClick={togglePause} type="button">RESUME</button>
                      <small>SPACE OR OK TO CONTINUE</small>
                    </>
                  )}
                  {status === "gameOver" && (
                    <>
                      <p className="overlay-kicker">FINAL SCORE {formatScore(game.score)}</p>
                      <h2 className="game-over-title">GAME OVER</h2>
                      <button onClick={startGame} type="button">RESTART</button>
                      <button className="text-button" onClick={goToMenu} type="button">MAIN MENU</button>
                    </>
                  )}
                </div>
              )}
            </div>

            <footer className="lcd-footer">
              <span>LEVEL {level}</span>
              <span>
                {game.bonusFood
                  ? `BONUS ${getBonusPoints(game.bonusFood)}`
                  : status === "playing"
                    ? "RUNNING"
                    : status.replace(/([A-Z])/g, " $1").toUpperCase()}
              </span>
              <button
                aria-label={soundOn ? "Mute sound" : "Turn sound on"}
                onClick={handleSoundToggle}
                type="button"
              >
                SND {soundOn ? "ON" : "OFF"}
              </button>
            </footer>
          </div>
        </div>

        <GameControls onCenter={handleCenter} onDirection={changeDirection} status={status} />
      </section>
      <p className="desktop-hint">ARROWS / WASD TO MOVE · SPACE TO PAUSE</p>
    </main>
  )
}
