import { RoomServiceClient } from 'livekit-server-sdk';
const httpUrl = (process.env.LIVEKIT_URL || '').replace(/^wss?/, 'https');
export function roomService() {
  return new RoomServiceClient(httpUrl,
    process.env.LIVEKIT_API_KEY!, process.env.LIVEKIT_API_SECRET!);
}
export function roomNameFor(chamberId: string) { return `chamber-${chamberId}`; }
