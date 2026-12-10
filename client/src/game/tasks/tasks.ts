import Phaser from "phaser";
import { Ui, MINIGAMES } from "./minigames";
import type { MinigameKind } from "./minigames";

// ---------------------------------------------------------
// ЗАДАНИЯ
// Координаты подобраны под карту из map.ts (станции не твёрдые,
// стоят на полу комнат и не внутри машин/ящиков).
// ---------------------------------------------------------

export interface TaskDef {
    id: string;
    title: string;
    room: string;
    x: number;
    y: number;
    kind: MinigameKind;
}

export const ALL_TASKS: TaskDef[] = [
    // OXYGEN
    { id: "o2-filter", title: "Clean O2 Filter", room: "Oxygen", x: 120, y: 290, kind: "filter" },
    { id: "o2-shields", title: "Prime Shields", room: "Oxygen", x: 360, y: 290, kind: "shields" },

    // LABORATORY
    { id: "lab-wires", title: "Fix Wiring", room: "Laboratory", x: 760, y: 240, kind: "wires" },
    { id: "lab-upload", title: "Upload Sample Data", room: "Laboratory", x: 1040, y: 240, kind: "upload" },

    // MEDICAL
    { id: "med-filter", title: "Clean Vent Filter", room: "Medical", x: 1660, y: 260, kind: "filter" },

    // CAFETERIA
    { id: "cafe-swipe", title: "Swipe Card", room: "Cafeteria", x: 1100, y: 450, kind: "swipe" },
    { id: "cafe-wires", title: "Fix Wiring", room: "Cafeteria", x: 700, y: 650, kind: "wires" },

    // GENERATOR
    { id: "gen-fuel", title: "Fuel Generator", room: "Generator", x: 120, y: 830, kind: "fuel" },
    { id: "gen-wires", title: "Fix Wiring", room: "Generator", x: 360, y: 830, kind: "wires" },

    // STORAGE
    { id: "sto-fuel", title: "Fuel Engines", room: "Storage", x: 780, y: 870, kind: "fuel" },
    { id: "sto-shields", title: "Prime Shields", room: "Storage", x: 1020, y: 870, kind: "shields" },

    // COMMUNICATIONS
    { id: "com-download", title: "Download Data", room: "Communications", x: 1660, y: 850, kind: "upload" },
    { id: "com-swipe", title: "Swipe Card", room: "Communications", x: 1460, y: 850, kind: "swipe" },
];

const USE_RADIUS = 80;
const PANEL_W = 640;
const PANEL_H = 420;

const GREEN = 0x2ecc71;
const YELLOW = 0xf1c40f;

interface Positioned {
    x: number;
    y: number;
}

interface Marker {
    ring: Phaser.GameObjects.Arc;
    mark: Phaser.GameObjects.Text;
    pulse: Phaser.Tweens.Tween;
}

export interface TaskSystemOptions {
    // сколько заданий выдать игроку
    count?: number;
}

type Fixed = Phaser.GameObjects.GameObject & {
    setScrollFactor(x: number, y?: number): unknown;
    setDepth(value: number): unknown;
};

// ---------------------------------------------------------
// СИСТЕМА ЗАДАНИЙ
// ---------------------------------------------------------

export class TaskSystem {
    private scene: Phaser.Scene;
    private player: Positioned;

    private tasks: TaskDef[];
    private completed = new Set<string>();
    private markers = new Map<string, Marker>();

    private hudObjects: Phaser.GameObjects.GameObject[] = [];
    private barFill!: Phaser.GameObjects.Rectangle;
    private listTexts = new Map<string, Phaser.GameObjects.Text>();
    private useButton!: Phaser.GameObjects.Rectangle;
    private useLabel!: Phaser.GameObjects.Text;

    private keyUse?: Phaser.Input.Keyboard.Key;
    private keyEsc?: Phaser.Input.Keyboard.Key;

    private ui: Ui | null = null;
    private busy = false;
    private nearby: TaskDef | null = null;

    constructor(
        scene: Phaser.Scene,
        player: Positioned,
        options: TaskSystemOptions = {},
    ) {
        this.scene = scene;
        this.player = player;

        const count = Math.min(options.count ?? 6, ALL_TASKS.length);
        this.tasks = Phaser.Utils.Array.Shuffle([...ALL_TASKS]).slice(0, count);

        this.createStations();
        this.createHud();

        this.keyUse = scene.input.keyboard?.addKey(
            Phaser.Input.Keyboard.KeyCodes.E,
        );
        this.keyEsc = scene.input.keyboard?.addKey(
            Phaser.Input.Keyboard.KeyCodes.ESC,
        );

        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
    }

    // --- публичное API ---------------------------------------------------

