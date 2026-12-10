import Phaser from "phaser";

export interface MapResult {
    walls: Phaser.Physics.Arcade.StaticGroup;
    spawn: { x: number; y: number };
    width: number;
    height: number;
}

export const MAP_WIDTH = 1800;
export const MAP_HEIGHT = 1100;

// Карта режется на клетки. ВСЕ координаты планировки должны быть кратны TILE.
const TILE = 20;
const WALL_CELLS = 2; // толщина стен в клетках (2 * 20 = 40px)
const COLS = MAP_WIDTH / TILE;
const ROWS = MAP_HEIGHT / TILE;

// Вся статика (пол, стены, мебель) один раз "запекается" в одну текстуру
const TEXTURE_KEY = "among-us-map-static";

type G = Phaser.GameObjects.Graphics;

// ---------------------------------------------------------
// ЦВЕТА И ТЕМЫ КОМНАТ
// ---------------------------------------------------------

interface Theme {
    base: number;
    alt: number;
    accent: number;
}

const THEME_CORRIDOR: Theme = { base: 0x262e36, alt: 0x2b343d, accent: 0x65d6c5 };
const THEME_OXYGEN: Theme = { base: 0x24404a, alt: 0x284752, accent: 0x5fd4e8 };
const THEME_LAB: Theme = { base: 0x303f4e, alt: 0x364758, accent: 0x7fb4ff };
const THEME_MEDICAL: Theme = { base: 0x2f4d4c, alt: 0x355755, accent: 0x7fe6c8 };
const THEME_CAFETERIA: Theme = { base: 0x383e4a, alt: 0x3e4552, accent: 0xf0c674 };
const THEME_GENERATOR: Theme = { base: 0x3a2f29, alt: 0x41352e, accent: 0xff9a4d };
const THEME_STORAGE: Theme = { base: 0x373a36, alt: 0x3d403b, accent: 0xe6c45a };
const THEME_COMMS: Theme = { base: 0x2e3152, alt: 0x353960, accent: 0xa79bff };

const COLORS = {
    void: 0x080b0f,
    wallRim: 0x1c252d,
    wallDeep: 0x0e1217,
    wallEdgeLight: 0x7d8a96,
    wallEdge: 0x56626d,
    door: 0x65d6c5,
    doorDark: 0x14211f,
    hazard: 0xf0b429,
};

// ---------------------------------------------------------
// ТИПЫ
// ---------------------------------------------------------

interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}

interface Room extends Rect {
    name: string;
    theme: Theme;
    labelDy?: number;
}

type ObstacleKind =
    | "tank"
    | "bench"
    | "bed"
    | "reactor"
    | "crate"
    | "console"
    | "shelf"
    | "vending"
    | "table";

interface Obstacle extends Rect {
    kind: ObstacleKind;
}

// ---------------------------------------------------------
// ПЛАНИРОВКА (та же, что и раньше — задания и спавн работают без изменений)
//
//   OXYGEN ──── LABORATORY ──── MEDICAL
//     │              │             │
//     └──── CAFETERIA (центр) ─────┘
//     │              │             │
//  GENERATOR ──── STORAGE ──── COMMUNICATIONS
// ---------------------------------------------------------

const ROOMS: Room[] = [
    { name: "OXYGEN", theme: THEME_OXYGEN, x: 80, y: 80, w: 320, h: 260, labelDy: 50 },
    { name: "LABORATORY", theme: THEME_LAB, x: 700, y: 80, w: 400, h: 220 },
    { name: "MEDICAL", theme: THEME_MEDICAL, x: 1400, y: 80, w: 320, h: 260 },
    { name: "CAFETERIA", theme: THEME_CAFETERIA, x: 640, y: 400, w: 520, h: 300, labelDy: -100 },
    { name: "GENERATOR", theme: THEME_GENERATOR, x: 80, y: 760, w: 320, h: 260, labelDy: -25 },
    { name: "STORAGE", theme: THEME_STORAGE, x: 700, y: 800, w: 400, h: 220, labelDy: 15 },
    { name: "COMMUNICATIONS", theme: THEME_COMMS, x: 1400, y: 760, w: 320, h: 260 },
];

const CORRIDORS: Rect[] = [
    // Боковые вертикальные коридоры
    { x: 200, y: 340, w: 100, h: 420 },
    { x: 1500, y: 340, w: 100, h: 420 },

    // Из столовой влево и вправо
    { x: 300, y: 510, w: 340, h: 100 },
    { x: 1160, y: 510, w: 340, h: 100 },

    // Лаборатория <-> столовая <-> склад
    { x: 850, y: 300, w: 100, h: 100 },
    { x: 850, y: 700, w: 100, h: 100 },

    // Верхнее кольцо
    { x: 400, y: 160, w: 300, h: 80 },
    { x: 1100, y: 160, w: 300, h: 80 },

    // Нижнее кольцо
    { x: 400, y: 840, w: 300, h: 80 },
    { x: 1100, y: 840, w: 300, h: 80 },
];

