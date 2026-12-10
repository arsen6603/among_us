export interface NetworkPlayerState {
    id: string;
    username: string;

    x: number;
    y: number;

    direction:
        | 'up'
        | 'down'
        | 'left'
        | 'right';
}

export class NetworkManager {
    private connected = false;

    public async connect(
        roomId: string,
    ): Promise<void> {
        /*
         * Здесь позже будет:
         *
         * const client = new Client(
         *     'ws://localhost:2567',
         * );
         *
         * const room =
         *     await client.joinById(roomId);
         *
         * ...
         */

        console.log(
            `Connecting to room: ${roomId}`,
        );

        this.connected = true;
    }

    public isConnected(): boolean {
        return this.connected;
    }

    public sendPlayerPosition(
        state: NetworkPlayerState,
    ): void {
        if (!this.connected) {
            return;
        }

        /*
         * Позже здесь будет отправка
         * координат через Colyseus.
         */

        console.log(
            'Player position:',
            state,
        );
    }

    public disconnect(): void {
        this.connected = false;
    }
}