    // Пока true — движение игрока нужно блокировать
    isBusy(): boolean {
        return this.busy;
    }

    getProgress(): { done: number; total: number } {
        return { done: this.completed.size, total: this.tasks.length };
    }

    getAssigned(): TaskDef[] {
        return [...this.tasks];
    }

    // Вызывать каждый кадр из update() сцены
    update(): void {
        const usePressed = this.keyUse
            ? Phaser.Input.Keyboard.JustDown(this.keyUse)
            : false;
        const escPressed = this.keyEsc
            ? Phaser.Input.Keyboard.JustDown(this.keyEsc)
            : false;

        if (this.busy) {
            if (escPressed) this.close();
            return;
        }

        const nearby = this.findNearby();

        if (nearby !== this.nearby) {
            this.nearby = nearby;
            this.refreshHud();
        }

        const canUse = this.nearby !== null;
        this.useButton.setVisible(canUse);
        this.useLabel.setVisible(canUse);

        if (canUse && usePressed && this.nearby) this.open(this.nearby);
    }

    destroy(): void {
        this.close();

        for (const obj of this.hudObjects) obj.destroy();
        this.hudObjects = [];

        for (const m of this.markers.values()) {
            m.pulse.stop();
            m.ring.destroy();
            m.mark.destroy();
        }
        this.markers.clear();

        if (this.keyUse) this.scene.input.keyboard?.removeKey(this.keyUse);
        if (this.keyEsc) this.scene.input.keyboard?.removeKey(this.keyEsc);
    }

    // --- станции в мире --------------------------------------------------

    private createStations(): void {
        for (const t of this.tasks) {
            const base = this.scene.add.graphics();
            base.setDepth(-9);
            base.fillStyle(0x171c22, 1);
            base.fillRoundedRect(t.x - 20, t.y - 20, 40, 40, 8);
            base.lineStyle(2, 0x56616c, 1);
            base.strokeRoundedRect(t.x - 20, t.y - 20, 40, 40, 8);

            const ring = this.scene.add.circle(t.x, t.y, 28, YELLOW, 0.25);
            ring.setStrokeStyle(2, YELLOW, 0.9);
            ring.setDepth(-8);

            const mark = this.scene.add.text(t.x, t.y, "!", {
                fontFamily: "Arial",
                fontSize: "26px",
                color: "#f1c40f",
                fontStyle: "bold",
            });
            mark.setOrigin(0.5);
            mark.setDepth(-7);

            const pulse = this.scene.tweens.add({
                targets: ring,
                scale: { from: 1, to: 1.3 },
                alpha: { from: 0.9, to: 0.4 },
                duration: 700,
                yoyo: true,
                repeat: -1,
            });

            this.markers.set(t.id, { ring, mark, pulse });
        }
    }

    private markDone(task: TaskDef): void {
        const m = this.markers.get(task.id);
        if (!m) return;

        m.pulse.stop();
        m.ring.setScale(1);
        m.ring.setAlpha(1);
        m.ring.setFillStyle(GREEN, 0.25);
        m.ring.setStrokeStyle(2, GREEN, 0.9);
        m.mark.setText("✓");
        m.mark.setColor("#2ecc71");
    }

    // --- HUD -------------------------------------------------------------

    private fixed<T extends Fixed>(obj: T, depth = 900): T {
        obj.setScrollFactor(0);
        obj.setDepth(depth);
        this.hudObjects.push(obj);
        return obj;
    }

    private createHud(): void {
        const W = this.scene.scale.width;
        const H = this.scene.scale.height;

        // Общий прогресс
        const barBg = this.fixed(
            this.scene.add.rectangle(20, 20, 300, 22, 0x11161c, 0.85),
        );
        barBg.setOrigin(0, 0);
        barBg.setStrokeStyle(2, 0x59636d, 1);

        this.barFill = this.fixed(
            this.scene.add.rectangle(22, 22, 1, 18, GREEN, 1),
        );
        this.barFill.setOrigin(0, 0);

        this.fixed(
            this.scene.add
                .text(170, 31, "TOTAL TASKS COMPLETED", {
                    fontFamily: "Arial",
                    fontSize: "12px",
                    color: "#ffffff",
                    fontStyle: "bold",
                })
                .setOrigin(0.5),
        );

        // Список заданий
        this.tasks.forEach((t, i) => {
            const text = this.fixed(
                this.scene.add.text(20, 56 + i * 22, "", {
                    fontFamily: "Arial",
                    fontSize: "16px",
                    color: "#ffffff",
                    fontStyle: "bold",
                    stroke: "#000000",
                    strokeThickness: 3,
                }),
            );
            this.listTexts.set(t.id, text);
        });

        // Кнопка USE (для клавиши E и для касания на телефоне)
        this.useButton = this.fixed(
            this.scene.add.rectangle(W - 110, H - 90, 160, 70, 0x2d7d73, 1),
        );
        this.useButton.setStrokeStyle(3, 0x65d6c5, 1);
        this.useButton.setInteractive({ useHandCursor: true });
        this.useButton.on("pointerdown", () => {
            if (this.nearby && !this.busy) this.open(this.nearby);
        });

        this.useLabel = this.fixed(
            this.scene.add
                .text(W - 110, H - 90, "USE (E)", {
                    fontFamily: "Arial",
                    fontSize: "22px",
                    color: "#ffffff",
                    fontStyle: "bold",
                })
                .setOrigin(0.5),
            901,
        );

        this.useButton.setVisible(false);
        this.useLabel.setVisible(false);

        this.refreshHud();
    }

