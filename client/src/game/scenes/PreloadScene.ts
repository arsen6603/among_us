import Phaser from 'phaser';

export class PreloadScene extends Phaser.Scene {
    constructor() {
        super('PreloadScene');
    }

    preload(): void {
        this.load.spritesheet(
            'player',
            'assets/player.svg',
            {
                frameWidth: 32,
                frameHeight: 32,
            },
        );
    }

    create(): void {
        this.scene.start('LobbyScene');
    }
}