// Твёрдые объекты. Все прижаты к стенам, чтобы не оставалось узких щелей.
const OBSTACLES: Obstacle[] = [
    // Oxygen — баллоны
    { kind: "tank", x: 80, y: 80, w: 120, h: 60 },
    { kind: "tank", x: 280, y: 80, w: 120, h: 60 },

    // Laboratory — длинный лабораторный стол
    { kind: "bench", x: 700, y: 80, w: 400, h: 60 },

    // Medical — койки
    { kind: "bed", x: 1400, y: 80, w: 120, h: 60 },
    { kind: "bed", x: 1600, y: 80, w: 120, h: 60 },

    // Cafeteria — стол и автоматы
    { kind: "table", x: 820, y: 500, w: 160, h: 100 },
    { kind: "vending", x: 640, y: 400, w: 60, h: 40 },
    { kind: "vending", x: 1100, y: 660, w: 60, h: 40 },

    // Generator — реакторы
    { kind: "reactor", x: 80, y: 960, w: 120, h: 60 },
    { kind: "reactor", x: 280, y: 960, w: 120, h: 60 },

    // Storage — стеллажи и ящики
    { kind: "shelf", x: 700, y: 800, w: 120, h: 40 },
    { kind: "shelf", x: 980, y: 800, w: 120, h: 40 },
    { kind: "crate", x: 700, y: 960, w: 60, h: 60 },
    { kind: "crate", x: 760, y: 960, w: 60, h: 60 },
    { kind: "crate", x: 980, y: 960, w: 60, h: 60 },
    { kind: "crate", x: 1040, y: 960, w: 60, h: 60 },

    // Communications — консоли
    { kind: "console", x: 1400, y: 960, w: 120, h: 60 },
    { kind: "console", x: 1600, y: 960, w: 120, h: 60 },
];

// Вентиляционные решётки (декор)
const VENTS: Array<{ x: number; y: number }> = [
    { x: 130, y: 230 },
    { x: 1430, y: 300 },
    { x: 200, y: 925 },
    { x: 1640, y: 900 },
    { x: 1090, y: 620 },
];

const SPAWN = { x: 900, y: 660 };

// Значения в сетке типов клеток
const NONE = -1; // пустота
const CORRIDOR = -2; // коридор; значения >= 0 — индекс комнаты

// ---------------------------------------------------------
// MAIN
// ---------------------------------------------------------

export function createMap(scene: Phaser.Scene): MapResult {
    const walls = scene.physics.add.staticGroup();

    const { floor, type } = buildFloorGrid();
    const wallDist = buildWallGrid(floor);

    bakeStaticLayer(scene, floor, type, wallDist);

    // Физика
    const wallCells = wallDist.map((row) => row.map((d) => d > 0));
    for (const r of mergeCells(wallCells)) {
        addWallBody(scene, walls, r.x, r.y, r.w, r.h);
    }
    for (const o of OBSTACLES) {
        addWallBody(scene, walls, o.x, o.y, o.w, o.h);
    }

    // Надписи и анимированные огни
    drawRoomLabels(scene);
    addAnimatedDetails(scene);

    return {
        walls,
        spawn: SPAWN,
        width: MAP_WIDTH,
        height: MAP_HEIGHT,
    };
}

// Название помещения по координатам (удобно для HUD и сетевой логики)
export function getRoomNameAt(x: number, y: number): string {
    for (const r of ROOMS) {
        if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) {
            return r.name;
        }
    }
    return "HALLWAY";
}

// ---------------------------------------------------------
// СЕТКИ
// ---------------------------------------------------------

function createGrid<T>(fill: T): T[][] {
    return Array.from({ length: ROWS }, () => new Array<T>(COLS).fill(fill));
}

function buildFloorGrid(): { floor: boolean[][]; type: number[][] } {
    const floor = createGrid<boolean>(false);
    const type = createGrid<number>(NONE);

    const carve = (r: Rect, value: number): void => {
        const x0 = Math.round(r.x / TILE);
        const y0 = Math.round(r.y / TILE);
        const x1 = Math.round((r.x + r.w) / TILE);
        const y1 = Math.round((r.y + r.h) / TILE);

        for (let cy = y0; cy < y1; cy++) {
            for (let cx = x0; cx < x1; cx++) {
                floor[cy][cx] = true;
                type[cy][cx] = value;
            }
        }
    };

    CORRIDORS.forEach((c) => carve(c, CORRIDOR));
    ROOMS.forEach((r, i) => carve(r, i));

    return { floor, type };
}

// Для каждой клетки стены: расстояние до пола (1 = кромка, 2 = глубокая стена)
function buildWallGrid(floor: boolean[][]): number[][] {
    const dist = createGrid<number>(0);

    for (let cy = 0; cy < ROWS; cy++) {
        for (let cx = 0; cx < COLS; cx++) {
            if (!floor[cy][cx]) continue;

            for (let dy = -WALL_CELLS; dy <= WALL_CELLS; dy++) {
                for (let dx = -WALL_CELLS; dx <= WALL_CELLS; dx++) {
                    const nx = cx + dx;
                    const ny = cy + dy;

                    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
                    if (floor[ny][nx]) continue;

                    const d = Math.max(Math.abs(dx), Math.abs(dy));
                    if (dist[ny][nx] === 0 || d < dist[ny][nx]) {
                        dist[ny][nx] = d;
                    }
                }
            }
        }
    }

    return dist;
}

// Склеивает клетки в минимальное число прямоугольников (меньше физических тел)
function mergeCells(cells: boolean[][]): Rect[] {
    const result: Rect[] = [];
    let open = new Map<string, Rect>();

    for (let cy = 0; cy < ROWS; cy++) {
        const next = new Map<string, Rect>();
        let cx = 0;

        while (cx < COLS) {
            if (!cells[cy][cx]) {
                cx++;
                continue;
            }

            const start = cx;
            while (cx < COLS && cells[cy][cx]) cx++;

            const key = `${start}:${cx}`;
            const prev = open.get(key);

            if (prev) {
                prev.h += TILE;
                next.set(key, prev);
            } else {
                const rect: Rect = {
                    x: start * TILE,
                    y: cy * TILE,
                    w: (cx - start) * TILE,
                    h: TILE,
                };
                result.push(rect);
                next.set(key, rect);
            }
        }

        open = next;
    }

    return result;
}

