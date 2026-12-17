import assert from 'node:assert';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { io as ClientIO, Socket as ClientSocket } from 'socket.io-client';
import { RoomManager } from '../server/room-manager';
import { MemoryGameStateStore } from '../server/game-store';
import { RateLimiter } from '../server/rate-limiter';
import { ClientToServerEvents, ServerToClientEvents, GameState } from '../src/types/game';

async function runQuickMatchTests() {
  console.log('==================================================');
  console.log('BINGO ROYALE QUICK MATCH & QUEUE AUDIT SUITE');
  console.log('==================================================\n');

  const httpServer = createServer();
  const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(httpServer);
  const store = new MemoryGameStateStore();
  // Use 350ms queue timeout in test so timeout bot-fill runs deterministically without 10s wait
  const roomManager = new RoomManager(io, store, 350);
  const rateLimiter = new RateLimiter(3, 60000);

  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const address = httpServer.address();
  const port = typeof address === 'object' && address ? address.port : 3001;
  const serverUrl = `http://localhost:${port}`;

  io.on('connection', (socket) => {
    socket.on('quick-match:join', (payload, cb) => {
      void roomManager.joinQuickMatch(socket, payload?.name, payload?.avatar, cb);
    });
    socket.on('quick-match:cancel', (cb) => {
      roomManager.cancelQuickMatch(socket, cb);
    });
    socket.on('disconnect', () => {
      void roomManager.handleSocketDisconnect(socket);
    });
  });

  const connectClient = async (): Promise<ClientSocket<ServerToClientEvents, ClientToServerEvents>> => {
    const client: ClientSocket<ServerToClientEvents, ClientToServerEvents> = ClientIO(serverUrl, {
      transports: ['websocket'],
      forceNew: true,
    });
    await new Promise<void>((resolve) => client.on('connect', () => resolve()));
    return client;
  };

  try {
    // [1/5] 2 players match immediately
    console.log('[1/5] Testing 2-player instant Quick Match pairing...');
    const p1 = await connectClient();
    const p2 = await connectClient();

    const p1MatchedRef: { value: { roomId: string; filledWithBots: boolean } | null } = { value: null };
    const p2MatchedRef: { value: { roomId: string; filledWithBots: boolean } | null } = { value: null };
    const p1RoomRef: { value: GameState | null } = { value: null };

    p1.on('quick-match:matched', (data) => { p1MatchedRef.value = data; });
    p2.on('quick-match:matched', (data) => { p2MatchedRef.value = data; });
    p1.on('room-update', (state) => { p1RoomRef.value = state; });

    await new Promise<void>((resolve) => {
      p1.emit('quick-match:join', { name: 'QuickAlice', avatar: '👑' }, (res) => {
        assert.strictEqual(res.success, true);
        resolve();
      });
    });

    assert.strictEqual(roomManager.getQuickMatchQueueSize(), 1, 'Queue size should be 1 while waiting');

    await new Promise<void>((resolve) => {
      p2.emit('quick-match:join', { name: 'QuickBob', avatar: '⚡' }, (res) => {
        assert.strictEqual(res.success, true);
        resolve();
      });
    });

    await new Promise((r) => setTimeout(r, 150));

    const p1Matched = p1MatchedRef.value;
    const p2Matched = p2MatchedRef.value;
    const p1Room = p1RoomRef.value;
    assert(p1Matched && p2Matched, 'Both players must receive quick-match:matched');
    assert.strictEqual(p1Matched.roomId, p2Matched.roomId, 'Matched players must share the same room');
    assert.strictEqual(p1Matched.filledWithBots, false, '2 human match must not report bot fill');
    assert(p1Room && p1Room.status === 'playing', 'Quick Match room must start immediately');
    assert.strictEqual(p1Room.players.length, 2, 'Matched room must have 2 players');
    assert.strictEqual(roomManager.getQuickMatchQueueSize(), 0, 'Queue must be empty after match');

    await roomManager.destroyRoom(p1Matched.roomId);
    p1.disconnect();
    p2.disconnect();
    console.log('✓ 2-player instant Quick Match verified.');

    // [2/5] Timeout fills with AI bots
    console.log('[2/5] Testing Quick Match timeout bot fill...');
    const p3 = await connectClient();
    const p3MatchedRef: { value: { roomId: string; filledWithBots: boolean } | null } = { value: null };
    const p3RoomRef: { value: GameState | null } = { value: null };
    p3.on('quick-match:matched', (data) => { p3MatchedRef.value = data; });
    p3.on('room-update', (state) => { p3RoomRef.value = state; });

    p3.emit('quick-match:join', { name: 'SoloPlayer', avatar: '🦊' });
    await new Promise((r) => setTimeout(r, 550));

    const p3Matched = p3MatchedRef.value;
    const p3Room = p3RoomRef.value;
    assert(p3Matched, 'Solo player should match after timeout');
    assert.strictEqual(p3Matched.filledWithBots, true, 'Timeout match must fill with bots');
    assert(p3Room && p3Room.status === 'playing', 'Bot-filled room must start in playing state');
    assert(p3Room.players.filter(p => p.isBot).length >= 1, 'Room must contain AI bots');
    assert.strictEqual(roomManager.getQuickMatchQueueSize(), 0, 'Queue must be empty after timeout match');

    await roomManager.destroyRoom(p3Matched.roomId);
    p3.disconnect();
    console.log('✓ Quick Match timeout bot-fill verified.');

    // [3/5] Cancel during search
    console.log('[3/5] Testing Quick Match cancel...');
    const p4 = await connectClient();
    let p4Matched = false;
    p4.on('quick-match:matched', () => { p4Matched = true; });

    await new Promise<void>((resolve) => {
      p4.emit('quick-match:join', { name: 'Canceller' }, () => resolve());
    });
    assert.strictEqual(roomManager.getQuickMatchQueueSize(), 1, 'Queue should have 1 player');

    await new Promise<void>((resolve) => {
      p4.emit('quick-match:cancel', (res) => {
        assert.strictEqual(res.success, true);
        resolve();
      });
    });
    assert.strictEqual(roomManager.getQuickMatchQueueSize(), 0, 'Cancel must immediately remove player from queue');

    // Wait past timeout to prove timer was cancelled and no bot room spawns
    await new Promise((r) => setTimeout(r, 500));
    assert.strictEqual(p4Matched, false, 'Cancelled player must not receive a match after timeout');
    p4.disconnect();
    console.log('✓ Quick Match cancel and timer cleanup verified.');

    // [4/5] Disconnect during search
    console.log('[4/5] Testing Quick Match disconnect cleanup...');
    const p5 = await connectClient();
    await new Promise<void>((resolve) => {
      p5.emit('quick-match:join', { name: 'Dropper' }, () => resolve());
    });
    assert.strictEqual(roomManager.getQuickMatchQueueSize(), 1, 'Queue should have 1 player before disconnect');
    p5.disconnect();
    await new Promise((r) => setTimeout(r, 150));
    assert.strictEqual(roomManager.getQuickMatchQueueSize(), 0, 'Disconnect must purge player from queue');
    console.log('✓ Quick Match disconnect cleanup verified.');

    // [5/5] 500 queue entries add + cancel cleanup + rate limiter verification
    console.log('[5/5] Testing 500 Quick Match queue entries cleanup & rate limiter...');
    assert.strictEqual(rateLimiter.isAllowed('spam_ip'), true);
    assert.strictEqual(rateLimiter.isAllowed('spam_ip'), true);
    assert.strictEqual(rateLimiter.isAllowed('spam_ip'), true);
    assert.strictEqual(rateLimiter.isAllowed('spam_ip'), false, 'Rate limiter must block spam beyond threshold');
    rateLimiter.destroy();

    const startMem = process.memoryUsage().heapUsed;
    for (let i = 0; i < 500; i++) {
      const mockSocket = {
        id: `mock_qm_${i}`,
        connected: true,
        emit: () => true,
        join: () => undefined,
      } as any;
      await roomManager.joinQuickMatch(mockSocket, `BotTester_${i}`, '🎮');
      roomManager.cancelQuickMatch(mockSocket);
    }
    assert.strictEqual(roomManager.getQuickMatchQueueSize(), 0, 'All 500 queue entries must be cleaned up');
    const endMem = process.memoryUsage().heapUsed;
    const deltaMb = Math.round((endMem - startMem) / 1024 / 1024);
    console.log(`✓ 500 queue entries processed & cleaned cleanly. Memory delta: ${deltaMb} MB.`);

    roomManager.shutdown();
    httpServer.close();

    console.log('\n==================================================');
    console.log('ALL 5/5 QUICK MATCH TESTS PASSED!');
    console.log('==================================================\n');
  } catch (err) {
    roomManager.shutdown();
    httpServer.close();
    console.error('Quick Match Test Failed:', err);
    process.exit(1);
  }
}

runQuickMatchTests();
