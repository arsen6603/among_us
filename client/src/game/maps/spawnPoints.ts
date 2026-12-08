export interface SpawnPoint {
    x: number;
    y: number;
}

const spawnPoints: Record<string, SpawnPoint> = {
    CENTER: {
        x: 900,
        y: 500,
    },

    OXYGEN: {
        x: 265,
        y: 260,
    },

    LABORATORY: {
        x: 900,
        y: 250,
    },

    MEDICAL: {
        x: 1535,
        y: 260,
    },

    GENERATOR: {
        x: 265,
        y: 860,
    },

    STORAGE: {
        x: 900,
        y: 870,
    },

    COMMUNICATIONS: {
        x: 1535,
        y: 860,
    },
};

export function getSpawnPoint(
    name: string,
): SpawnPoint {
    return (
        spawnPoints[name] ??
        spawnPoints.CENTER
    );
}