function addWallBody(
    scene: Phaser.Scene,
    group: Phaser.Physics.Arcade.StaticGroup,
    x: number,
    y: number,
    w: number,
    h: number,
): void {
    const rect = scene.add.rectangle(x + w / 2, y + h / 2, w, h);
    rect.setVisible(false);

    scene.physics.add.existing(rect, true);
    group.add(rect);
}

// ---------------------------------------------------------
// ЗАПЕКАНИЕ СТАТИЧНОГО СЛОЯ В ТЕКСТУРУ
// ---------------------------------------------------------

function bakeStaticLayer(
    scene: Phaser.Scene,
    floor: boolean[][],
    type: number[][],
    wallDist: number[][],
): void {
    const g = scene.add.graphics();

    // Подложка
    g.fillStyle(COLORS.void, 1);
    g.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

    drawFloorCells(g, type);
    drawFloorShadows(g, floor);
    drawCorridorDetails(g, floor, type);
    drawLightPools(g);
    drawRoomDecals(g);
    drawVoid(g, floor, wallDist);
    drawWalls(g, wallDist);
    drawFloorEdges(g, floor);
    drawWallLamps(g, floor, wallDist, type);
    drawDoorways(g);
    drawVents(g);
    drawObstacles(g);

    if (scene.textures.exists(TEXTURE_KEY)) {
        scene.textures.remove(TEXTURE_KEY);
    }

    g.generateTexture(TEXTURE_KEY, MAP_WIDTH, MAP_HEIGHT);
    g.destroy();

    const image = scene.add.image(0, 0, TEXTURE_KEY);
    image.setOrigin(0, 0);
    image.setDepth(-60);
}

function themeOf(t: number): Theme {
    const room = ROOMS[t];
    return room ? room.theme : THEME_CORRIDOR;
}

function isFloor(floor: boolean[][], cx: number, cy: number): boolean {
    return cx >= 0 && cy >= 0 && cx < COLS && cy < ROWS && floor[cy][cx];
}

// ---------------------------------------------------------
// ПОЛ
// ---------------------------------------------------------

function drawFloorCells(g: G, type: number[][]): void {
    for (let cy = 0; cy < ROWS; cy++) {
        for (let cx = 0; cx < COLS; cx++) {
            const t = type[cy][cx];
            if (t === NONE) continue;

            const theme = themeOf(t);
            const tone = ((cx >> 1) + (cy >> 1)) & 1;

            g.fillStyle(tone === 0 ? theme.base : theme.alt, 1);
            g.fillRect(cx * TILE, cy * TILE, TILE, TILE);
        }
    }

    // Швы между плитами 40x40
    g.fillStyle(0x000000, 0.22);
    for (let cy = 0; cy < ROWS; cy++) {
        for (let cx = 0; cx < COLS; cx++) {
            if (type[cy][cx] === NONE) continue;

            if (cx % 2 === 0) g.fillRect(cx * TILE, cy * TILE, 1, TILE);
            if (cy % 2 === 0) g.fillRect(cx * TILE, cy * TILE, TILE, 1);
        }
    }
}

// Тени от стен на полу — даёт объём
function drawFloorShadows(g: G, floor: boolean[][]): void {
    for (let cy = 0; cy < ROWS; cy++) {
        for (let cx = 0; cx < COLS; cx++) {
            if (!floor[cy][cx]) continue;

            const px = cx * TILE;
            const py = cy * TILE;

            if (!isFloor(floor, cx, cy - 1)) {
                g.fillStyle(0x000000, 0.38);
                g.fillRect(px, py, TILE, 9);
            }
            if (!isFloor(floor, cx - 1, cy)) {
                g.fillStyle(0x000000, 0.22);
                g.fillRect(px, py, 6, TILE);
            }
            if (!isFloor(floor, cx + 1, cy)) {
                g.fillStyle(0x000000, 0.16);
                g.fillRect(px + TILE - 5, py, 5, TILE);
            }
            if (!isFloor(floor, cx, cy + 1)) {
                g.fillStyle(0x000000, 0.12);
                g.fillRect(px, py + TILE - 4, TILE, 4);
            }
        }
    }
}

function dashedH(
    g: G,
    x1: number,
    x2: number,
    y: number,
    dash: number,
    gap: number,
    thickness = 2,
): void {
    for (let x = x1; x < x2; x += dash + gap) {
        g.fillRect(x, y, Math.min(dash, x2 - x), thickness);
    }
}

function dashedV(
    g: G,
    x: number,
    y1: number,
    y2: number,
    dash: number,
    gap: number,
    thickness = 2,
): void {
    for (let y = y1; y < y2; y += dash + gap) {
        g.fillRect(x, y, thickness, Math.min(dash, y2 - y));
    }
}

