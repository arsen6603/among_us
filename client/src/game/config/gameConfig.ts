import Phaser from 'phaser';

import { BootScene } from '../scenes/BootScene';
import { PreloadScene } from '../scenes/PreloadScene';
import { LobbyScene } from '../scenes/LobbyScene';
import { GameScene } from '../scenes/GameScene';

export const gameConfig: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,

    width: 1280,
    height: 720,

    parent: 'game-container',

    backgroundColor: '#20242a',

    pixelArt: true,

    physics: {
        default: 'arcade',

        arcade: {
            gravity: {
                x: 0,
                y: 0,
            },

            debug: false,
        },
    },

    scene: [
        BootScene,
        PreloadScene,
        LobbyScene,
        GameScene,
    ],

    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
    },
};