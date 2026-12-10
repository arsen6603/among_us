import Phaser from "phaser";

// ---------------------------------------------------------
// UI-ПОМОЩНИК
// Все объекты создаются в экранных координатах (scrollFactor = 0)
// относительно центра панели. Не используем Container, чтобы
// интерактивность не ломалась при движении камеры.
// ---------------------------------------------------------

type Visual = Phaser.GameObjects.GameObject & {
    setScrollFactor(x: number, y?: number): unknown;
    setDepth(value: number): unknown;
};

export class Ui {
    readonly scene: Phaser.Scene;
    readonly cx: number;
    readonly cy: number;

    private depth: number;
    private objects: Phaser.GameObjects.GameObject[] = [];
    private cleanups: Array<() => void> = [];

    constructor(scene: Phaser.Scene, cx: number, cy: number, depth: number) {
        this.scene = scene;
        this.cx = cx;
        this.cy = cy;
        this.depth = depth;
    }

    private track<T extends Visual>(obj: T): T {
        obj.setScrollFactor(0);
        obj.setDepth(this.depth);
        this.objects.push(obj);
        return obj;
    }

    rect(
        x: number,
        y: number,
        w: number,
        h: number,
        color: number,
        alpha = 1,
    ): Phaser.GameObjects.Rectangle {
        return this.track(
            this.scene.add.rectangle(this.cx + x, this.cy + y, w, h, color, alpha),
        );
    }

    circle(
        x: number,
        y: number,
        radius: number,
        color: number,
        alpha = 1,
    ): Phaser.GameObjects.Arc {
        return this.track(
            this.scene.add.circle(this.cx + x, this.cy + y, radius, color, alpha),
        );
    }

    text(
        x: number,
        y: number,
        value: string,
        size = 20,
        color = "#ffffff",
    ): Phaser.GameObjects.Text {
        const t = this.scene.add.text(this.cx + x, this.cy + y, value, {
            fontFamily: "Arial",
            fontSize: `${size}px`,
            color,
            fontStyle: "bold",
        });
        t.setOrigin(0.5);
        return this.track(t);
    }

    // Graphics с началом координат в центре панели
    graphics(): Phaser.GameObjects.Graphics {
        const g = this.scene.add.graphics();
        g.setPosition(this.cx, this.cy);
        return this.track(g);
    }

    // Координаты указателя относительно центра панели
    onMove(cb: (x: number, y: number) => void): void {
        const handler = (p: Phaser.Input.Pointer): void =>
            cb(p.x - this.cx, p.y - this.cy);
        this.scene.input.on("pointermove", handler);
        this.cleanups.push(() => this.scene.input.off("pointermove", handler));
    }

    onUp(cb: (x: number, y: number) => void): void {
        const handler = (p: Phaser.Input.Pointer): void =>
            cb(p.x - this.cx, p.y - this.cy);
        this.scene.input.on("pointerup", handler);
        this.cleanups.push(() => this.scene.input.off("pointerup", handler));
    }

    every(ms: number, cb: () => void): void {
        const timer = this.scene.time.addEvent({
            delay: ms,
            loop: true,
            callback: cb,
        });
        this.cleanups.push(() => timer.remove(false));
    }

    onCleanup(fn: () => void): void {
        this.cleanups.push(fn);
    }

    destroy(): void {
        for (const fn of this.cleanups) fn();
        for (const obj of this.objects) obj.destroy();
        this.cleanups = [];
        this.objects = [];
    }
}

// ---------------------------------------------------------
// ТИПЫ
// ---------------------------------------------------------

export type MinigameKind =
    | "wires"
    | "swipe"
    | "upload"
    | "shields"
    | "fuel"
    | "filter";

export type Minigame = (ui: Ui, done: () => void) => void;

// Рабочая область мини-игры: примерно x от -300 до 300, y от -135 до 200.
// Подсказка-заголовок всегда на y = -135.

const HINT_Y = -135;
const HINT_COLOR = "#cfd8dc";

// ---------------------------------------------------------
// 1. FIX WIRING — соединить провода одного цвета
// ---------------------------------------------------------

