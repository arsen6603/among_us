export interface SpawnPoint {
    x: number;
    y: number;
}

export const spawnPoints: SpawnPoint[] = [
    {
        x: 300,
        y: 300,
    },
    {
        x: 400,
        y: 300,
    },
    {
        x: 500,
        y: 300,
    },
    {
        x: 600,
        y: 300,
    },
    {
        x: 700,
        y: 300,
    },
];

export function getSpawnPoint(
    playerIndex: number,
): SpawnPoint {
    const safeIndex =
        playerIndex % spawnPoints.length;

    return spawnPoints[safeIndex];
}