function drawCorridorDetails(g: G, floor: boolean[][], type: number[][]): void {
    // Жёлтые предупреждающие штрихи вдоль стен коридоров
    g.fillStyle(COLORS.hazard, 0.5);

    for (let cy = 0; cy < ROWS; cy++) {
        for (let cx = 0; cx < COLS; cx++) {
            if (type[cy][cx] !== CORRIDOR) continue;

            const px = cx * TILE;
            const py = cy * TILE;

            if (!isFloor(floor, cx, cy - 1) && cx % 2 === 0) {
                g.fillRect(px, py + 6, TILE, 2);
            }
            if (!isFloor(floor, cx, cy + 1) && cx % 2 === 0) {
                g.fillRect(px, py + TILE - 8, TILE, 2);
            }
            if (!isFloor(floor, cx - 1, cy) && cy % 2 === 0) {
                g.fillRect(px + 6, py, 2, TILE);
            }
            if (!isFloor(floor, cx + 1, cy) && cy % 2 === 0) {
                g.fillRect(px + TILE - 8, py, 2, TILE);
            }
        }
    }

    // Осевая направляющая
    g.fillStyle(COLORS.door, 0.18);

    for (const c of CORRIDORS) {
        if (c.w >= c.h) {
            dashedH(g, c.x + 10, c.x + c.w - 10, c.y + c.h / 2 - 1, 20, 20);
        } else {
            dashedV(g, c.x + c.w / 2 - 1, c.y + 10, c.y + c.h - 10, 20, 20);
        }
    }
}

// Мягкие пятна света
function drawPool(
    g: G,
    x: number,
    y: number,
    radius: number,
    color: number,
    alpha: number,
): void {
    const steps = 7;
    for (let i = 0; i < steps; i++) {
        g.fillStyle(color, alpha);
        g.fillCircle(x, y, radius * (1 - i / steps));
    }
}

function drawLightPools(g: G): void {
    for (const r of ROOMS) {
        drawPool(
            g,
            r.x + r.w / 2,
            r.y + r.h / 2,
            Math.min(r.w, r.h) * 0.62,
            r.theme.accent,
            0.025,
        );
    }

    for (const c of CORRIDORS) {
        drawPool(g, c.x + c.w / 2, c.y + c.h / 2, 64, COLORS.door, 0.03);
    }
}

// ---------------------------------------------------------
// ДЕКОР НА ПОЛУ ПО КОМНАТАМ
// ---------------------------------------------------------

function drawRoomDecals(g: G): void {
    // --- OXYGEN: трубы от баллонов ---
    g.fillStyle(0x3f5a66, 1);
    g.fillRect(136, 140, 8, 30);
    g.fillRect(336, 140, 8, 30);
    g.fillRect(136, 166, 208, 8);
    g.fillStyle(0xffffff, 0.12);
    g.fillRect(136, 167, 208, 2);
    g.fillStyle(0x2b3d46, 1);
    g.fillRect(132, 162, 16, 16);
    g.fillRect(332, 162, 16, 16);
    g.lineStyle(2, THEME_OXYGEN.accent, 0.8);
    g.strokeCircle(240, 170, 10);
    g.lineBetween(232, 170, 248, 170);
    g.lineBetween(240, 162, 240, 178);

    // --- LABORATORY: знак биологической опасности ---
    g.lineStyle(2, THEME_LAB.accent, 0.25);
    g.strokeCircle(900, 255, 30);
    g.strokeCircle(900, 255, 20);
    g.fillStyle(THEME_LAB.accent, 0.2);
    g.fillCircle(900, 235, 6);
    g.fillCircle(883, 265, 6);
    g.fillCircle(917, 265, 6);

    // --- MEDICAL: крест ---
    g.fillStyle(THEME_MEDICAL.accent, 0.25);
    g.fillRoundedRect(1440, 225, 20, 50, 4);
    g.fillRoundedRect(1425, 240, 50, 20, 4);
    g.lineStyle(2, THEME_MEDICAL.accent, 0.2);
    g.strokeCircle(1450, 250, 38);

    // --- CAFETERIA: кольца вокруг стола ---
    g.lineStyle(2, THEME_CAFETERIA.accent, 0.12);
    g.strokeCircle(900, 550, 150);
    g.lineStyle(2, THEME_CAFETERIA.accent, 0.18);
    g.strokeCircle(900, 550, 120);

    // --- GENERATOR: зона повышенной опасности ---
    g.fillStyle(COLORS.hazard, 0.45);
    dashedH(g, 160, 320, 820, 14, 8, 3);
    dashedH(g, 160, 320, 907, 14, 8, 3);
    dashedV(g, 160, 820, 910, 14, 8, 3);
    dashedV(g, 317, 820, 910, 14, 8, 3);

    // --- STORAGE: разметка проезда ---
    g.fillStyle(THEME_STORAGE.accent, 0.4);
    dashedV(g, 899, 810, 905, 14, 10, 3);

    // --- COMMUNICATIONS: сигнал антенны ---
    g.lineStyle(2, THEME_COMMS.accent, 0.14);
    g.strokeCircle(1560, 870, 40);
    g.strokeCircle(1560, 870, 64);
    g.strokeCircle(1560, 870, 88);
}

// ---------------------------------------------------------
// ПУСТОТА (космос со звёздами)
// ---------------------------------------------------------

function makeRandom(seed: number): () => number {
    let s = seed;
    return () => {
        s = (s * 1664525 + 1013904223) % 4294967296;
        return s / 4294967296;
    };
}

function drawVoid(g: G, floor: boolean[][], wallDist: number[][]): void {
    const rand = makeRandom(20241210);

    for (let cy = 0; cy < ROWS; cy++) {
        for (let cx = 0; cx < COLS; cx++) {
            if (floor[cy][cx] || wallDist[cy][cx] > 0) continue;

            const px = cx * TILE;
            const py = cy * TILE;

            g.fillStyle(COLORS.void, 1);
            g.fillRect(px, py, TILE, TILE);

            if (rand() < 0.07) {
                const size = rand() < 0.2 ? 2 : 1;
                g.fillStyle(0xcfe3ff, 0.2 + rand() * 0.6);
                g.fillRect(px + rand() * (TILE - 2), py + rand() * (TILE - 2), size, size);
            }
        }
    }
}