const wires: Minigame = (ui, done) => {
    ui.text(0, HINT_Y, "Connect wires of the same color", 22, HINT_COLOR);

    const colors = [0xe74c3c, 0x3498db, 0xf1c40f, 0xe84393];
    const ys = [-70, -10, 50, 110];
    const LX = -220;
    const RX = 220;

    const leftOrder = Phaser.Utils.Array.Shuffle([0, 1, 2, 3]);
    const rightOrder = Phaser.Utils.Array.Shuffle([0, 1, 2, 3]);

    const g = ui.graphics();
    const connected = new Set<number>();
    let dragging: number | null = null;
    let px = 0;
    let py = 0;

    const redraw = (): void => {
        g.clear();

        for (const c of connected) {
            g.lineStyle(10, colors[c], 1);
            g.lineBetween(
                LX,
                ys[leftOrder.indexOf(c)],
                RX,
                ys[rightOrder.indexOf(c)],
            );
        }

        if (dragging !== null) {
            g.lineStyle(10, colors[dragging], 1);
            g.lineBetween(LX, ys[leftOrder.indexOf(dragging)], px, py);
        }
    };

    leftOrder.forEach((c, i) => {
        const plug = ui.rect(LX, ys[i], 36, 36, colors[c]);
        plug.setInteractive({ useHandCursor: true });
        plug.on("pointerdown", (p: Phaser.Input.Pointer) => {
            if (connected.has(c)) return;
            dragging = c;
            px = p.x - ui.cx;
            py = p.y - ui.cy;
            redraw();
        });
    });

    rightOrder.forEach((c, i) => {
        ui.rect(RX, ys[i], 36, 36, colors[c]);
    });

    ui.onMove((x, y) => {
        if (dragging === null) return;
        px = x;
        py = y;
        redraw();
    });

    ui.onUp((x, y) => {
        if (dragging === null) return;

        const c = dragging;
        dragging = null;

        const targetY = ys[rightOrder.indexOf(c)];
        if (Math.hypot(x - RX, y - targetY) < 34) connected.add(c);

        redraw();
        if (connected.size === colors.length) done();
    });
};

// ---------------------------------------------------------
// 2. SWIPE CARD — протянуть карту не слишком быстро и не слишком медленно
// ---------------------------------------------------------

const swipe: Minigame = (ui, done) => {
    ui.text(0, HINT_Y, "Drag the card through the reader", 22, HINT_COLOR);

    const L = -230;
    const R = 230;

    ui.rect(0, 40, 520, 14, 0x1b2228);
    ui.rect(R + 30, 40, 40, 100, 0x56616c);

    const message = ui.text(0, 130, "", 20, "#f1c40f");
    const card = ui.rect(L, 40, 90, 60, 0x65d6c5);
    card.setInteractive({ useHandCursor: true });

    let dragging = false;
    let startedAt = 0;

    const reset = (): void => {
        dragging = false;
        card.setX(ui.cx + L);
    };

    card.on("pointerdown", () => {
        dragging = true;
        startedAt = ui.scene.time.now;
        message.setText("");
    });

    ui.onMove((x) => {
        if (!dragging) return;

        const lx = Phaser.Math.Clamp(x, L, R);
        card.setX(ui.cx + lx);

        if (lx < R) return;

        const elapsed = ui.scene.time.now - startedAt;

        if (elapsed < 500) {
            message.setText("TOO FAST. TRY AGAIN");
            reset();
        } else if (elapsed > 1600) {
            message.setText("TOO SLOW. TRY AGAIN");
            reset();
        } else {
            dragging = false;
            done();
        }
    });

    ui.onUp(() => {
        if (dragging) reset();
    });
};

// ---------------------------------------------------------
// 3. UPLOAD / DOWNLOAD — нажать и подождать
// ---------------------------------------------------------

