import Phaser from 'phaser';

export interface PlayerData {
    id: string;
    username: string;

    x: number;
    y: number;

    direction: 'up' | 'down' | 'left' | 'right';
}

export class Player extends Phaser.Physics.Arcade.Sprite {
    public readonly playerId: string;
    public username: string;

    public direction: PlayerData['direction'] = 'down';

    private readonly speed = 200;

    private cursors:
        Phaser.Types.Input.Keyboard.CursorKeys | null = null;

    private wasd: {
        W: Phaser.Input.Keyboard.Key;
        A: Phaser.Input.Keyboard.Key;
        S: Phaser.Input.Keyboard.Key;
        D: Phaser.Input.Keyboard.Key;
    } | null = null;

    private isLocalPlayer = false;

    constructor(
        scene: Phaser.Scene,
        data: PlayerData,
        isLocalPlayer = false,
    ) {
        super(
            scene,
            data.x,
            data.y,
            'player',
            0,
        );

        this.playerId = data.id;
        this.username = data.username;
        this.direction = data.direction;

        this.isLocalPlayer = isLocalPlayer;

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.setCollideWorldBounds(true);

        this.setOrigin(0.5, 0.5);

        this.createControls();
        this.createNameTag();

        this.play('player-idle');
    }

    private createControls(): void {
        if (!this.isLocalPlayer) {
            return;
        }

        if (!this.scene.input.keyboard) {
            return;
        }

        this.cursors =
            this.scene.input.keyboard.createCursorKeys();

        this.wasd =
            this.scene.input.keyboard.addKeys(
                'W,A,S,D',
            ) as typeof this.wasd;
    }

    private createNameTag(): void {
        // Пока имя игрока не отображаем.
        // Позже здесь можно добавить Phaser.Text.
    }

    public updateLocal(): void {
        if (!this.isLocalPlayer) {
            return;
        }

        if (!this.wasd || !this.cursors) {
            return;
        }

        let velocityX = 0;
        let velocityY = 0;

        if (
            this.wasd.A.isDown ||
            this.cursors.left.isDown
        ) {
            velocityX = -this.speed;
            this.direction = 'left';
        } else if (
            this.wasd.D.isDown ||
            this.cursors.right.isDown
        ) {
            velocityX = this.speed;
            this.direction = 'right';
        }

        if (
            this.wasd.W.isDown ||
            this.cursors.up.isDown
        ) {
            velocityY = -this.speed;
            this.direction = 'up';
        } else if (
            this.wasd.S.isDown ||
            this.cursors.down.isDown
        ) {
            velocityY = this.speed;
            this.direction = 'down';
        }

        if (
            velocityX !== 0 &&
            velocityY !== 0
        ) {
            const length =
                Math.sqrt(
                    velocityX * velocityX +
                    velocityY * velocityY,
                );

            velocityX =
                (velocityX / length) *
                this.speed;

            velocityY =
                (velocityY / length) *
                this.speed;
        }

        this.setVelocity(
            velocityX,
            velocityY,
        );

        this.updateAnimation();
    }

    public updateRemote(
        x: number,
        y: number,
        direction: PlayerData['direction'],
    ): void {
        if (this.isLocalPlayer) {
            return;
        }

        this.setPosition(x, y);

        this.direction = direction;

        this.updateAnimation();
    }

    private updateAnimation(): void {
        if (!this.body) {
            return;
        }

        const velocity =
            this.body.velocity;

        const isMoving =
            velocity.x !== 0 ||
            velocity.y !== 0;

        if (!isMoving) {
            this.play(
                'player-idle',
                true,
            );

            return;
        }

        this.play(
            'player-walk',
            true,
        );

        if (this.direction === 'left') {
            this.setFlipX(true);
        } else if (
            this.direction === 'right'
        ) {
            this.setFlipX(false);
        }
    }
}