// ---------------------------------------------------------
// СТЕНЫ
// ---------------------------------------------------------

function drawWalls(g: G, wallDist: number[][]): void {
    for (let cy = 0; cy < ROWS; cy++) {
        for (let cx = 0; cx < COLS; cx++) {
            const d = wallDist[cy][cx];
            if (d === 0) continue;

            const px = cx * TILE;
            const py = cy * TILE;

            g.fillStyle(d === 1 ? COLORS.wallRim : COLORS.wallDeep, 1);
            g.fillRect(px, py, TILE, TILE);

            if (d === 1) {
                g.fillStyle(0x000000, 0.25);
                if (cx % 2 === 0) g.fillRect(px, py, 1, TILE);
                if (cy % 2 === 0) g.fillRect(px, py, TILE, 1);

                if ((cx + cy) % 4 === 0) {
                    g.fillStyle(0x3a4650, 1);
                    g.fillRect(px + 9, py + 9, 2, 2);
                }
            }
        }
    }
}

// Светлая кромка вдоль границы пола и стены
function drawFloorEdges(g: G, floor: boolean[][]): void {
    for (let cy = 0; cy < ROWS; cy++) {
        for (let cx = 0; cx < COLS; cx++) {
            if (!floor[cy][cx]) continue;

            const px = cx * TILE;
            const py = cy * TILE;

            if (!isFloor(floor, cx, cy - 1)) {
                g.fillStyle(COLORS.wallEdgeLight, 1);
                g.fillRect(px, py - 3, TILE, 3);
            }
            if (!isFloor(floor, cx, cy + 1)) {
                g.fillStyle(COLORS.wallEdge, 1);
                g.fillRect(px, py + TILE, TILE, 2);
            }
            if (!isFloor(floor, cx - 1, cy)) {
                g.fillStyle(COLORS.wallEdge, 1);
                g.fillRect(px - 2, py, 2, TILE);
            }
            if (!isFloor(floor, cx + 1, cy)) {
                g.fillStyle(COLORS.wallEdge, 1);
                g.fillRect(px + TILE, py, 2, TILE);
            }
        }
    }
}

// Лампы на северных стенах: светятся цветом комнаты
function drawWallLamps(
    g: G,
    floor: boolean[][],
    wallDist: number[][],
    type: number[][],
): void {
    for (let cy = 0; cy < ROWS - 1; cy++) {
        for (let cx = 0; cx < COLS; cx++) {
            if (wallDist[cy][cx] !== 1) continue;
            if (!floor[cy + 1][cx]) continue;
            if (cx % 5 !== 0) continue;

            const accent = themeOf(type[cy + 1][cx]).accent;
            const px = cx * TILE;
            const py = cy * TILE;

            g.fillStyle(accent, 0.1);
            g.fillRect(px - 6, py + TILE, TILE + 12, 12);

            g.fillStyle(0x0b0f13, 1);
            g.fillRect(px + 2, py + 8, 16, 6);
            g.fillStyle(accent, 0.95);
            g.fillRect(px + 4, py + 9, 12, 4);
        }
    }
}

// ---------------------------------------------------------
// ДВЕРНЫЕ ПРОЁМЫ (на стыке комнаты и коридора)
// ---------------------------------------------------------

function sharedEdge(
    a: Rect,
    b: Rect,
): { x1: number; y1: number; x2: number; y2: number } | null {
    const ox0 = Math.max(a.x, b.x);
    const ox1 = Math.min(a.x + a.w, b.x + b.w);
    const oy0 = Math.max(a.y, b.y);
    const oy1 = Math.min(a.y + a.h, b.y + b.h);

    if ((a.x + a.w === b.x || b.x + b.w === a.x) && oy1 > oy0) {
        const x = a.x + a.w === b.x ? b.x : a.x;
        return { x1: x, y1: oy0, x2: x, y2: oy1 };
    }

    if ((a.y + a.h === b.y || b.y + b.h === a.y) && ox1 > ox0) {
        const y = a.y + a.h === b.y ? b.y : a.y;
        return { x1: ox0, y1: y, x2: ox1, y2: y };
    }

    return null;
}

function drawDoorways(g: G): void {
    for (const corridor of CORRIDORS) {
        for (const room of ROOMS) {
            const seg = sharedEdge(corridor, room);
            if (!seg) continue;

            const { x1, y1, x2, y2 } = seg;

            if (x1 === x2) {
                const len = y2 - y1;

                g.fillStyle(COLORS.doorDark, 1);
                g.fillRect(x1 - 8, y1, 16, len);
                g.fillStyle(COLORS.door, 0.3);
                g.fillRect(x1 - 4, y1 + 6, 8, len - 12);
                g.fillStyle(COLORS.door, 0.95);
                g.fillRect(x1 - 1, y1 + 6, 2, len - 12);

                for (const y of [y1, y2]) {
                    g.fillStyle(0x0f1519, 1);
                    g.fillRect(x1 - 9, y - 6, 18, 12);
                    g.lineStyle(2, COLORS.door, 0.9);
                    g.strokeRect(x1 - 9, y - 6, 18, 12);
                    g.fillStyle(COLORS.door, 1);
                    g.fillCircle(x1, y, 3);
                }
            } else {
                const len = x2 - x1;

                g.fillStyle(COLORS.doorDark, 1);
                g.fillRect(x1, y1 - 8, len, 16);
                g.fillStyle(COLORS.door, 0.3);
                g.fillRect(x1 + 6, y1 - 4, len - 12, 8);
                g.fillStyle(COLORS.door, 0.95);
                g.fillRect(x1 + 6, y1 - 1, len - 12, 2);

                for (const x of [x1, x2]) {
                    g.fillStyle(0x0f1519, 1);
                    g.fillRect(x - 6, y1 - 9, 12, 18);
                    g.lineStyle(2, COLORS.door, 0.9);
                    g.strokeRect(x - 6, y1 - 9, 12, 18);
                    g.fillStyle(COLORS.door, 1);
                    g.fillCircle(x, y1, 3);
                }
            }
        }
    }
}

