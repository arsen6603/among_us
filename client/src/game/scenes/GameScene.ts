import Phaser from "phaser";

import { Player } from "../entities/Player";
import { createPlayerAnimations } from "../animations/playerAnimations";
import { createMap } from "../maps/gameMap";
import { getSpawnPoint } from "../maps/spawnPoints";

export class GameScene extends Phaser.Scene {
    private localPlayer!: Player;

    private walls!: Phaser.Physics.Arcade.StaticGroup;

    constructor() {
        super("GameScene");
    }

    create(): void {
        // Размер всей карты
        this.physics.world.setBounds(
            0,
            0,
            1800,
            1100,
        );

        // Создаём карту
        const map = createMap(this);

        this.walls = map.walls;

        // Анимации игрока
        createPlayerAnimations(this);

        // Старт игрока в центре
        const spawn = getSpawnPoint("CENTER");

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

        this.physics.add.collider(
            this.localPlayer,
            this.walls,
        );

        // =============================================
        // CAMERA
        // =============================================

        this.cameras.main.setBounds(
            0,
            0,
            1800,
            1100,
        );

        this.cameras.main.startFollow(
            this.localPlayer,
            true,
            0.08,
            0.08,
        );

        this.cameras.main.setZoom(1);

        this.localPlayer.setDepth(100);
    }

    update(): void {
        if (!this.localPlayer) {
            return;
        }

        this.localPlayer.updateLocal();
    }
}