    private refreshHud(): void {
        const total = this.tasks.length;
        const done = this.completed.size;

        this.barFill.setSize(Math.max(1, (296 * done) / total), 18);

        for (const t of this.tasks) {
            const text = this.listTexts.get(t.id);
            if (!text) continue;

            const isDone = this.completed.has(t.id);
            text.setText(`${isDone ? "✓ " : ""}${t.room}: ${t.title}`);

            if (isDone) text.setColor("#2ecc71");
            else if (this.nearby?.id === t.id) text.setColor("#f1c40f");
            else text.setColor("#ffffff");
        }
    }

    // --- поиск ближайшего задания ---------------------------------------

    private findNearby(): TaskDef | null {
        let best: TaskDef | null = null;
        let bestDistance = USE_RADIUS;

        for (const t of this.tasks) {
            if (this.completed.has(t.id)) continue;

            const d = Phaser.Math.Distance.Between(
                this.player.x,
                this.player.y,
                t.x,
                t.y,
            );

            if (d < bestDistance) {
                bestDistance = d;
                best = t;
            }
        }

        return best;
    }

    // --- окно мини-игры --------------------------------------------------

    private open(task: TaskDef): void {
        if (this.busy) return;

        this.busy = true;
        this.useButton.setVisible(false);
        this.useLabel.setVisible(false);

        const W = this.scene.scale.width;
        const H = this.scene.scale.height;

        const ui = new Ui(this.scene, W / 2, H / 2, 2000);
        this.ui = ui;

        // Затемнение + перехват кликов
        const blocker = ui.rect(0, 0, W * 2, H * 2, 0x000000, 0.6);
        blocker.setInteractive();

        const panel = ui.rect(0, 0, PANEL_W, PANEL_H, 0x1b232b, 1);
        panel.setStrokeStyle(3, 0x65d6c5, 1);

        ui.text(0, -PANEL_H / 2 + 28, task.title.toUpperCase(), 24, "#65d6c5");

        const close = ui.text(PANEL_W / 2 - 26, -PANEL_H / 2 + 26, "X", 26);
        close.setInteractive({ useHandCursor: true });
        close.on("pointerdown", () => this.close());

        let finished = false;

        const finish = (): void => {
            if (finished) return;
            finished = true;

            this.completed.add(task.id);
            this.markDone(task);
            this.refreshHud();

            ui.text(0, PANEL_H / 2 - 30, "TASK COMPLETE", 26, "#2ecc71");

            const { done, total } = this.getProgress();
            this.scene.events.emit("task-completed", task, done, total);

            if (done === total) {
                this.scene.events.emit("all-tasks-done");
                this.showBanner("ALL TASKS COMPLETE!");
            }

            this.scene.time.delayedCall(800, () => {
                if (this.ui === ui) this.close();
            });
        };

        MINIGAMES[task.kind](ui, finish);
    }

    private close(): void {
        if (this.ui) {
            this.ui.destroy();
            this.ui = null;
        }

        this.busy = false;
        this.nearby = null;
    }

    private showBanner(message: string): void {
        const W = this.scene.scale.width;

        const banner = this.scene.add.text(W / 2, 80, message, {
            fontFamily: "Arial",
            fontSize: "36px",
            color: "#2ecc71",
            fontStyle: "bold",
            stroke: "#000000",
            strokeThickness: 6,
        });
        banner.setOrigin(0.5);
        banner.setScrollFactor(0);
        banner.setDepth(950);

        this.scene.tweens.add({
            targets: banner,
            alpha: 0,
            delay: 2500,
            duration: 800,
            onComplete: () => banner.destroy(),
        });
    }
}

export function createTaskSystem(
    scene: Phaser.Scene,
    player: Positioned,
    options?: TaskSystemOptions,
): TaskSystem {
    return new TaskSystem(scene, player, options);
}