// ---------------------------------------------------------
// ВЕНТИЛЯЦИЯ
// ---------------------------------------------------------

function drawVents(g: G): void {
    for (const v of VENTS) {
        g.fillStyle(0x000000, 0.3);
        g.fillRect(v.x + 2, v.y + 3, 44, 26);

        g.fillStyle(0x161b20, 1);
        g.fillRect(v.x, v.y, 44, 26);
        g.lineStyle(2, 0x4a5560, 1);
        g.strokeRect(v.x, v.y, 44, 26);

        g.lineStyle(2, 0x4a5560, 0.9);
        for (let i = 1; i <= 4; i++) {
            g.lineBetween(v.x + 4, v.y + i * 5, v.x + 40, v.y + i * 5);
        }
    }
}

// ---------------------------------------------------------
// МЕБЕЛЬ И ОБОРУДОВАНИЕ
// ---------------------------------------------------------

function drawObstacles(g: G): void {
    for (const o of OBSTACLES) {
        switch (o.kind) {
            case "tank":
                drawTank(g, o);
                break;
            case "bench":
                drawBench(g, o);
                break;
            case "bed":
                drawBed(g, o);
                break;
            case "reactor":
                drawReactor(g, o);
                break;
            case "crate":
                drawCrate(g, o);
                break;
            case "console":
                drawConsole(g, o);
                break;
            case "shelf":
                drawShelf(g, o);
                break;
            case "vending":
                drawVending(g, o);
                break;
            case "table":
                drawTable(g, o);
                break;
        }
    }
}

function shadow(g: G, r: Rect, radius = 8): void {
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(r.x + 4, r.y + 6, r.w, r.h, radius);
}

function drawTank(g: G, r: Rect): void {
    shadow(g, r, 16);

    // патрубок уходит в стену
    g.fillStyle(0x3f5a66, 1);
    g.fillRect(r.x + r.w / 2 - 6, r.y - 12, 12, 16);

    g.fillStyle(0x2a3b45, 1);
    g.fillRoundedRect(r.x, r.y, r.w, r.h, 16);
    g.lineStyle(2, 0x6f8c99, 1);
    g.strokeRoundedRect(r.x, r.y, r.w, r.h, 16);

    g.lineStyle(1, 0x6f8c99, 0.35);
    for (let i = 1; i < 4; i++) {
        const x = r.x + (r.w * i) / 4;
        g.lineBetween(x, r.y + 4, x, r.y + r.h - 4);
    }

    g.fillStyle(0xffffff, 0.08);
    g.fillRoundedRect(r.x + 6, r.y + 5, r.w - 12, r.h / 3, 10);

    g.fillStyle(0x0f171c, 1);
    g.fillCircle(r.x + r.w / 2, r.y + r.h / 2 + 4, 10);
    g.fillStyle(THEME_OXYGEN.accent, 0.9);
    g.fillCircle(r.x + r.w / 2, r.y + r.h / 2 + 4, 4);
}

function drawBench(g: G, r: Rect): void {
    shadow(g, r, 6);

    g.fillStyle(0x2f3b47, 1);
    g.fillRoundedRect(r.x, r.y, r.w, r.h, 6);
    g.fillStyle(0x3f4f5e, 1);
    g.fillRoundedRect(r.x + 4, r.y + 4, r.w - 8, r.h - 14, 4);
    g.lineStyle(2, THEME_LAB.accent, 0.5);
    g.strokeRoundedRect(r.x, r.y, r.w, r.h, 6);

    // мониторы
    for (const mx of [r.x + 100, r.x + 300]) {
        g.fillStyle(0x0f1d26, 1);
        g.fillRoundedRect(mx - 18, r.y + 8, 36, 22, 3);
        g.fillStyle(THEME_LAB.accent, 0.55);
        g.fillRect(mx - 13, r.y + 12, 26, 3);
        g.fillRect(mx - 13, r.y + 18, 18, 3);
    }

    // колбы
    const flask = [0x6ee7a0, 0x7fb4ff, 0xff8fb1, 0xf1c40f];
    let i = 0;
    for (let x = r.x + 30; x < r.x + r.w - 20; x += 40) {
        if (Math.abs(x - (r.x + 100)) < 26 || Math.abs(x - (r.x + 300)) < 26) {
            continue;
        }
        g.fillStyle(flask[i % flask.length], 0.85);
        g.fillCircle(x, r.y + 38, 6);
        g.lineStyle(1, 0xffffff, 0.5);
        g.strokeCircle(x, r.y + 38, 6);
        i++;
    }
}

