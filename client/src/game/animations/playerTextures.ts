import Phaser from "phaser";

// ---------------------------------------------------------
// ГЕНЕРАЦИЯ СПРАЙТОВ ПЕРСОНАЖА В КОДЕ
//
// Спрайтшит рисуется при старте сцены, внешние картинки не нужны.
// Раскладка кадров такая же, как в старых анимациях:
//   кадры 0-1 — покой (idle)
//   кадры 2-5 — ходьба (walk)
// Персонаж смотрит вправо. Для движения влево используй setFlipX(true).
// ---------------------------------------------------------

export const PLAYER_FRAME_W = 48;
export const PLAYER_FRAME_H = 64;
const FRAME_COUNT = 6;

export const PLAYER_COLORS: Record<string, number> = {
    blue: 0x3fa7ff,
    red: 0xe5484d,
    green: 0x3ecf8e,
    yellow: 0xf5c542,
    purple: 0x9b6bff,
    orange: 0xff8a3d,
    pink: 0xff7eb6,
    cyan: 0x4fe3e3,
};

export const DEFAULT_PLAYER_COLOR = "blue";

// Ключ текстуры по названию цвета. Синий — это просто "player".
export function getPlayerTextureKey(color?: string): string {
    if (!color || color === DEFAULT_PLAYER_COLOR) return "player";
    return `player-${color}`;
}

export function getAllPlayerTextureKeys(): string[] {
    return Object.keys(PLAYER_COLORS).map((c) => getPlayerTextureKey(c));
}

// ---------------------------------------------------------
// ПОЗЫ
// ---------------------------------------------------------

interface Pose {
    bob: number; // сдвиг тела вниз (дыхание / шаг)
    legL: number; // подъём левой ноги (отрицательное = выше)
    legR: number;
    armL: number; // сдвиг левой руки
    armR: number;
    light: boolean; // горит ли лампочка на антенне
}

const POSES: Pose[] = [
    // idle
    { bob: 0, legL: 0, legR: 0, armL: 0, armR: 0, light: false },
    { bob: 1, legL: 0, legR: 0, armL: 0, armR: 0, light: true },
    // walk
    { bob: 0, legL: -3, legR: 0, armL: 2, armR: -2, light: false },
    { bob: 1, legL: -1, legR: -1, armL: 0, armR: 0, light: false },
    { bob: 0, legL: 0, legR: -3, armL: -2, armR: 2, light: true },
    { bob: 1, legL: -1, legR: -1, armL: 0, armR: 0, light: true },
];

// ---------------------------------------------------------
// ПУБЛИЧНОЕ API
// ---------------------------------------------------------

// Создаёт текстуры всех цветов. Вызывать в create() сцены до создания игрока.
export function createPlayerTextures(scene: Phaser.Scene): void {
    for (const [color, value] of Object.entries(PLAYER_COLORS)) {
        createPlayerTexture(scene, getPlayerTextureKey(color), value);
    }
}

export function createPlayerTexture(
    scene: Phaser.Scene,
    key: string,
    suitColor: number,
): void {
    if (scene.textures.exists(key)) {
        const existing = scene.textures.get(key);
        const data = existing.customData as Record<string, unknown>;

        // Уже наша — ничего не делаем. Иначе заменяем старую загруженную картинку.
        if (data.generatedByCode === true) return;

        scene.textures.remove(key);
    }

    const g = scene.make.graphics({ x: 0, y: 0 }, false);

    for (let i = 0; i < FRAME_COUNT; i++) {
        drawFrame(g, i * PLAYER_FRAME_W, suitColor, POSES[i]);
    }

    g.generateTexture(key, PLAYER_FRAME_W * FRAME_COUNT, PLAYER_FRAME_H);
    g.destroy();

    const texture = scene.textures.get(key);
    (texture.customData as Record<string, unknown>).generatedByCode = true;

    for (let i = 0; i < FRAME_COUNT; i++) {
        texture.add(i, 0, i * PLAYER_FRAME_W, 0, PLAYER_FRAME_W, PLAYER_FRAME_H);
    }
}

// ---------------------------------------------------------
// РИСОВАНИЕ ОДНОГО КАДРА
// ---------------------------------------------------------

function shade(color: number, factor: number): number {
    const r = Math.min(255, Math.round(((color >> 16) & 255) * factor));
    const g = Math.min(255, Math.round(((color >> 8) & 255) * factor));
    const b = Math.min(255, Math.round((color & 255) * factor));
    return (r << 16) | (g << 8) | b;
}

