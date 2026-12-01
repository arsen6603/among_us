import Phaser from 'phaser';

export class LobbyScene extends Phaser.Scene {
    constructor() {
        super('LobbyScene');
    }

    create(): void {
        const { width, height } = this.scale;

        this.add
            .text(
                width / 2,
                height / 2 - 40,
                'LOBBY',
                {
                    fontSize: '48px',
                    color: '#ffffff',
                },
            )
            .setOrigin(0.5);

        this.add
            .text(
                width / 2,
                height / 2 + 30,
                'Starting game...',
                {
                    fontSize: '24px',
                    color: '#aaaaaa',
                },
            )
            .setOrigin(0.5);

        // Временно автоматически запускаем GameScene.
        // Позже здесь будет ожидание START GAME от Lobby.
        this.time.delayedCall(1000, () => {
            this.scene.start('GameScene');
        });
    }
}