function drawBed(g: G, r: Rect): void {
    shadow(g, r, 8);

    g.fillStyle(0x2f3f46, 1);
    g.fillRoundedRect(r.x, r.y, r.w, r.h, 8);

    g.fillStyle(0xcfe3e6, 1);
    g.fillRoundedRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12, 6);

    g.fillStyle(0xffffff, 0.95);
    g.fillRoundedRect(r.x + 10, r.y + 12, 24, r.h - 24, 5);

    g.fillStyle(0x4f9c93, 1);
    g.fillRoundedRect(r.x + 44, r.y + 6, r.w - 50, r.h - 12, 5);
    g.fillStyle(0xffffff, 0.15);
    g.fillRect(r.x + 44, r.y + 12, r.w - 50, 3);

    g.lineStyle(2, THEME_MEDICAL.accent, 0.6);
    g.strokeRoundedRect(r.x, r.y, r.w, r.h, 8);
}

function drawReactor(g: G, r: Rect): void {
    shadow(g, r, 10);

    g.fillStyle(0x2c2622, 1);
    g.fillRoundedRect(r.x, r.y, r.w, r.h, 10);
    g.fillStyle(0x3d2b1e, 1);
    g.fillRoundedRect(r.x + 6, r.y + 6, r.w - 12, r.h - 18, 8);
    g.lineStyle(2, 0x8a6a4e, 1);
    g.strokeRoundedRect(r.x, r.y, r.w, r.h, 10);

    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2 - 5;

    g.fillStyle(THEME_GENERATOR.accent, 0.25);
    g.fillCircle(cx, cy, 20);
    g.fillStyle(THEME_GENERATOR.accent, 0.95);
    g.fillCircle(cx, cy, 11);
    g.fillStyle(0xffe2b8, 1);
    g.fillCircle(cx, cy, 5);

    // предупреждающая полоса
    g.fillStyle(COLORS.hazard, 0.9);
    for (let x = r.x + 6; x < r.x + r.w - 12; x += 12) {
        g.fillRect(x, r.y + r.h - 10, 6, 5);
    }
}

function drawCrate(g: G, r: Rect): void {
    shadow(g, r, 4);

    g.fillStyle(0x6b5a41, 1);
    g.fillRoundedRect(r.x, r.y, r.w, r.h, 4);
    g.fillStyle(0x7a6849, 1);
    g.fillRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8);
    g.lineStyle(2, 0x3b3022, 1);
    g.strokeRoundedRect(r.x, r.y, r.w, r.h, 4);

    g.lineStyle(2, 0x3b3022, 0.7);
    g.lineBetween(r.x + 4, r.y + 4, r.x + r.w - 4, r.y + r.h - 4);
    g.lineBetween(r.x + r.w - 4, r.y + 4, r.x + 4, r.y + r.h - 4);
}

function drawConsole(g: G, r: Rect): void {
    shadow(g, r, 8);

    g.fillStyle(0x1a2030, 1);
    g.fillRoundedRect(r.x, r.y, r.w, r.h, 8);
    g.lineStyle(2, 0x5a6296, 1);
    g.strokeRoundedRect(r.x, r.y, r.w, r.h, 8);

    const sx = r.x + 14;
    const sy = r.y + 10;
    const sw = r.w - 28;
    const sh = r.h - 32;

    g.fillStyle(0x0f2a33, 1);
    g.fillRect(sx, sy, sw, sh);
    g.lineStyle(1, THEME_COMMS.accent, 0.6);
    g.strokeRect(sx, sy, sw, sh);

    // осциллограмма
    g.lineStyle(1, COLORS.door, 0.85);
    let prevX = sx;
    let prevY = sy + sh / 2;
    for (let i = 1; i <= 16; i++) {
        const nx = sx + (sw * i) / 16;
        const ny = sy + sh / 2 + Math.sin(i * 1.3 + r.x) * sh * 0.3;
        g.lineBetween(prevX, prevY, nx, ny);
        prevX = nx;
        prevY = ny;
    }

    // кнопки
    const colors = [0x65d6c5, 0xf1c40f, 0xe74c3c, 0x65d6c5, 0xa79bff];
    for (let i = 0; i < 5; i++) {
        g.fillStyle(colors[i], 0.9);
        g.fillCircle(r.x + 18 + i * 18, r.y + r.h - 10, 3);
    }
}

function drawShelf(g: G, r: Rect): void {
    shadow(g, r, 4);

    g.fillStyle(0x2f3841, 1);
    g.fillRoundedRect(r.x, r.y, r.w, r.h, 4);
    g.lineStyle(2, 0x59636d, 1);
    g.strokeRoundedRect(r.x, r.y, r.w, r.h, 4);

    const boxes = [0xb08d57, 0x6aa0b8, 0xc2655a, 0x8fb86a, 0xd9b84a, 0x7e7fc2];
    let i = 0;
    for (let x = r.x + 6; x < r.x + r.w - 14; x += 18) {
        g.fillStyle(boxes[i % boxes.length], 0.95);
        g.fillRect(x, r.y + 8, 14, r.h - 16);
        i++;
    }
}