function drawFrame(
    g: Phaser.GameObjects.Graphics,
    ox: number,
    suit: number,
    pose: Pose,
): void {
    const dark = shade(suit, 0.62);
    const light = shade(suit, 1.25);
    const outline = 0x10161c;
    const b = pose.bob;
    const cx = ox + 24;

    // --- тень на земле ---
    g.fillStyle(0x000000, 0.3);
    g.fillEllipse(cx, 59, 30, 7);

    // --- рюкзак с кислородом (виден сзади слева) ---
    g.fillStyle(dark, 1);
    g.fillRoundedRect(cx - 19, 32 + b, 9, 17, 3);
    g.lineStyle(2, outline, 1);
    g.strokeRoundedRect(cx - 19, 32 + b, 9, 17, 3);
    g.fillStyle(0x65d6c5, 1);
    g.fillRect(cx - 17, 37 + b, 5, 3);

    // --- ноги ---
    const leg = (x: number, dy: number): void => {
        g.fillStyle(suit, 1);
        g.fillRoundedRect(x, 45 + dy, 9, 12, 3);
        g.lineStyle(2, outline, 1);
        g.strokeRoundedRect(x, 45 + dy, 9, 12, 3);

        // ботинок
        g.fillStyle(0x2b333b, 1);
        g.fillRoundedRect(x - 1, 52 + dy, 11, 6, 3);
        g.lineStyle(2, outline, 1);
        g.strokeRoundedRect(x - 1, 52 + dy, 11, 6, 3);
    };

    leg(cx - 11, pose.legL);
    leg(cx + 2, pose.legR);

    // --- торс ---
    g.fillStyle(suit, 1);
    g.fillRoundedRect(cx - 10, 32 + b, 20, 16, 5);
    g.lineStyle(2, outline, 1);
    g.strokeRoundedRect(cx - 10, 32 + b, 20, 16, 5);

    // пояс
    g.fillStyle(dark, 1);
    g.fillRect(cx - 9, 43 + b, 18, 3);

    // панель на груди
    g.fillStyle(0x151c22, 1);
    g.fillRoundedRect(cx - 5, 35 + b, 11, 6, 2);
    g.fillStyle(0x65d6c5, 1);
    g.fillCircle(cx - 2, 38 + b, 1.3);
    g.fillStyle(0xf1c40f, 1);
    g.fillCircle(cx + 1, 38 + b, 1.3);
    g.fillStyle(0xe74c3c, 1);
    g.fillCircle(cx + 4, 38 + b, 1.3);

    // --- руки ---
    const arm = (x: number, dy: number): void => {
        g.fillStyle(light, 1);
        g.fillRoundedRect(x, 34 + b + dy, 6, 12, 3);
        g.lineStyle(2, outline, 1);
        g.strokeRoundedRect(x, 34 + b + dy, 6, 12, 3);

        // перчатка
        g.fillStyle(0xdfe6ea, 1);
        g.fillCircle(x + 3, 47 + b + dy, 3.5);
        g.lineStyle(1.5, outline, 1);
        g.strokeCircle(x + 3, 47 + b + dy, 3.5);
    };

    arm(cx - 16, pose.armL);
    arm(cx + 10, pose.armR);

    // --- воротник ---
    g.fillStyle(dark, 1);
    g.fillRoundedRect(cx - 8, 33 + b, 16, 4, 2);

    // --- шлем ---
    g.fillStyle(0xe9eff3, 1);
    g.fillCircle(cx, 22 + b, 14);
    g.lineStyle(2, outline, 1);
    g.strokeCircle(cx, 22 + b, 14);

    // боковая лампа шлема цвета костюма
    g.fillStyle(light, 1);
    g.fillCircle(cx - 11, 24 + b, 2.4);

    // визор, сдвинут вправо — так видно, куда смотрит персонаж
    g.fillStyle(0x0d1822, 1);
    g.fillRoundedRect(cx - 6, 15 + b, 19, 14, 7);
    g.lineStyle(2, 0x3b4b57, 1);
    g.strokeRoundedRect(cx - 6, 15 + b, 19, 14, 7);

    // отражение в визоре
    g.fillStyle(0x65d6c5, 0.35);
    g.fillRoundedRect(cx - 3, 17 + b, 13, 6, 3);
    g.fillStyle(0xffffff, 0.75);
    g.fillRoundedRect(cx - 2, 17 + b, 5, 2, 1);

    // блик на шлеме
    g.fillStyle(0xffffff, 0.6);
    g.fillCircle(cx - 8, 14 + b, 2.2);

    // антенна с лампочкой
    g.lineStyle(2, 0x56626d, 1);
    g.lineBetween(cx - 4, 9 + b, cx - 4, 5 + b);
    g.fillStyle(pose.light ? 0xff5c5c : 0x7a2e2e, 1);
    g.fillCircle(cx - 4, 3.5 + b, 2.2);
}