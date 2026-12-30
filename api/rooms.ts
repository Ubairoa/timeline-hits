import { getSql, isDatabaseConfigured, sanitizeRoomCode } from './_db.js';

interface ApiRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status(code: number): ApiResponse;
  json(body: unknown): void;
  setHeader(name: string, value: string): void;
  end(): void;
}

function getQueryParam(
  query: ApiRequest['query'],
  key: string
): string | undefined {
  const val = query?.[key];
  return Array.isArray(val) ? val[0] : val;
}

function parseBody(body: unknown): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') {
    return body as Record<string, unknown>;
  }
  return {};
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');

  const method = (req.method ?? 'GET').toUpperCase();

  // Health check so frontend knows if DATABASE_URL is configured
  if (method === 'GET' && getQueryParam(req.query, 'health') === '1') {
    res.status(200).json({ configured: isDatabaseConfigured() });
    return;
  }

  if (!isDatabaseConfigured()) {
    res.status(503).json({
      error: 'DATABASE_URL no está configurada en el servidor.',
    });
    return;
  }

  const sql = getSql();

  try {
    // GET /api/rooms?code=XXXX&sinceActionId=0
    if (method === 'GET') {
      const code = sanitizeRoomCode(getQueryParam(req.query, 'code'));
      if (!code || code.length !== 4) {
        res.status(400).json({ error: 'Código de sala inválido.' });
        return;
      }

      const sinceActionIdRaw = Number(
        getQueryParam(req.query, 'sinceActionId') ?? '-1'
      );
      const includeActions = Number.isFinite(sinceActionIdRaw) && sinceActionIdRaw >= 0;

      const rooms = await sql`
        SELECT code, room_state, lobby_players, version
        FROM rooms
        WHERE code = ${code}
        LIMIT 1
      `;

      if (rooms.length === 0) {
        res.status(404).json({ error: 'La sala no existe o ya se ha cerrado.' });
        return;
      }

      const room = rooms[0] as {
        code: string;
        room_state: unknown;
        lobby_players: unknown;
        version: number;
      };

      let actions: Array<{ id: number; action: unknown }> = [];
      if (includeActions) {
        const rows = await sql`
          SELECT id, action
          FROM room_actions
          WHERE room_code = ${code} AND id > ${sinceActionIdRaw}
          ORDER BY id ASC
          LIMIT 50
        `;
        actions = rows.map((row) => ({
          id: Number((row as { id: string | number }).id),
          action: (row as { action: unknown }).action,
        }));
      }

      res.status(200).json({
        code: room.code,
        roomState: room.room_state ?? null,
        lobbyPlayers: Array.isArray(room.lobby_players) ? room.lobby_players : [],
        version: Number(room.version ?? 1),
        actions,
      });
      return;
    }

    // POST /api/rooms -> create room OR send controller action
    if (method === 'POST') {
      const body = parseBody(req.body);
      const type = String(body.type ?? '');
      const code = sanitizeRoomCode(body.code);

      if (!code || code.length !== 4) {
        res.status(400).json({ error: 'Código de sala inválido.' });
        return;
      }

      if (type === 'create') {
        // Opportunistic cleanup of rooms inactive for more than 24 hours
        await sql`
          DELETE FROM rooms
          WHERE updated_at < NOW() - INTERVAL '24 hours'
        `;

        await sql`
          INSERT INTO rooms (code, room_state, lobby_players, version, updated_at)
          VALUES (${code}, NULL, '[]'::jsonb, 1, NOW())
          ON CONFLICT (code) DO UPDATE
          SET room_state = NULL,
              lobby_players = '[]'::jsonb,
              version = rooms.version + 1,
              updated_at = NOW()
        `;

        await sql`
          DELETE FROM room_actions WHERE room_code = ${code}
        `;

        res.status(201).json({ ok: true, code });
        return;
      }

      if (type === 'action') {
        const action = body.action;
        if (!action || typeof action !== 'object') {
          res.status(400).json({ error: 'Acción inválida.' });
          return;
        }

        const existing = await sql`
          SELECT 1 FROM rooms WHERE code = ${code} LIMIT 1
        `;
        if (existing.length === 0) {
          res.status(404).json({ error: 'La sala no existe o ya se ha cerrado.' });
          return;
        }

        const inserted = await sql`
          INSERT INTO room_actions (room_code, action)
          VALUES (${code}, ${JSON.stringify(action)}::jsonb)
          RETURNING id
        `;

        await sql`
          UPDATE rooms SET updated_at = NOW() WHERE code = ${code}
        `;

        res.status(201).json({
          ok: true,
          id: Number((inserted[0] as { id: string | number }).id),
        });
        return;
      }

      res.status(400).json({ error: 'Tipo de petición no soportado.' });
      return;
    }

    // PUT /api/rooms -> Host updates public room state & lobby players
    if (method === 'PUT') {
      const body = parseBody(req.body);
      const code = sanitizeRoomCode(body.code);

      if (!code || code.length !== 4) {
        res.status(400).json({ error: 'Código de sala inválido.' });
        return;
      }

      const roomStateJson =
        body.roomState !== undefined && body.roomState !== null
          ? JSON.stringify(body.roomState)
          : null;
      const lobbyPlayersJson = JSON.stringify(
        Array.isArray(body.lobbyPlayers) ? body.lobbyPlayers : []
      );

      const updated = await sql`
        UPDATE rooms
        SET room_state = ${roomStateJson}::jsonb,
            lobby_players = ${lobbyPlayersJson}::jsonb,
            version = version + 1,
            updated_at = NOW()
        WHERE code = ${code}
        RETURNING version
      `;

      if (updated.length === 0) {
        res.status(404).json({ error: 'La sala no existe.' });
        return;
      }

      res.status(200).json({
        ok: true,
        version: Number((updated[0] as { version: number }).version),
      });
      return;
    }

    // DELETE /api/rooms?code=XXXX -> Host closes room
    if (method === 'DELETE') {
      const code = sanitizeRoomCode(getQueryParam(req.query, 'code'));
      if (!code || code.length !== 4) {
        res.status(400).json({ error: 'Código de sala inválido.' });
        return;
      }

      await sql`DELETE FROM rooms WHERE code = ${code}`;
      res.status(200).json({ ok: true });
      return;
    }

    res.status(405).json({ error: 'Método no permitido.' });
  } catch (err) {
    console.error('[api/rooms] Error:', err);
    res.status(500).json({
      error: 'Error interno al comunicarse con Neon PostgreSQL.',
    });
  }
}
