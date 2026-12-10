import Phaser from "phaser";

import { Player } from "../entities/Player";
import { createPlayerAnimations } from "../animations/playerAnimations";
import { createMap, MAP_WIDTH, MAP_HEIGHT } from "../maps/gameMap";
import { createTaskSystem, TaskSystem } from "../tasks/tasks";

export class GameScene extends Phaser.Scene {
    private localPlayer!: Player;

    private walls!: Phaser.Physics.Arcade.StaticGroup;

    private tasks!: TaskSystem;

    constructor() {
        super("GameScene");
    }

    create(): void {
        // Размер всей карты
        this.physics.world.setBounds(0, 0, MAP_WIDTH, MAP_HEIGHT);

        // Создаём карту
        const map = createMap(this);

        this.walls = map.walls;

        // Анимации игрока
        createPlayerAnimations(this);

        // Старт игрока в центре (в столовой)
        const spawn = map.spawn;

        this.localPlayer = new Player(
            this,
            {
                id: "local-player",
                username: "Player",
                x: spawn.x,
                y: spawn.y,
                direction: "down",
            },
            true,
        );

        // =============================================
        // COLLISION
        // =============================================

        this.physics.add.collider(this.localPlayer, this.walls);

        // =============================================
        // CAMERA
        // =============================================

        this.cameras.main.setBounds(0, 0, MAP_WIDTH, MAP_HEIGHT);

        this.cameras.main.startFollow(this.localPlayer, true, 0.08, 0.08);

        this.cameras.main.setZoom(1);

        this.localPlayer.setDepth(100);

        // =============================================
        // TASKS
        // =============================================

        this.tasks = createTaskSystem(this, this.localPlayer, { count: 6 });
    }

    update(): void {
        if (!this.localPlayer) {
            return;
        }

        // Всегда обновляем задания (E, Esc, кнопка USE)
        this.tasks.update();

        // Пока открыто окно задания, игрок стоит на месте
        if (this.tasks.isBusy()) {
            this.localPlayer.setVelocity(0, 0);
            return;
        }

        this.localPlayer.updateLocal();
    }
}