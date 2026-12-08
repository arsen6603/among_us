import Phaser from "phaser";

export interface MapResult {
    walls: Phaser.Physics.Arcade.StaticGroup;
    spawn: { x: number; y: number };
    width: number;
    height: number;
}

export const MAP_WIDTH = 1800;
export const MAP_HEIGHT = 1100;

// Карта режется на клетки. ВСЕ координаты ниже должны быть кратны TILE.
const TILE = 20;
const WALL_CELLS = 2; // толщина стен в клетках (2 * 20 = 40px)
const COLS = MAP_WIDTH / TILE;
const ROWS = MAP_HEIGHT / TILE;

const COLORS = {
    background: 0x11161c,
    floor: 0x252d35,
    floorLight: 0x303a44,
    wall: 0x11151a,
    wallEdge: 0x59636d,
    door: 0x65d6c5,
    doorDark: 0x254b4b,
    table: 0x2c353e,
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
    labelDy?: number;
}

interface Obstacle extends Rect {
    kind: "machine" | "box" | "table";
}

// ---------------------------------------------------------
// ПЛАНИРОВКА (редактируй только эти массивы)
//
//   OXYGEN ──── LABORATORY ──── MEDICAL
//     │              │             │
//     └──── CAFETERIA (центр) ─────┘
//     │              │             │
//  GENERATOR ──── STORAGE ──── COMMUNICATIONS
//
// Комнаты и коридоры должны КАСАТЬСЯ друг друга краями —
// в месте касания автоматически получается проход без стены.
// ---------------------------------------------------------

const ROOMS: Room[] = [
    { name: "OXYGEN", x: 80, y: 80, w: 320, h: 260 },
    { name: "LABORATORY", x: 700, y: 80, w: 400, h: 220 },
    { name: "MEDICAL", x: 1400, y: 80, w: 320, h: 260 },
    { name: "CAFETERIA", x: 640, y: 400, w: 520, h: 300, labelDy: -100 },
    { name: "GENERATOR", x: 80, y: 760, w: 320, h: 260 },
    { name: "STORAGE", x: 700, y: 800, w: 400, h: 220 },
    { name: "COMMUNICATIONS", x: 1400, y: 760, w: 320, h: 260 },
];

const CORRIDORS: Rect[] = [
    // Вертикальные коридоры по бокам: Oxygen <-> Generator, Medical <-> Comms
    { x: 200, y: 340, w: 100, h: 420 },
    { x: 1500, y: 340, w: 100, h: 420 },

    // Из центральной столовой влево и вправо
    { x: 300, y: 510, w: 340, h: 100 },
    { x: 1160, y: 510, w: 340, h: 100 },

    // Лаборатория <-> столовая <-> склад
    { x: 850, y: 300, w: 100, h: 100 },
    { x: 850, y: 700, w: 100, h: 100 },

    // Верхнее кольцо: Oxygen <-> Laboratory <-> Medical
    { x: 400, y: 160, w: 300, h: 80 },
    { x: 1100, y: 160, w: 300, h: 80 },

    // Нижнее кольцо: Generator <-> Storage <-> Communications
    { x: 400, y: 840, w: 300, h: 80 },
    { x: 1100, y: 840, w: 300, h: 80 },
];

// Твёрдые объекты внутри комнат (с коллизией)
const OBSTACLES: Obstacle[] = [
    // Oxygen
    { kind: "machine", x: 100, y: 100, w: 100, h: 60 },
    { kind: "machine", x: 260, y: 100, w: 100, h: 60 },
    // Laboratory
    { kind: "machine", x: 720, y: 100, w: 100, h: 60 },
    { kind: "machine", x: 980, y: 100, w: 100, h: 60 },
    // Medical
    { kind: "machine", x: 1420, y: 100, w: 100, h: 60 },
    { kind: "machine", x: 1580, y: 100, w: 100, h: 60 },
    // Generator
    { kind: "machine", x: 100, y: 940, w: 100, h: 60 },
    { kind: "machine", x: 260, y: 940, w: 100, h: 60 },
    // Storage
    { kind: "box", x: 720, y: 940, w: 80, h: 60 },
    { kind: "box", x: 820, y: 940, w: 80, h: 60 },
    { kind: "box", x: 920, y: 940, w: 80, h: 60 },
    { kind: "box", x: 1000, y: 940, w: 80, h: 60 },
    // Communications
    { kind: "machine", x: 1420, y: 940, w: 100, h: 60 },
    { kind: "machine", x: 1580, y: 940, w: 100, h: 60 },
    // Cafeteria: стол по центру (обходится со всех сторон)
    { kind: "table", x: 820, y: 500, w: 160, h: 100 },
];

const SPAWN = { x: 900, y: 660 };

// ---------------------------------------------------------
// MAIN
// ---------------------------------------------------------

