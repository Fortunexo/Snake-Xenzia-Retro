export const GRID_COLUMNS = 24
export const GRID_ROWS = 32

export type Point = { x: number; y: number }
export type DirectionName = "up" | "down" | "left" | "right"
export type GameStatus = "menu" | "playing" | "paused" | "gameOver"
export type BonusFood = Point & { expiresAt: number }

export type GameData = {
  snake: Point[]
  food: Point
  bonusFood: BonusFood | null
  direction: DirectionName
  directionQueue: DirectionName[]
  score: number
  foodsEaten: number
}

export const DIRECTIONS: Record<DirectionName, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

const SPEEDS = [180, 165, 150, 135, 120, 105, 95, 85]

export function isOpposite(first: DirectionName, second: DirectionName) {
  const a = DIRECTIONS[first]
  const b = DIRECTIONS[second]
  return a.x + b.x === 0 && a.y + b.y === 0
}

function pointKey(point: Point) {
  return `${point.x},${point.y}`
}

export function createFood(snake: Point[], blocked: Point[] = []): Point {
  const occupied = new Set([...snake, ...blocked].map(pointKey))
  const available: Point[] = []

  for (let y = 0; y < GRID_ROWS; y += 1) {
    for (let x = 0; x < GRID_COLUMNS; x += 1) {
      if (!occupied.has(`${x},${y}`)) available.push({ x, y })
    }
  }

  return available[Math.floor(Math.random() * available.length)] ?? { x: 2, y: 2 }
}

function createBonusFood(snake: Point[], food: Point): BonusFood | null {
  const occupied = new Set([...snake, food].map(pointKey))
  const available: Point[] = []

  for (let y = 0; y < GRID_ROWS - 1; y += 1) {
    for (let x = 0; x < GRID_COLUMNS - 1; x += 1) {
      const cells = [
        { x, y },
        { x: x + 1, y },
        { x, y: y + 1 },
        { x: x + 1, y: y + 1 },
      ]
      if (cells.every((cell) => !occupied.has(pointKey(cell)))) available.push({ x, y })
    }
  }

  const position = available[Math.floor(Math.random() * available.length)]
  return position ? { ...position, expiresAt: Date.now() + 5_000 } : null
}

export function getBonusPoints(bonusFood: BonusFood | null) {
  if (!bonusFood) return 0
  return Math.max(0, Math.ceil((bonusFood.expiresAt - Date.now()) / 1_000))
}

export function createInitialGame(): GameData {
  const snake = [
    { x: 12, y: 18 },
    { x: 11, y: 18 },
    { x: 10, y: 18 },
    { x: 9, y: 18 },
  ]

  return {
    snake,
    food: createFood(snake),
    bonusFood: null,
    direction: "right",
    directionQueue: [],
    score: 0,
    foodsEaten: 0,
  }
}

export function queueDirection(game: GameData, next: DirectionName) {
  const previous = game.directionQueue.at(-1) ?? game.direction
  if (next === previous || isOpposite(previous, next) || game.directionQueue.length >= 2) return
  game.directionQueue.push(next)
}

export function getLevel(foodsEaten: number) {
  return Math.min(Math.floor(foodsEaten / 5) + 1, SPEEDS.length)
}

export function getSpeed(foodsEaten: number) {
  return SPEEDS[getLevel(foodsEaten) - 1]
}

export function stepGame(game: GameData) {
  if (game.bonusFood && getBonusPoints(game.bonusFood) === 0) game.bonusFood = null

  const direction = game.directionQueue.shift() ?? game.direction
  game.direction = direction

  const movement = DIRECTIONS[direction]
  const head = game.snake[0]
  const nextHead = { x: head.x + movement.x, y: head.y + movement.y }
  const hitWall =
    nextHead.x < 0 ||
    nextHead.x >= GRID_COLUMNS ||
    nextHead.y < 0 ||
    nextHead.y >= GRID_ROWS
  const ateFood = nextHead.x === game.food.x && nextHead.y === game.food.y
  const ateBonus =
    game.bonusFood !== null &&
    nextHead.x >= game.bonusFood.x &&
    nextHead.x <= game.bonusFood.x + 1 &&
    nextHead.y >= game.bonusFood.y &&
    nextHead.y <= game.bonusFood.y + 1
  const bodyToCheck = ateFood || ateBonus ? game.snake : game.snake.slice(0, -1)
  const hitSelf = bodyToCheck.some(
    (segment) => segment.x === nextHead.x && segment.y === nextHead.y,
  )

  if (hitWall || hitSelf) return { gameOver: true, ateFood: false, bonusPoints: 0 }

  game.snake.unshift(nextHead)
  let bonusPoints = 0
  if (ateFood) {
    game.score += 10
    game.foodsEaten += 1
    const blocked = game.bonusFood
      ? [
          game.bonusFood,
          { x: game.bonusFood.x + 1, y: game.bonusFood.y },
          { x: game.bonusFood.x, y: game.bonusFood.y + 1 },
          { x: game.bonusFood.x + 1, y: game.bonusFood.y + 1 },
        ]
      : []
    game.food = createFood(game.snake, blocked)
    if (game.foodsEaten % 5 === 0 && !game.bonusFood) {
      game.bonusFood = createBonusFood(game.snake, game.food)
    }
  } else if (ateBonus) {
    bonusPoints = getBonusPoints(game.bonusFood)
    game.score += bonusPoints
    game.bonusFood = null
  } else {
    game.snake.pop()
  }

  return { gameOver: false, ateFood, bonusPoints }
}
