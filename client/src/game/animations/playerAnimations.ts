import Phaser from 'phaser';

export function createPlayerAnimations(
    scene: Phaser.Scene,
): void {
    if (!scene.anims.exists('player-idle')) {
        scene.anims.create({
            key: 'player-idle',
            frames: scene.anims.generateFrameNumbers(
                'player',
                {
                    start: 0,
                    end: 1,
                },
            ),
            frameRate: 2,
            repeat: -1,
        });
    }

    if (!scene.anims.exists('player-walk')) {
        scene.anims.create({
            key: 'player-walk',
            frames: scene.anims.generateFrameNumbers(
                'player',
                {
                    start: 2,
                    end: 5,
                },
            ),
            frameRate: 8,
            repeat: -1,
        });
    }
}