export function createMap(scene: Phaser.Scene): MapResult {
    const walls = scene.physics.add.staticGroup();

    scene.add
        .rectangle(
            MAP_WIDTH / 2,
            MAP_HEIGHT / 2,
            MAP_WIDTH,
            MAP_HEIGHT,
            COLORS.background,
        )
        .setDepth(-100);

    // 1. Сетка проходимых клеток из комнат + коридоров
    const floorCells = buildFloorGrid();

    // 2. Стены = всё непроходимое рядом с проходимым
    const wallCells = buildWallGrid(floorCells);

    drawFloor(scene);
    drawWalls(scene, walls, floorCells, wallCells);
    drawDoorways(scene);
    drawRoomLabels(scene);
    drawObstacles(scene, walls);
    drawLights(scene);

    return {
        walls,
        spawn: SPAWN,
        width: MAP_WIDTH,
        height: MAP_HEIGHT,
    };
}

// ---------------------------------------------------------
// СЕТКА
// ---------------------------------------------------------

function buildFloorGrid(): boolean[][] {
    const grid = createGrid();

    for (const r of [...ROOMS, ...CORRIDORS]) {
        const x0 = Math.round(r.x / TILE);
        const y0 = Math.round(r.y / TILE);
        const x1 = Math.round((r.x + r.w) / TILE);
        const y1 = Math.round((r.y + r.h) / TILE);

        for (let cy = y0; cy < y1; cy++) {
            for (let cx = x0; cx < x1; cx++) {
                grid[cy][cx] = true;
            }
        }
    }

    return grid;
}

function buildWallGrid(floor: boolean[][]): boolean[][] {
    const walls = createGrid();

    for (let cy = 0; cy < ROWS; cy++) {
        for (let cx = 0; cx < COLS; cx++) {
            if (!floor[cy][cx]) continue;

            for (let dy = -WALL_CELLS; dy <= WALL_CELLS; dy++) {
                for (let dx = -WALL_CELLS; dx <= WALL_CELLS; dx++) {
                    const nx = cx + dx;
                    const ny = cy + dy;

                    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
                    if (!floor[ny][nx]) walls[ny][nx] = true;
                }
            }
        }
    }

    return walls;
}

function createGrid(): boolean[][] {
    return Array.from({ length: ROWS }, () =>
        new Array<boolean>(COLS).fill(false),
    );
}

// Склеивает клетки в минимальное число прямоугольников
// (меньше физических тел -> быстрее)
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

// ---------------------------------------------------------
// ПОЛ
// ---------------------------------------------------------

function drawFloor(scene: Phaser.Scene): void {
    const g = scene.add.graphics();
    g.setDepth(-50);

    g.fillStyle(COLORS.floor, 1);
    for (const c of CORRIDORS) {
        g.fillRect(c.x, c.y, c.w, c.h);
    }

    g.fillStyle(COLORS.floorLight, 1);
    for (const r of ROOMS) {
        g.fillRect(r.x, r.y, r.w, r.h);
    }
}

// ---------------------------------------------------------
// СТЕНЫ
// ---------------------------------------------------------

