import monday from 'monday-sdk-js';

interface MondaySessionToken {
  userId: string;
  boardId: string;
  accountId: string;
}

interface MondayContextData {
  user?: {
    id: string | number;
  };
  account?: {
    id: string | number;
  };
  boardId?: string | number;
}

let mondayInstance: ReturnType<typeof monday> | null = null;

function getMondayInstance() {
  if (!mondayInstance) {
    mondayInstance = monday();
  }
  return mondayInstance;
}

export async function getMondayContext(): Promise<MondayContextData> {
  return new Promise((resolve, reject) => {
    try {
      const sdk = getMondayInstance();
      sdk.listen('context', (res: { data: MondayContextData }) => {
        resolve(res.data);
      });
    } catch (error) {
      reject(new Error('Failed to retrieve Monday.com context'));
    }
  });
}

export async function extractSessionToken(request: Request): Promise<MondaySessionToken | null> {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }

    const token = authHeader.substring(7);
    if (!token) {
      return null;
    }

    const decoded = decodeSessionToken(token);
    return decoded;
  } catch {
    return null;
  }
}

function decodeSessionToken(token: string): MondaySessionToken | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }

    const payload = parts[1];
    const paddedPayload = payload + '='.repeat((4 - (payload.length % 4)) % 4);
    const decoded = Buffer.from(paddedPayload, 'base64').toString('utf-8');
    const parsed = JSON.parse(decoded) as Record<string, unknown>;

    const userId = parsed['uid'] ?? parsed['userId'] ?? parsed['user_id'];
    const accountId = parsed['account_id'] ?? parsed['accountId'];
    const boardId = parsed['board_id'] ?? parsed['boardId'];

    if (!userId || !accountId) {
      return null;
    }

    return {
      userId: String(userId),
      boardId: boardId ? String(boardId) : '',
      accountId: String(accountId),
    };
  } catch {
    return null;
  }
}

export async function validateSessionToken(request: Request): Promise<{
  valid: boolean;
  userId: string | null;
  boardId: string | null;
  accountId: string | null;
  error?: string;
}> {
  const sessionData = await extractSessionToken(request);

  if (!sessionData) {
    return {
      valid: false,
      userId: null,
      boardId: null,
      accountId: null,
      error: 'Missing or invalid authorization token',
    };
  }

  if (!sessionData.userId) {
    return {
      valid: false,
      userId: null,
      boardId: null,
      accountId: null,
      error: 'Token does not contain a valid user ID',
    };
  }

  if (!sessionData.accountId) {
    return {
      valid: false,
      userId: null,
      boardId: null,
      accountId: null,
      error: 'Token does not contain a valid account ID',
    };
  }

  return {
    valid: true,
    userId: sessionData.userId,
    boardId: sessionData.boardId || null,
    accountId: sessionData.accountId,
  };
}

export async function requireValidSession(request: Request): Promise<{
  userId: string;
  boardId: string | null;
  accountId: string;
}> {
  const result = await validateSessionToken(request);

  if (!result.valid || !result.userId || !result.accountId) {
    throw new Error(result.error ?? 'Unauthorized');
  }

  return {
    userId: result.userId,
    boardId: result.boardId,
    accountId: result.accountId,
  };
}

export function buildAuthHeaders(token: string): HeadersInit {
  return {
    authorization: `Bearer ${token}`,
    'content-type': 'application/json',
  };
}

export function parseBoardIdFromRequest(request: Request): string | null {
  try {
    const url = new URL(request.url);
    const boardId = url.searchParams.get('board_id');
    return boardId && boardId.trim() !== '' ? boardId.trim() : null;
  } catch {
    return null;
  }
}