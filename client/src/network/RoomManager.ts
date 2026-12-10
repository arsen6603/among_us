export interface RoomInfo {
    roomId: string;
    roomCode: string;
    maxPlayers: number;
    currentPlayers: number;
}

export class RoomManager {
    private currentRoom: RoomInfo | null = null;

    public setRoom(
        room: RoomInfo,
    ): void {
        this.currentRoom = room;
    }

    public getRoom(): RoomInfo | null {
        return this.currentRoom;
    }

    public leaveRoom(): void {
        this.currentRoom = null;
    }

    public hasRoom(): boolean {
        return this.currentRoom !== null;
    }
}