function drawWalls(
    scene: Phaser.Scene,
    group: Phaser.Physics.Arcade.StaticGroup,
    floor: boolean[][],
    wallCells: boolean[][],
): void {
    const body = scene.add.graphics();
    body.setDepth(-40);
    body.fillStyle(COLORS.wall, 1);

    for (const r of mergeCells(wallCells)) {
        body.fillRect(r.x, r.y, r.w, r.h);
        addWallBody(scene, group, r.x, r.y, r.w, r.h);
    }

    // Светлая кромка вдоль границы пола и стены
    const edge = scene.add.graphics();
    edge.setDepth(-39);
    edge.fillStyle(COLORS.wallEdge, 1);

    const isFloor = (cx: number, cy: number): boolean =>
        cx >= 0 && cy >= 0 && cx < COLS && cy < ROWS && floor[cy][cx];

    for (let cy = 0; cy < ROWS; cy++) {
        for (let cx = 0; cx < COLS; cx++) {
            if (!floor[cy][cx]) continue;

            const px = cx * TILE;
            const py = cy * TILE;

            if (!isFloor(cx - 1, cy)) edge.fillRect(px - 2, py, 2, TILE);
            if (!isFloor(cx + 1, cy)) edge.fillRect(px + TILE, py, 2, TILE);
            if (!isFloor(cx, cy - 1)) edge.fillRect(px, py - 2, TILE, 2);
            if (!isFloor(cx, cy + 1)) edge.fillRect(px, py + TILE, TILE, 2);
        }
    }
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
// ПРОХОДЫ (отметки на стыке комнаты и коридора)
// ---------------------------------------------------------

function drawDoorways(scene: Phaser.Scene): void {
    const g = scene.add.graphics();
    g.setDepth(-30);

    for (const corridor of CORRIDORS) {
        for (const room of ROOMS) {
            const seg = sharedEdge(corridor, room);
            if (!seg) continue;

            const { x1, y1, x2, y2 } = seg;

            if (x1 === x2) {
                // вертикальная граница
                g.fillStyle(COLORS.doorDark, 1);
                g.fillRect(x1 - 6, y1, 12, y2 - y1);
                g.fillStyle(COLORS.door, 0.9);
                g.fillRect(x1 - 2, y1, 4, y2 - y1);
            } else {
                // горизонтальная граница
                g.fillStyle(COLORS.doorDark, 1);
                g.fillRect(x1, y1 - 6, x2 - x1, 12);
                g.fillStyle(COLORS.door, 0.9);
                g.fillRect(x1, y1 - 2, x2 - x1, 4);
            }
        }
    }
}

function sharedEdge(
    a: Rect,
    b: Rect,
): { x1: number; y1: number; x2: number; y2: number } | null {
    const ox0 = Math.max(a.x, b.x);
    const ox1 = Math.min(a.x + a.w, b.x + b.w);
    const oy0 = Math.max(a.y, b.y);
    const oy1 = Math.min(a.y + a.h, b.y + b.h);

    // Касаются по вертикальной границе
    if ((a.x + a.w === b.x || b.x + b.w === a.x) && oy1 > oy0) {
        const x = a.x + a.w === b.x ? b.x : a.x;
        return { x1: x, y1: oy0, x2: x, y2: oy1 };
    }

    // Касаются по горизонтальной границе
    if ((a.y + a.h === b.y || b.y + b.h === a.y) && ox1 > ox0) {
        const y = a.y + a.h === b.y ? b.y : a.y;
        return { x1: ox0, y1: y, x2: ox1, y2: y };
    }

    return null;
}

// ---------------------------------------------------------
// НАЗВАНИЯ КОМНАТ
// ---------------------------------------------------------

function drawRoomLabels(scene: Phaser.Scene): void {
    for (const room of ROOMS) {
        const text = scene.add.text(
            room.x + room.w / 2,
            room.y + room.h / 2 + (room.labelDy ?? 0),
            room.name,
            {
                fontFamily: "Arial",
                fontSize: "20px",
                color: "#9aa6b2",
                fontStyle: "bold",
            },
        );

        text.setOrigin(0.5);
        text.setAlpha(0.45);
        text.setDepth(-20);
    }
}

// ---------------------------------------------------------
// ТВЁРДЫЕ ОБЪЕКТЫ (машины, ящики, стол)
// ---------------------------------------------------------

function drawObstacles(
    scene: Phaser.Scene,
    group: Phaser.Physics.Arcade.StaticGroup,
): void {
    for (const o of OBSTACLES) {
        const g = scene.add.graphics();
        g.setDepth(-10);

        if (o.kind === "machine") drawMachine(g, o);
        else if (o.kind === "box") drawBox(g, o);
        else drawTable(g, o);

        addWallBody(scene, group, o.x, o.y, o.w, o.h);
    }
}

function drawMachine(g: Phaser.GameObjects.Graphics, r: Rect): void {
    g.fillStyle(0x171c22, 1);
    g.fillRoundedRect(r.x, r.y, r.w, r.h, 8);

    g.lineStyle(2, 0x56616c, 1);
    g.strokeRoundedRect(r.x, r.y, r.w, r.h, 8);

    g.fillStyle(0x65d6c5, 0.8);
    g.fillCircle(r.x + r.w / 2, r.y + r.h / 2, 5);
}

function drawBox(g: Phaser.GameObjects.Graphics, r: Rect): void {
    g.fillStyle(0x3d454d, 1);
    g.fillRoundedRect(r.x, r.y, r.w, r.h, 6);

    g.lineStyle(2, 0x69747e, 1);
    g.strokeRoundedRect(r.x, r.y, r.w, r.h, 6);

    g.lineStyle(1, 0x78838d, 0.5);
    g.lineBetween(r.x + r.w / 2, r.y, r.x + r.w / 2, r.y + r.h);
}

function drawTable(g: Phaser.GameObjects.Graphics, r: Rect): void {
    g.fillStyle(COLORS.table, 1);
    g.fillRoundedRect(r.x, r.y, r.w, r.h, 30);

    g.lineStyle(3, COLORS.door, 0.6);
    g.strokeRoundedRect(r.x, r.y, r.w, r.h, 30);
}

// ---------------------------------------------------------
// СВЕТ В КОРИДОРАХ
// ---------------------------------------------------------

function drawLights(scene: Phaser.Scene): void {
    for (const c of CORRIDORS) {
        const g = scene.add.graphics();
        g.setDepth(-35);

        const x = c.x + c.w / 2;
        const y = c.y + c.h / 2;

        g.fillStyle(COLORS.door, 0.2);
        g.fillCircle(x, y, 18);

        g.fillStyle(COLORS.door, 0.8);
        g.fillCircle(x, y, 5);
    }
}