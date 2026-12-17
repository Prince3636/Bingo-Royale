import assert from 'node:assert';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { io as ClientIO, Socket as ClientSocket } from 'socket.io-client';
import { RoomManager } from '../server/room-manager';
import { MemoryGameStateStore } from '../server/game-store';
import { LocalRoomManager } from '../src/utils/localRoomManager';
import { checkBingo, isBlackoutWin, hasPlayerWon, generateBingoBoard } from '../src/utils/bingo';
import { ClientToServerEvents, ServerToClientEvents, GameState } from '../src/types/game';

async function runModeTests() {
  console.log('==================================================');
  console.log('BINGO ROYALE EXTRA MODES (BLITZ & BLACKOUT) SUITE');
  console.log('==================================================\n');

  // [1/5] Unit test Blackout vs Classic win condition algorithm
  console.log('[1/5] Verifying Blackout 25-cell win validation vs Classic 5-line...');
  const fiveLinesNotBlackout: boolean[][] = Array(5).fill(null).map(() => Array(5).fill(false));
  // Mark Row 0, Row 1, Col 0, Col 1, and Main Diagonal -> 5+ lines, but fewer than 25 cells!
  for (let i = 0; i < 5; i++) {
    fiveLinesNotBlackout[0][i] = true;
    fiveLinesNotBlackout[1][i] = true;
    fiveLinesNotBlackout[i][0] = true;
    fiveLinesNotBlackout[i][1] = true;
    fiveLinesNotBlackout[i][i] = true;
  }
  const lineCount = checkBingo(fiveLinesNotBlackout);
  assert(lineCount >= 5, `Expected >=5 lines, got ${lineCount}`);
  assert.strictEqual(hasPlayerWon(fiveLinesNotBlackout, lineCount, 'classic'), true, 'Classic must win at >=5 lines');
  assert.strictEqual(isBlackoutWin(fiveLinesNotBlackout), false, 'Partial board must NOT be a Blackout win');
  assert.strictEqual(hasPlayerWon(fiveLinesNotBlackout, lineCount, 'blackout'), false, 'Blackout must NOT win with < 25 marked cells');

  const fullBoard: boolean[][] = Array(5).fill(null).map(() => Array(5).fill(true));
  assert.strictEqual(isBlackoutWin(fullBoard), true, 'All 25 cells marked must be Blackout win');
  assert.strictEqual(hasPlayerWon(fullBoard, 12, 'blackout'), true, 'Blackout must win when all 25 marked');
  console.log('✓ Classic vs Blackout win validation verified.');

  // [2/5] Setup Online Server for Speed Blitz + Blackout
  const httpServer = createServer();
  const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(httpServer);
  const store = new MemoryGameStateStore();
  const roomManager = new RoomManager(io, store);

  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const address = httpServer.address();
  const port = typeof address === 'object' && address ? address.port : 3002;
  const serverUrl = `http://localhost:${port}`;

  io.on('connection', (socket) => {
    socket.on('create-room', (name, pId, tok, av, variant) => {
      void roomManager.createRoom(socket, name, pId, tok, av, variant);
    });
    socket.on('join-room', (rId, name, pId, tok, av) => {
      void roomManager.joinRoom(socket, rId, name, pId, tok, av);
    });
    socket.on('set-board', (rId, b) => { void roomManager.setBoard(socket, rId, b); });
    socket.on('set-variant', (rId, v) => { void roomManager.setVariant(socket, rId, v); });
    socket.on('player:set-ready', (payload, cb) => {
      void roomManager.setPlayerReady(socket, payload.roomId, payload.ready, cb);
    });
    socket.on('game:start', (rId, cb) => { void roomManager.startGame(socket, rId, cb); });
    socket.on('mark-number', (rId, r, c) => { void roomManager.markNumber(socket, rId, r, c); });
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
    // [2/5] Test Speed Blitz (5s turn) Creation, Timer Reset on Move, and Auto-Skip
    console.log('[2/5] Testing Online Speed Blitz (5s) timer initialization & reset on move...');
    const host = await connectClient();
    const guest = await connectClient();

    const stateRef: { value: GameState | null } = { value: null };
    const timeoutRef: { value: { playerId: string; name: string } | null } = { value: null };
    let hostPlayerId = '';
    let guestPlayerId = '';

    host.on('session-init', (s) => { hostPlayerId = s.playerId; });
    guest.on('session-init', (s) => { guestPlayerId = s.playerId; });
    host.on('room-update', (s) => { stateRef.value = s; });
    host.on('game:turn-timeout', (d) => { timeoutRef.value = d; });

    host.emit('create-room', 'BlitzHost', undefined, undefined, '👑', 'blitz');
    await new Promise((r) => setTimeout(r, 150));

    assert(stateRef.value, 'Room created');
    const blitzRoomId = stateRef.value!.roomId;
    assert.strictEqual(stateRef.value!.gameVariant, 'blitz', 'Room variant must be blitz');
    assert.strictEqual(stateRef.value!.turnTimeLimitSeconds, 5, 'Speed Blitz turn time limit must be 5s');

    guest.emit('join-room', blitzRoomId, 'BlitzGuest', undefined, undefined, '⚡');
    await new Promise((r) => setTimeout(r, 150));

    host.emit('set-board', blitzRoomId, generateBingoBoard());
    guest.emit('set-board', blitzRoomId, generateBingoBoard());
    await new Promise((r) => setTimeout(r, 100));

    await new Promise<void>((resolve) => {
      guest.emit('player:set-ready', { roomId: blitzRoomId, ready: true }, () => resolve());
    });
    await new Promise<void>((resolve) => {
      host.emit('game:start', blitzRoomId, (res) => {
        assert.strictEqual(res.success, true);
        resolve();
      });
    });

    await new Promise((r) => setTimeout(r, 100));
    const startedState = stateRef.value!;
    const initialTurnId = startedState.turnId;
    const initialDeadline = startedState.turnDeadline!;
    assert(initialDeadline - Date.now() <= 5500, 'Blitz deadline must be <= ~5s');

    // Execute valid move by active turn player and verify 5s timer resets
    const activeSocket = startedState.currentTurn === hostPlayerId ? host : guest;
    activeSocket.emit('mark-number', blitzRoomId, 0, 0);
    await new Promise((r) => setTimeout(r, 150));

    const afterMoveState = stateRef.value!;
    assert.strictEqual(afterMoveState.turnId, (initialTurnId || 0) + 1, 'Move must increment turnId');
    assert(afterMoveState.turnDeadline! >= initialDeadline, 'Move must reset 5s turn deadline forward');
    console.log('✓ Speed Blitz 5s turn deadline & timer reset on move verified.');

    // [3/5] Wait 5.2s to verify Speed Blitz auto-skip fires at 5s
    console.log('[3/5] Testing Speed Blitz 5-second turn timeout auto-skip...');
    timeoutRef.value = null;
    const timedTurnPlayer = afterMoveState.currentTurn;
    await new Promise((r) => setTimeout(r, 5300));

    const timedOutData = timeoutRef.value as { playerId: string; name: string } | null;
    assert(timedOutData, 'Speed Blitz must emit game:turn-timeout after 5s');
    assert.strictEqual(timedOutData.playerId, timedTurnPlayer, 'Timeout must blame idle Blitz player');
    assert.notStrictEqual(stateRef.value!.currentTurn, timedTurnPlayer, 'Turn must advance after 5s timeout');
    console.log('✓ Speed Blitz 5s auto-skip verified.');

    await roomManager.destroyRoom(blitzRoomId);
    host.disconnect();
    guest.disconnect();

    // [4/5] Online Blackout server-authoritative win test
    console.log('[4/5] Testing Online Blackout mode win condition (requires all 25 marked)...');
    const bHost = await connectClient();
    const bGuest = await connectClient();
    const bStateRef: { value: GameState | null } = { value: null };
    let bHostId = '';
    let bGuestId = '';
    bHost.on('session-init', (s) => { bHostId = s.playerId; });
    bGuest.on('session-init', (s) => { bGuestId = s.playerId; });
    bHost.on('room-update', (s) => { bStateRef.value = s; });

    bHost.emit('create-room', 'BlackoutHost', undefined, undefined, '👑', 'classic');
    await new Promise((r) => setTimeout(r, 120));
    const bRoomId = bStateRef.value!.roomId;
    // Test switching variant in Lobby via set-variant
    bHost.emit('set-variant', bRoomId, 'blackout');
    await new Promise((r) => setTimeout(r, 100));
    assert.strictEqual(bStateRef.value!.gameVariant, 'blackout', 'Host set-variant must switch to blackout');

    bGuest.emit('join-room', bRoomId, 'BlackoutGuest', undefined, undefined, '💎');
    await new Promise((r) => setTimeout(r, 120));

    // Use deterministic ordered 1..25 board for both so every call marks same numbers cleanly
    const orderedBoard = Array.from({ length: 5 }, (_, r) =>
      Array.from({ length: 5 }, (__, c) => r * 5 + c + 1)
    );
    bHost.emit('set-board', bRoomId, orderedBoard);
    bGuest.emit('set-board', bRoomId, orderedBoard);
    await new Promise((r) => setTimeout(r, 100));
    await new Promise<void>((resolve) => {
      bGuest.emit('player:set-ready', { roomId: bRoomId, ready: true }, () => resolve());
    });
    await new Promise<void>((resolve) => {
      bHost.emit('game:start', bRoomId, () => resolve());
    });
    await new Promise((r) => setTimeout(r, 100));

    // Call 23 non-center cells (leaving [4][4] uncalled until last); center [2][2] starts marked
    // With 24 cells marked (including rows 0..3, cols 0..3), completedLines >= 8 (> 5!)
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if ((r === 2 && c === 2) || (r === 4 && c === 4)) continue;
        const curr = bStateRef.value!.currentTurn;
        const sock = curr === bHostId ? bHost : bGuest;
        sock.emit('mark-number', bRoomId, r, c);
        await new Promise((res) => setTimeout(res, 25));
      }
    }

    await new Promise((r) => setTimeout(r, 120));
    assert.strictEqual(bStateRef.value!.winner, null, 'Blackout must NOT finish when 24/25 cells marked even with >=8 lines');
    assert.strictEqual(bStateRef.value!.status, 'playing', 'Blackout game must still be playing at 24/25');

    // Call the final 25th cell [4][4]
    const lastTurnSock = bStateRef.value!.currentTurn === bHostId ? bHost : bGuest;
    lastTurnSock.emit('mark-number', bRoomId, 4, 4);
    await new Promise((r) => setTimeout(r, 150));

    assert(bStateRef.value!.winner !== null, 'Blackout must declare winner once all 25 cells are marked');
    assert.strictEqual(bStateRef.value!.status, 'finished', 'Blackout single-round match must finish at 25/25');
    console.log('✓ Online Blackout win condition verified.');

    await roomManager.destroyRoom(bRoomId);
    bHost.disconnect();
    bGuest.disconnect();

    // [5/5] LocalRoomManager Speed Blitz + Blackout verification
    console.log('[5/5] Testing LocalRoomManager Speed Blitz & Blackout modes...');
    const localMgr = new LocalRoomManager({
      broadcast: () => {},
      sendToClient: () => {},
    });
    const { room: localRoom, playerId: lHostId } = localMgr.createRoom('LocalHost', undefined, '👑', 'blitz');
    assert.strictEqual(localRoom.gameVariant, 'blitz');
    assert.strictEqual(localRoom.turnTimeLimitSeconds, 5);

    localMgr.setVariant(lHostId, 'blackout');
    assert.strictEqual(localMgr.getRoomState()!.gameVariant, 'blackout');
    assert.strictEqual(localMgr.getRoomState()!.turnTimeLimitSeconds, 15);

    const joinRes = localMgr.joinRoom('c1', 'LocalPeer', undefined, undefined, '⚡');
    assert.strictEqual(joinRes.success, true);
    const lGuestId = joinRes.playerId!;
    localMgr.setBoard(lHostId, orderedBoard);
    localMgr.setBoard(lGuestId, orderedBoard);
    localMgr.setPlayerReady(lGuestId, true);
    const startRes = localMgr.startGame(lHostId);
    assert.strictEqual(startRes.success, true);

    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if ((r === 2 && c === 2) || (r === 4 && c === 4)) continue;
        const curr = localMgr.getRoomState()!.currentTurn!;
        localMgr.markNumber(curr, r, c);
      }
    }
    assert.strictEqual(localMgr.getRoomState()!.winner, null, 'Local Blackout must NOT win before 25/25');
    localMgr.markNumber(localMgr.getRoomState()!.currentTurn!, 4, 4);
    assert(localMgr.getRoomState()!.winner !== null, 'Local Blackout must win at 25/25');
    localMgr.destroy();
    console.log('✓ LocalRoomManager Speed Blitz & Blackout verified.');

    roomManager.shutdown();
    httpServer.close();
    console.log('\n==================================================');
    console.log('ALL 5/5 EXTRA MODES TESTS PASSED!');
    console.log('==================================================\n');
  } catch (err) {
    roomManager.shutdown();
    httpServer.close();
    console.error('Modes Test Failed:', err);
    process.exit(1);
  }
}

runModeTests();
