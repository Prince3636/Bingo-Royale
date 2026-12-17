import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { LocalRoomManager } from '../src/utils/localRoomManager';
import { LocalServer } from '../src/utils/localServer';
import { GameState } from '../src/types/game';

async function runLocalMultiplayerTests() {
  console.log('==================================================');
  console.log('BINGO ROYALE LOCAL / LAN MULTIPLAYER TEST SUITE');
  console.log('==================================================\n');

  let broadcastEvents: Array<{ event: string; data: any }> = [];
  let clientEvents: Array<{ clientId: string; event: string; data: any }> = [];
  let lastState: GameState | null = null;

  const manager = new LocalRoomManager({
    broadcast: (event, data) => {
      broadcastEvents.push({ event, data });
      if (event === 'room-update') {
        lastState = data;
      }
    },
    sendToClient: (clientId, event, data) => {
      clientEvents.push({ clientId, event, data });
    },
    onRoomStateChange: (state) => {
      lastState = state;
    }
  });

  // 1. Host creates local room
  console.log('[1/7] Testing Host creation of local room...');
  const { room, playerId: hostId, token: hostToken } = manager.createRoom('PrinceHost');
  assert(room.roomId.startsWith('LOCAL_'), 'Room ID should start with LOCAL_');
  assert.strictEqual(room.players.length, 1, 'Should have 1 player (Host)');
  assert.strictEqual(room.players[0].name, 'PrinceHost');
  assert.strictEqual(room.players[0].isHost, true);
  console.log('✓ Host created room:', room.roomId);

  // 2. Client joins local room
  console.log('[2/7] Testing Client joining local room over LAN...');
  const joinResult = manager.joinRoom('client_phone_b', 'RajPlayer');
  assert(joinResult.success, 'Join room should succeed');
  assert(joinResult.playerId, 'Player ID must be generated');
  let currentState = manager.getRoomState()!;
  assert.strictEqual(currentState.players.length, 2, 'Room should now have 2 players');
  assert.strictEqual(currentState.players[1].name, 'RajPlayer');
  assert.strictEqual(currentState.players[1].ready, false, 'Non-host starts unready');
  console.log('✓ Client joined successfully as player 2');

  // 3. Client sets ready
  console.log('[3/7] Testing Player ready check...');
  const clientPlayerId = joinResult.playerId!;
  const readyResult = manager.setPlayerReady(clientPlayerId, true);
  assert(readyResult.success, 'setPlayerReady should succeed');
  currentState = manager.getRoomState()!;
  assert.strictEqual(currentState.players[1].ready, true, 'Player 2 must be ready');
  console.log('✓ Player 2 ready state synchronized');

  // 4. Host starts game
  console.log('[4/7] Testing Host starts game...');
  const startResult = manager.startGame(hostId);
  assert(startResult.success, 'Host should be able to start game');
  currentState = manager.getRoomState()!;
  assert.strictEqual(currentState.status, 'playing', 'Game status must be playing');
  assert(currentState.currentTurn, 'currentTurn must be assigned');
  console.log('✓ Game started with active turn:', currentState.currentTurn);

  // 5. Number calling & Bingo checks
  console.log('[5/7] Testing number marking and turn progression...');
  currentState = manager.getRoomState()!;
  const activePlayer = currentState.players.find((p: { id: string }) => p.id === currentState.currentTurn)!;
  const numToCall = activePlayer.board[0][0];

  const markResult = manager.markNumber(activePlayer.id, 0, 0);
  assert(markResult.success, 'Valid move on turn must succeed');
  currentState = manager.getRoomState()!;
  assert(currentState.drawnNumbers.includes(numToCall), 'Drawn numbers must include called number');
  console.log('✓ Number', numToCall, 'called and marked across players');

  // 6. Chat messaging
  console.log('[6/7] Testing Local chat messaging...');
  manager.sendMessage('PrinceHost', 'GG and good luck!');
  const lastChat = broadcastEvents.find(e => e.event === 'chat-message');
  assert(lastChat, 'Chat message should have been broadcast');
  assert.strictEqual(lastChat.data.text, 'GG and good luck!');
  console.log('✓ Local chat broadcast verified');

  // 7. Client disconnect and leave
  console.log('[7/7] Testing Client disconnect & Host cleanup...');
  manager.handleClientDisconnect('client_phone_b');
  currentState = manager.getRoomState()!;
  assert.strictEqual(currentState.players[1].connected, false, 'Client should be marked disconnected');

  manager.leaveRoom(hostId);
  assert.strictEqual(manager.getRoomState(), null, 'Room should be destroyed when Host leaves');
  console.log('✓ Disconnect and cleanup verified');

  // 8. Offline font bundling & zero external font URLs
  console.log('[8/9] Testing Offline Font Bundling & CSS isolation...');
  const cssPath = path.resolve('src/index.css');
  const cssContent = fs.readFileSync(cssPath, 'utf8');
  assert(!cssContent.includes('fonts.googleapis.com'), 'src/index.css must not import from fonts.googleapis.com');
  assert(!cssContent.includes('fonts.gstatic.com'), 'src/index.css must not import from fonts.gstatic.com');
  assert(cssContent.includes('@fontsource/outfit'), 'src/index.css must bundle Outfit locally');
  assert(cssContent.includes('@fontsource/jetbrains-mono'), 'src/index.css must bundle JetBrains Mono locally');
  console.log('✓ Offline font bundling verified (zero external Google Fonts references)');

  // 9. LocalServer Notification & Battery Settings API
  console.log('[9/9] Testing LocalServer Notification & Service Interface...');
  assert(typeof LocalServer.requestNotificationPermission === 'function', 'LocalServer must have requestNotificationPermission');
  const permResult = await LocalServer.requestNotificationPermission();
  assert(typeof permResult.granted === 'boolean', 'Notification permission result must have boolean granted');
  assert(typeof LocalServer.openBatterySettings === 'function', 'LocalServer must have openBatterySettings');
  console.log('✓ LocalServer Notification & Background Service interface verified');

  // 10. Multi-round progression (Best of 3 auto-advances to Round 2)
  console.log('[10/10] Testing Local multi-round progression (Round 1 -> Round 2)...');
  const multiManager = new LocalRoomManager({
    broadcast: () => {},
    sendToClient: () => {},
  });
  const { room: multiRoom, playerId: mHostId } = multiManager.createRoom('MultiHost');
  multiManager.joinRoom('m_guest', 'MultiGuest');
  const mGuestId = multiManager.getRoomState()!.players[1].id;
  multiManager.setRounds(mHostId, 3);
  multiManager.setPlayerReady(mGuestId, true);
  assert.strictEqual(multiManager.startGame(mHostId).success, true);

  let mState = multiManager.getRoomState()!;
  let safetyCalls = 0;
  while (mState.status === 'playing' && !mState.winner && safetyCalls < 25) {
    const active = mState.players.find(p => p.id === mState.currentTurn)!;
    const flatBoard = active.board.flat();
    const uncalled = flatBoard.find(n => !mState.drawnNumbers.includes(n));
    if (!uncalled) break;
    const idx = flatBoard.indexOf(uncalled);
    multiManager.markNumber(active.id, Math.floor(idx / 5), idx % 5);
    mState = multiManager.getRoomState()!;
    safetyCalls++;
  }
  assert(mState.winner, 'Round 1 should finish with a round winner');
  assert.strictEqual(mState.currentRound, 1);
  assert.strictEqual(mState.status, 'playing', 'Multi-round match should stay playing until targetRounds');

  // Wait for 5s auto-advance timer to trigger Round 2
  await new Promise(resolve => setTimeout(resolve, 5200));
  mState = multiManager.getRoomState()!;
  assert.strictEqual(mState.currentRound, 2, 'LocalRoomManager must automatically advance to Round 2');
  assert.strictEqual(mState.winner, null, 'Winner must reset for Round 2');
  assert.strictEqual(mState.drawnNumbers.length, 0, 'Drawn numbers must reset for Round 2');
  multiManager.destroy();
  console.log('✓ Local multi-round progression verified (Round 1 -> Round 2)');

  console.log('\n==================================================');
  console.log('ALL 10/10 LOCAL MULTIPLAYER TESTS PASSED!');
  console.log('==================================================');
}

runLocalMultiplayerTests().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
