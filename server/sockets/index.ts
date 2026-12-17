import { Server as SocketIOServer, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { ClientToServerEvents, ServerToClientEvents } from '../../src/types/game';
import { RoomManager } from '../room-manager';
import { MemoryGameStateStore, RedisGameStateStore, IGameStateStore } from '../game-store';
import { RateLimiter } from '../rate-limiter';
import { config } from '../config';
import { logger } from '../logger';

export let roomManagerInstance: RoomManager | null = null;
let redisPubClient: ReturnType<typeof createClient> | null = null;
let redisSubClient: ReturnType<typeof createClient> | null = null;
let gameStateStore: IGameStateStore | null = null;

export const setupSocketHandlers = async (
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents>
): Promise<RoomManager> => {
  // Initialize state store
  if (config.REDIS_URL) {
    try {
      logger.info('Initializing Redis for Socket.IO Adapter and GameStateStore...', {
        redisUrl: config.REDIS_URL.replace(/:\/\/[^@]+@/, '://***@')
      });

      redisPubClient = createClient({ url: config.REDIS_URL });
      redisSubClient = redisPubClient.duplicate();

      redisPubClient.on('error', (err) => logger.error('Redis Pub Client Error', { error: err.message }));
      redisSubClient.on('error', (err) => logger.error('Redis Sub Client Error', { error: err.message }));

      await Promise.all([redisPubClient.connect(), redisSubClient.connect()]);
      io.adapter(createAdapter(redisPubClient, redisSubClient));

      const redisStore = new RedisGameStateStore(config.REDIS_URL);
      await redisStore.init();
      gameStateStore = redisStore;
      logger.info('Socket.IO Redis Adapter and RedisGameStateStore connected successfully');
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      logger.error('Failed to initialize Redis adapter/store, falling back to in-memory store', { error: errorMsg });
      gameStateStore = new MemoryGameStateStore();
    }
  } else {
    logger.info('Running in single-instance mode (In-Memory room adapter and state store)');
    gameStateStore = new MemoryGameStateStore();
  }

  const roomManager = new RoomManager(io, gameStateStore);
  roomManagerInstance = roomManager;

  // Granular Rate Limiters
  const createRoomLimiter = new RateLimiter(config.RATE_LIMIT.CREATE_ROOM_PER_MIN, 60000);
  const joinRoomLimiter = new RateLimiter(config.RATE_LIMIT.JOIN_ROOM_PER_MIN, 60000);
  const reconnectLimiter = new RateLimiter(config.RATE_LIMIT.RECONNECT_PER_MIN, 60000);
  const quickMatchLimiter = new RateLimiter(config.RATE_LIMIT.CREATE_ROOM_PER_MIN, 60000);
  const chatRateLimiter = new RateLimiter(config.RATE_LIMIT.CHAT_PER_SEC, 1000);
  const actionRateLimiter = new RateLimiter(config.RATE_LIMIT.ACTIONS_PER_SEC, 1000);

  io.on('connection', (socket: Socket<ClientToServerEvents, ServerToClientEvents>) => {
    const clientIp = socket.handshake.address || socket.id;
    logger.info('Socket connected', { socketId: socket.id, address: clientIp });

    // Helper: Safely handle socket errors without crashing
    const safeHandle = async (actionName: string, fn: () => Promise<unknown> | unknown) => {
      try {
        await fn();
      } catch (err: unknown) {
        logger.error(`Error in ${actionName}`, { socketId: socket.id, error: String(err) });
        socket.emit('error', 'An internal server error occurred. Please try again.');
      }
    };

    // Create Room (Rate limited by client IP)
    socket.on('create-room', (name, explicitPlayerId, reconnectToken, avatar, variant) => {
      safeHandle('create-room', async () => {
        if (!createRoomLimiter.isAllowed(clientIp)) {
          return socket.emit('error', 'Room creation limit reached. Please wait a minute.');
        }
        await roomManager.createRoom(socket, name, explicitPlayerId, reconnectToken, avatar, variant);
      });
    });

    // Join Room (Rate limited by client IP)
    socket.on('join-room', (roomId, name, explicitPlayerId, reconnectToken, avatar) => {
      safeHandle('join-room', async () => {
        if (!joinRoomLimiter.isAllowed(clientIp)) {
          return socket.emit('error', 'Too many join attempts. Please slow down.');
        }
        await roomManager.joinRoom(socket, roomId, name, explicitPlayerId, reconnectToken, avatar);
      });
    });

    // Reconnect Room (Rate limited by client IP)
    socket.on('reconnect-room', (roomId, playerId, reconnectToken) => {
      safeHandle('reconnect-room', async () => {
        if (!reconnectLimiter.isAllowed(clientIp)) {
          return socket.emit('error', 'Too many reconnect attempts. Please wait.');
        }
        if (!reconnectToken) {
          return socket.emit('error', 'Missing reconnect authentication token');
        }
        await roomManager.reconnectPlayer(socket, roomId, playerId, reconnectToken);
      });
    });

    // Quick Match Queue (Online public auto-matchmaking, rate-limited)
    socket.on('quick-match:join', (payload, callback) => {
      safeHandle('quick-match:join', async () => {
        if (!quickMatchLimiter.isAllowed(clientIp)) {
          const err = 'Too many matchmaking requests. Please wait a minute.';
          socket.emit('error', err);
          callback?.({ success: false, error: err });
          return;
        }
        const name = payload && typeof payload.name === 'string' ? payload.name : '';
        const avatar = payload ? payload.avatar : undefined;
        await roomManager.joinQuickMatch(socket, name, avatar, callback);
      });
    });

    socket.on('quick-match:cancel', (callback) => {
      safeHandle('quick-match:cancel', () => {
        if (!actionRateLimiter.isAllowed(socket.id)) {
          callback?.({ success: false, error: 'Rate limit exceeded' });
          return;
        }
        roomManager.cancelQuickMatch(socket, callback);
      });
    });

    // Start Game
    socket.on('start-game', (roomId) => {
      safeHandle('start-game', async () => {
        if (!actionRateLimiter.isAllowed(socket.id)) return;
        await roomManager.startGame(socket, roomId);
      });
    });

    socket.on('game:start', (roomId, callback) => {
      safeHandle('game:start', async () => {
        if (!actionRateLimiter.isAllowed(socket.id)) {
          callback?.({ success: false, error: 'Rate limit exceeded' });
          return;
        }
        await roomManager.startGame(socket, roomId, callback);
      });
    });

    // Player Set Ready (Server Authoritative)
    socket.on('player:set-ready', (payload, callback) => {
      safeHandle('player:set-ready', async () => {
        if (!actionRateLimiter.isAllowed(socket.id)) {
          callback?.({ success: false, error: 'Rate limit exceeded' });
          return;
        }
        if (!payload || typeof payload.roomId !== 'string' || typeof payload.ready !== 'boolean') {
          callback?.({ success: false, error: 'Invalid payload' });
          return;
        }
        await roomManager.setPlayerReady(socket, payload.roomId, payload.ready, callback);
      });
    });

    // Set Rounds
    socket.on('set-rounds', (roomId, rounds) => {
      safeHandle('set-rounds', async () => {
        if (!actionRateLimiter.isAllowed(socket.id)) return;
        await roomManager.setRounds(socket, roomId, rounds);
      });
    });

    // Set Game Variant (Classic / Speed Blitz / Blackout)
    socket.on('set-variant', (roomId, variant) => {
      safeHandle('set-variant', async () => {
        if (!actionRateLimiter.isAllowed(socket.id)) return;
        await roomManager.setVariant(socket, roomId, variant);
      });
    });

    // Set Board
    socket.on('set-board', (roomId, board) => {
      safeHandle('set-board', async () => {
        if (!actionRateLimiter.isAllowed(socket.id)) return;
        await roomManager.setBoard(socket, roomId, board);
      });
    });

    // Mark / Call Number
    socket.on('mark-number', (roomId, r, c) => {
      safeHandle('mark-number', async () => {
        if (!actionRateLimiter.isAllowed(socket.id)) {
          return socket.emit('error', 'Action rate limit exceeded. Please wait a moment.');
        }
        await roomManager.markNumber(socket, roomId, r, c);
      });
    });

    // Add Bot
    socket.on('add-bot', (roomId) => {
      safeHandle('add-bot', async () => {
        if (!actionRateLimiter.isAllowed(socket.id)) return;
        await roomManager.addBot(socket, roomId);
      });
    });

    socket.on('room:add-bot', (roomId, callback) => {
      safeHandle('room:add-bot', async () => {
        if (!actionRateLimiter.isAllowed(socket.id)) {
          callback?.({ success: false, error: 'Rate limit exceeded' });
          return;
        }
        await roomManager.addBot(socket, roomId, callback);
      });
    });

    // Remove / Kick Player
    socket.on('remove-player', (roomId, playerId) => {
      safeHandle('remove-player', async () => {
        if (!actionRateLimiter.isAllowed(socket.id)) return;
        await roomManager.removePlayer(socket, roomId, playerId);
      });
    });

    socket.on('room:kick-player', (payload, callback) => {
      safeHandle('room:kick-player', async () => {
        if (!actionRateLimiter.isAllowed(socket.id)) {
          callback?.({ success: false, error: 'Rate limit exceeded' });
          return;
        }
        if (!payload || typeof payload.roomId !== 'string' || typeof payload.targetPlayerId !== 'string') {
          callback?.({ success: false, error: 'Invalid payload' });
          return;
        }
        await roomManager.kickPlayer(socket, payload.roomId, payload.targetPlayerId, callback);
      });
    });

    // Leave Room
    socket.on('leave-room', (roomId) => {
      safeHandle('leave-room', async () => {
        await roomManager.leaveRoom(socket, roomId);
      });
    });

    // Reset Room (New match / clear old game records)
    socket.on('reset-room', (roomId) => {
      safeHandle('reset-room', async () => {
        if (!actionRateLimiter.isAllowed(socket.id)) return;
        await roomManager.resetRoom(socket, roomId);
      });
    });

    // Send Chat Message
    socket.on('send-message', (roomId, text) => {
      safeHandle('send-message', async () => {
        if (!chatRateLimiter.isAllowed(socket.id)) {
          return socket.emit('error', 'Chat rate limit exceeded. Please slow down.');
        }
        await roomManager.sendMessage(socket, roomId, text);
      });
    });

    // Ping / Pong
    socket.on('ping', () => {
      socket.emit('pong', Date.now());
    });

    // Disconnect
    socket.on('disconnect', (reason) => {
      logger.info('Socket disconnected', { socketId: socket.id, reason });

      safeHandle('disconnect', async () => {
        await roomManager.handleSocketDisconnect(socket);
      });
    });
  });

  return roomManager;
};

export const closeRedisConnections = async (): Promise<void> => {
  if (redisPubClient && redisPubClient.isOpen) {
    await redisPubClient.quit();
  }
  if (redisSubClient && redisSubClient.isOpen) {
    await redisSubClient.quit();
  }
  if (gameStateStore) {
    await gameStateStore.close();
  }
};