const upload: Minigame = (ui, done) => {
    ui.text(0, HINT_Y, "Transfer the data", 22, HINT_COLOR);

    ui.rect(0, 20, 420, 34, 0x1b2228);
    const bar = ui.rect(-204, 20, 1, 26, 0x65d6c5);
    bar.setOrigin(0, 0.5);

    const percent = ui.text(0, 20, "0%", 18);

    const button = ui.rect(0, 120, 220, 56, 0x2d7d73);
    button.setInteractive({ useHandCursor: true });
    const label = ui.text(0, 120, "START", 24);

    let started = false;

    button.on("pointerdown", () => {
        if (started) return;
        started = true;

        label.setText("TRANSFERRING...");
        button.setFillStyle(0x3d454d);

        const tween = ui.scene.tweens.addCounter({
            from: 0,
            to: 100,
            duration: 4000,
            onUpdate: (t) => {
                const value = t.getValue() ?? 0;
                bar.setSize(Math.max(1, (408 * value) / 100), 26);
                percent.setText(`${Math.round(value)}%`);
            },
            onComplete: () => done(),
        });

        ui.onCleanup(() => tween.stop());
    });
};

// ---------------------------------------------------------
// 4. PRIME SHIELDS — погасить все горящие панели
// ---------------------------------------------------------

const shields: Minigame = (ui, done) => {
    ui.text(0, HINT_Y, "Click every lit panel", 22, HINT_COLOR);

    const LIT = 0xe74c3c;
    const OFF = 0x2c3e50;

    const indices = Phaser.Utils.Array.Shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    const lit = new Set<number>(indices.slice(0, Phaser.Math.Between(4, 6)));

    for (let i = 0; i < 9; i++) {
        const col = i % 3;
        const row = Math.floor(i / 3);

        const cell = ui.rect(
            (col - 1) * 96,
            -66 + row * 96,
            84,
            84,
            lit.has(i) ? LIT : OFF,
        );
        cell.setInteractive({ useHandCursor: true });

        cell.on("pointerdown", () => {
            if (!lit.has(i)) return;

            lit.delete(i);
            cell.setFillStyle(OFF);

            if (lit.size === 0) done();
        });
    }
};

// ---------------------------------------------------------
// 5. FUEL — удерживать кнопку, пока бак не наполнится
// ---------------------------------------------------------

const fuel: Minigame = (ui, done) => {
    ui.text(0, HINT_Y, "Hold the button to fill the tank", 22, HINT_COLOR);

    ui.rect(0, -20, 420, 36, 0x1b2228);
    const bar = ui.rect(-204, -20, 1, 28, 0xf39c12);
    bar.setOrigin(0, 0.5);

    const button = ui.rect(0, 100, 240, 70, 0x2d7d73);
    button.setInteractive({ useHandCursor: true });
    ui.text(0, 100, "HOLD", 26);

    let holding = false;
    let value = 0;
    let finished = false;

    button.on("pointerdown", () => {
        holding = true;
        button.setFillStyle(0x3fae9f);
    });

    ui.onUp(() => {
        holding = false;
        button.setFillStyle(0x2d7d73);
    });

    ui.every(30, () => {
        if (!holding || finished) return;

        value = Math.min(100, value + 1.4);
        bar.setSize(Math.max(1, (408 * value) / 100), 28);

        if (value >= 100) {
            finished = true;
            done();
        }
    });
};

// ---------------------------------------------------------
// 6. CLEAN FILTER — убрать все листья
// ---------------------------------------------------------

const filter: Minigame = (ui, done) => {
    ui.text(0, HINT_Y, "Click the leaves to clean the filter", 22, HINT_COLOR);

    ui.rect(0, 40, 540, 230, 0x1b2228);
    ui.rect(0, 40, 520, 210, 0x232d36);

    let remaining = 7;

    for (let i = 0; i < remaining; i++) {
        const x = Phaser.Math.Between(-230, 230);
        const y = Phaser.Math.Between(-40, 120);

        const leaf = ui.circle(x, y, 20, 0x4caf50);
        leaf.setInteractive({ useHandCursor: true });

        leaf.on("pointerdown", () => {
            leaf.disableInteractive();

            ui.scene.tweens.add({
                targets: leaf,
                alpha: 0,
                scale: 0.2,
                duration: 180,
            });

            remaining--;
            if (remaining === 0) done();
        });
    }
};

// ---------------------------------------------------------

export const MINIGAMES: Record<MinigameKind, Minigame> = {
    wires,
    swipe,
    upload,
    shields,
    fuel,
    filter,
};