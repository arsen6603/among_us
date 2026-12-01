import Phaser from 'phaser';

import { Player, PlayerData } from '../entities/Player';
import {
    getSpawnPoint,
} from '../maps/spawnPoints';

import {
    createPlayerAnimations,
} from '../animations/playerAnimations';

export class GameScene extends Phaser.Scene {
    private localPlayer!: Player;

    private players:
        Map<string, Player> = new Map();

    constructor() {
        super('GameScene');
    }

    create(): void {
        this.createWorld();

        createPlayerAnimations(this);

        this.createLocalPlayer();

        this.setupCamera();
    }

    update(): void {
        if (!this.localPlayer) {
            return;
        }

        this.localPlayer.updateLocal();
    }

    private createWorld(): void {
        const worldWidth = 2000;
        const worldHeight = 1200;

        this.physics.world.setBounds(
            0,
            0,
            worldWidth,
            worldHeight,
        );

        this.cameras.main.setBounds(
            0,
            0,
            worldWidth,
            worldHeight,
        );

        // Временный фон.
        this.add.rectangle(
            worldWidth / 2,
            worldHeight / 2,
            worldWidth,
            worldHeight,
            0x20242a,
        );

        this.createWalls();
    }

    private createWalls(): void {
        const graphics =
            this.add.graphics();

        graphics.fillStyle(
            0x3a4048,
            1,
        );

        // Верхняя стена.
        graphics.fillRect(
            0,
            0,
            2000,
            40,
        );

        // Нижняя стена.
        graphics.fillRect(
            0,
            1160,
            2000,
            40,
        );

        // Левая стена.
        graphics.fillRect(
            0,
            0,
            40,
            1200,
        );

        // Правая стена.
        graphics.fillRect(
            1960,
            0,
            40,
            1200,
        );
    }

    private createLocalPlayer(): void {
        const spawn =
            getSpawnPoint(0);

        const data: PlayerData = {
            id: 'local-player',
            username: 'Player',
            x: spawn.x,
            y: spawn.y,
            direction: 'down',
        };

        /*
         * Сейчас у нас ещё нет настоящего
         * player Sprite.
         *
         * Поэтому ниже временно создаём
         * простой круг.
         */

        this.createTemporaryPlayerTexture();

        this.localPlayer =
            new Player(
                this,
                data,
                true,
            );

        this.players.set(
            data.id,
            this.localPlayer,
        );
    }

    private createTemporaryPlayerTexture(): void {
        if (this.textures.exists('player')) {
            return;
        }

        const graphics =
            this.make.graphics({
                x: 0,
                y: 0,
            });

        graphics.fillStyle(
            0x4caf50,
            1,
        );

        graphics.fillCircle(
            16,
            16,
            14,
        );

        graphics.generateTexture(
            'player',
            32,
            32,
        );

        graphics.destroy();
    }

    private setupCamera(): void {
        this.cameras.main.startFollow(
            this.localPlayer,
            true,
            0.08,
            0.08,
        );
    }

    /*
     * Позже этот метод будет использоваться
     * для создания других игроков,
     * которые пришли с сервера.
     */
    public addRemotePlayer(
        data: PlayerData,
    ): void {
        const player =
            new Player(
                this,
                data,
                false,
            );

        this.players.set(
            data.id,
            player,
        );
    }

    /*
     * Позже сервер будет присылать
     * новые координаты игроков.
     */
    public updateRemotePlayer(
        data: PlayerData,
    ): void {
        const player =
            this.players.get(data.id);

        if (!player) {
            this.addRemotePlayer(data);

            return;
        }

        player.updateRemote(
            data.x,
            data.y,
            data.direction,
        );
    }

    public removeRemotePlayer(
        playerId: string,
    ): void {
        const player =
            this.players.get(playerId);

        if (!player) {
            return;
        }

        player.destroy();

        this.players.delete(
            playerId,
        );
    }
}