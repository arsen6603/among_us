import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
    constructor() {
        super('BootScene');
    }

    preload(): void {
        // Здесь позже можно загрузить минимальные системные assets.
    }

    create(): void {
        this.scene.start('PreloadScene');
    }
}