function drawVending(g: G, r: Rect): void {
    shadow(g, r, 6);

    g.fillStyle(0x23303a, 1);
    g.fillRoundedRect(r.x, r.y, r.w, r.h, 6);
    g.lineStyle(2, THEME_CAFETERIA.accent, 0.6);
    g.strokeRoundedRect(r.x, r.y, r.w, r.h, 6);

    g.fillStyle(0x142029, 1);
    g.fillRect(r.x + 6, r.y + 6, r.w - 12, r.h - 14);

    const colors = [0xe74c3c, 0xf1c40f, 0x3498db, 0x2ecc71];
    for (let i = 0; i < 4; i++) {
        g.fillStyle(colors[i], 0.85);
        g.fillRect(r.x + 10 + i * 11, r.y + 12, 7, 7);
        g.fillRect(r.x + 10 + i * 11, r.y + 24, 7, 7);
    }
}

function drawTable(g: G, r: Rect): void {
    const chair = (x: number, y: number, w: number, h: number): void => {
        g.fillStyle(0x000000, 0.3);
        g.fillRoundedRect(x + 2, y + 3, w, h, 5);
        g.fillStyle(0x2a343d, 1);
        g.fillRoundedRect(x, y, w, h, 5);
        g.lineStyle(1, 0x56626d, 1);
        g.strokeRoundedRect(x, y, w, h, 5);
    };

    // стулья вокруг стола
    for (const cx of [r.x + 30, r.x + r.w / 2, r.x + r.w - 30]) {
        chair(cx - 14, r.y - 22, 28, 14);
        chair(cx - 14, r.y + r.h + 8, 28, 14);
    }
    chair(r.x - 22, r.y + r.h / 2 - 14, 14, 28);
    chair(r.x + r.w + 8, r.y + r.h / 2 - 14, 14, 28);

    shadow(g, r, 36);

    g.fillStyle(0x4a5560, 1);
    g.fillRoundedRect(r.x, r.y, r.w, r.h, 36);
    g.fillStyle(0x3c4650, 1);
    g.fillRoundedRect(r.x + 12, r.y + 12, r.w - 24, r.h - 24, 26);
    g.lineStyle(3, THEME_CAFETERIA.accent, 0.7);
    g.strokeRoundedRect(r.x, r.y, r.w, r.h, 36);

    g.lineStyle(2, THEME_CAFETERIA.accent, 0.5);
    g.strokeCircle(r.x + r.w / 2, r.y + r.h / 2, 14);
    g.fillStyle(THEME_CAFETERIA.accent, 0.8);
    g.fillCircle(r.x + r.w / 2, r.y + r.h / 2, 4);
}

// ---------------------------------------------------------
// НАЗВАНИЯ КОМНАТ
// ---------------------------------------------------------

function drawRoomLabels(scene: Phaser.Scene): void {
    for (const room of ROOMS) {
        const hex = `#${room.theme.accent.toString(16).padStart(6, "0")}`;

        const text = scene.add.text(
            room.x + room.w / 2,
            room.y + room.h / 2 + (room.labelDy ?? 0),
            room.name.split("").join(" "),
            {
                fontFamily: "Arial",
                fontSize: "18px",
                color: hex,
                fontStyle: "bold",
            },
        );

        text.setOrigin(0.5);
        text.setAlpha(0.4);
        text.setDepth(-20);
    }
}

// ---------------------------------------------------------
// АНИМИРОВАННЫЕ ОГНИ (поверх запечённой текстуры)
// ---------------------------------------------------------

function addGlow(
    scene: Phaser.Scene,
    x: number,
    y: number,
    radius: number,
    color: number,
    from: number,
    to: number,
    duration: number,
    delay = 0,
): void {
    const glow = scene.add.circle(x, y, radius, color, from);
    glow.setBlendMode(Phaser.BlendModes.ADD);
    glow.setDepth(-9);

    scene.tweens.add({
        targets: glow,
        alpha: to,
        duration,
        delay,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
    });
}

function addGlowRect(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    color: number,
    from: number,
    to: number,
    duration: number,
): void {
    const glow = scene.add.rectangle(x, y, w, h, color, from);
    glow.setBlendMode(Phaser.BlendModes.ADD);
    glow.setDepth(-9);

    scene.tweens.add({
        targets: glow,
        alpha: to,
        duration,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
    });
}

function addAnimatedDetails(scene: Phaser.Scene): void {
    // Лампы в коридорах
    CORRIDORS.forEach((c, i) => {
        addGlow(
            scene,
            c.x + c.w / 2,
            c.y + c.h / 2,
            26,
            COLORS.door,
            0.1,
            0.28,
            1400 + i * 130,
            i * 170,
        );
    });

    for (const o of OBSTACLES) {
        const cx = o.x + o.w / 2;
        const cy = o.y + o.h / 2;

        if (o.kind === "reactor") {
            addGlow(scene, cx, cy - 5, 36, THEME_GENERATOR.accent, 0.22, 0.6, 900);
        } else if (o.kind === "tank") {
            addGlow(scene, cx, cy + 4, 12, THEME_OXYGEN.accent, 0.25, 0.8, 1100);
        } else if (o.kind === "console") {
            addGlowRect(scene, cx, o.y + 10 + (o.h - 32) / 2, o.w - 28, o.h - 32, THEME_COMMS.accent, 0.05, 0.22, 700);
        } else if (o.kind === "bench") {
            addGlowRect(scene, o.x + 100, o.y + 19, 30, 14, THEME_LAB.accent, 0.05, 0.25, 800);
            addGlowRect(scene, o.x + 300, o.y + 19, 30, 14, THEME_LAB.accent, 0.25, 0.05, 800);
        } else if (o.kind === "vending") {
            addGlowRect(scene, cx, cy - 2, o.w - 12, o.h - 14, THEME_CAFETERIA.accent, 0.04, 0.16, 1500);
        }
    }
}