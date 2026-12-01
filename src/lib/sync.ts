import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
  ConnectionStatus,
  LaserStroke,
  PeerPresence,
  RaidProject,
  SyncMode,
} from '../types/raid';
import { createInitialProject, normalizeProject, uid } from './defaults';

export interface SupabaseCredentials {
  url: string;
  anonKey: string;
}

const SUPABASE_CRED_KEY = 'ff14_raid_supabase_creds';
const USER_PROFILE_KEY = 'ff14_raid_user_profile';
const LOCAL_ROOM_PREFIX = 'ff14_raid_room_';

const PEER_COLORS = [
  '#38bdf8',
  '#f472b6',
  '#a78bfa',
  '#34d399',
  '#fbbf24',
  '#fb7185',
  '#60a5fa',
  '#4ade80',
];

export interface UserProfile {
  clientId: string;
  name: string;
  color: string;
}

export function getOrCreateUserProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(USER_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserProfile;
      if (parsed.clientId && parsed.name && parsed.color) return parsed;
    }
  } catch {
    // ignore
  }
  const color = PEER_COLORS[Math.floor(Math.random() * PEER_COLORS.length)];
  const profile: UserProfile = {
    clientId: uid('user'),
    name: `光の戦士 #${Math.floor(100 + Math.random() * 900)}`,
    color,
  };
  try {
    localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
  return profile;
}

export function saveUserProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function getSupabaseCredentials(): SupabaseCredentials | null {
  const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (envUrl && envKey) {
    return { url: envUrl.trim(), anonKey: envKey.trim() };
  }
  try {
    const raw = localStorage.getItem(SUPABASE_CRED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SupabaseCredentials;
      if (parsed.url && parsed.anonKey) return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveSupabaseCredentials(creds: SupabaseCredentials | null): void {
  try {
    if (!creds || !creds.url.trim() || !creds.anonKey.trim()) {
      localStorage.removeItem(SUPABASE_CRED_KEY);
    } else {
      localStorage.setItem(
        SUPABASE_CRED_KEY,
        JSON.stringify({ url: creds.url.trim(), anonKey: creds.anonKey.trim() })
      );
    }
  } catch {
    // ignore
  }
}

export function getRoomIdFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  const existing = params.get('room');
  if (existing && /^[a-zA-Z0-9_-]{3,64}$/.test(existing)) {
    return existing;
  }
  const newRoom = `raid-${Math.random().toString(36).slice(2, 8)}`;
  params.set('room', newRoom);
  const newUrl = `${window.location.pathname}?${params.toString()}${window.location.hash}`;
  window.history.replaceState({}, '', newUrl);
  return newRoom;
}

export function isReadOnlyFromUrl(): boolean {
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view') ?? params.get('readonly');
  return view === '1' || view === 'true';
}

export function buildRoomShareUrl(roomId: string, readOnly: boolean): string {
  const url = new URL(window.location.href);
  url.searchParams.set('room', roomId);
  if (readOnly) {
    url.searchParams.set('view', '1');
  } else {
    url.searchParams.delete('view');
    url.searchParams.delete('readonly');
  }
  return url.toString();
}

export interface RoomSyncCallbacks {
  onProjectUpdate: (project: RaidProject) => void;
  onPeersUpdate: (peers: PeerPresence[]) => void;
  onLaserStroke?: (stroke: LaserStroke) => void;
  onStatusChange: (status: ConnectionStatus, mode: SyncMode, errorMessage?: string) => void;
}

export class RoomSyncClient {
  private roomId: string;
  private user: UserProfile;
  private callbacks: RoomSyncCallbacks;
  private mode: SyncMode = 'local';
  private supabase: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private broadcastChannel: BroadcastChannel | null = null;
  private peersMap = new Map<string, PeerPresence>();
  private persistTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private lastCursorSent = 0;
  private currentSlideId = '';
  private destroyed = false;

  constructor(roomId: string, user: UserProfile, callbacks: RoomSyncCallbacks) {
    this.roomId = roomId;
    this.user = user;
    this.callbacks = callbacks;
  }

  public async connect(): Promise<RaidProject> {
    const creds = getSupabaseCredentials();
    if (creds) {
      this.mode = 'supabase';
      this.callbacks.onStatusChange('connecting', 'supabase');
      try {
        return await this.connectSupabase(creds);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Supabase接続に失敗しました';
        this.callbacks.onStatusChange('error', 'supabase', message);
        // Fall back to local state so editor remains usable
        return this.loadLocalProject();
      }
    } else {
      this.mode = 'local';
      return this.connectLocal();
    }
  }

  private loadLocalProject(): RaidProject {
    try {
      const raw = localStorage.getItem(`${LOCAL_ROOM_PREFIX}${this.roomId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<RaidProject>;
        if (
          parsed &&
          ((Array.isArray(parsed.folders) && parsed.folders.length > 0) ||
            (Array.isArray(parsed.slides) && parsed.slides.length > 0))
        ) {
          return normalizeProject(parsed, this.roomId);
        }
      }
    } catch {
      // ignore
    }
    const initial = createInitialProject(this.roomId);
    this.saveLocalProject(initial);
    return initial;
  }

  private saveLocalProject(project: RaidProject): void {
    try {
      localStorage.setItem(`${LOCAL_ROOM_PREFIX}${this.roomId}`, JSON.stringify(project));
    } catch {
      // ignore quota errors
    }
  }

  private connectLocal(): RaidProject {
    const project = this.loadLocalProject();
    this.currentSlideId = project.folders[0]?.slides[0]?.id ?? '';

    if (typeof BroadcastChannel !== 'undefined') {
      this.broadcastChannel = new BroadcastChannel(`ff14_raid_sync_${this.roomId}`);
      this.broadcastChannel.onmessage = (event) => {
        if (this.destroyed) return;
        const msg = event.data;
        if (!msg || msg.senderId === this.user.clientId) return;

        if (msg.type === 'project_update' && msg.project) {
          const normalized = normalizeProject(msg.project, this.roomId);
          this.saveLocalProject(normalized);
          this.callbacks.onProjectUpdate(normalized);
        } else if (msg.type === 'presence' && msg.peer) {
          this.peersMap.set(msg.peer.clientId, { ...msg.peer, lastSeen: Date.now() });
          this.emitPeers();
        } else if (msg.type === 'leave' && msg.clientId) {
          this.peersMap.delete(msg.clientId);
          this.emitPeers();
        } else if (msg.type === 'laser_stroke' && msg.stroke) {
          this.callbacks.onLaserStroke?.(msg.stroke as LaserStroke);
        } else if (msg.type === 'ping') {
          this.broadcastLocalPresence();
        }
      };

      this.broadcastChannel.postMessage({ type: 'ping', senderId: this.user.clientId });
      this.broadcastLocalPresence();

      this.heartbeatTimer = window.setInterval(() => {
        this.broadcastLocalPresence();
        this.pruneStalePeers();
      }, 3000);
    }

    this.callbacks.onStatusChange('connected', 'local');
    return project;
  }

  private broadcastLocalPresence(cursor?: { x: number; y: number }): void {
    if (!this.broadcastChannel) return;
    const peer: PeerPresence = {
      clientId: this.user.clientId,
      name: this.user.name,
      color: this.user.color,
      slideId: this.currentSlideId,
      cursor,
      lastSeen: Date.now(),
    };
    this.broadcastChannel.postMessage({
      type: 'presence',
      senderId: this.user.clientId,
      peer,
    });
  }

  private pruneStalePeers(): void {
    const now = Date.now();
    let changed = false;
    for (const [id, peer] of this.peersMap.entries()) {
      if (now - peer.lastSeen > 10000) {
        this.peersMap.delete(id);
        changed = true;
      }
    }
    if (changed) this.emitPeers();
  }

  private async connectSupabase(creds: SupabaseCredentials): Promise<RaidProject> {
    this.supabase = createClient(creds.url, creds.anonKey, {
      realtime: {
        params: { eventsPerSecond: 20 },
      },
    });

    // 1. Load existing room from Postgres or initialize
    let project: RaidProject;
    const { data, error } = await this.supabase
      .from('raid_rooms')
      .select('data')
      .eq('id', this.roomId)
      .maybeSingle();

    if (error) {
      throw new Error(`DB読み込みエラー: ${error.message}`);
    }

    if (data && data.data) {
      project = normalizeProject(data.data as Partial<RaidProject>, this.roomId);
    } else {
      project = createInitialProject(this.roomId);
      const { error: upsertErr } = await this.supabase.from('raid_rooms').upsert({
        id: this.roomId,
        data: project,
        updated_at: new Date().toISOString(),
      });
      if (upsertErr) {
        throw new Error(`DB初期作成エラー: ${upsertErr.message}`);
      }
    }

    this.currentSlideId = project.folders[0]?.slides[0]?.id ?? '';

    // 2. Join Realtime channel for Broadcast + Presence
    this.channel = this.supabase.channel(`raid-room:${this.roomId}`, {
      config: {
        broadcast: { self: false },
        presence: { key: this.user.clientId },
      },
    });

    this.channel
      .on('broadcast', { event: 'project_update' }, ({ payload }) => {
        if (this.destroyed) return;
        if (payload && payload.senderId !== this.user.clientId && payload.project) {
          const normalized = normalizeProject(payload.project as Partial<RaidProject>, this.roomId);
          this.saveLocalProject(normalized);
          this.callbacks.onProjectUpdate(normalized);
        }
      })
      .on('broadcast', { event: 'cursor_move' }, ({ payload }) => {
        if (this.destroyed) return;
        if (payload && payload.clientId && payload.clientId !== this.user.clientId) {
          const existing = this.peersMap.get(payload.clientId);
          this.peersMap.set(payload.clientId, {
            clientId: payload.clientId,
            name: payload.name ?? existing?.name ?? 'User',
            color: payload.color ?? existing?.color ?? '#38bdf8',
            slideId: payload.slideId ?? existing?.slideId ?? '',
            cursor: payload.cursor,
            lastSeen: Date.now(),
          });
          this.emitPeers();
        }
      })
      .on('broadcast', { event: 'laser_stroke' }, ({ payload }) => {
        if (this.destroyed) return;
        if (payload && payload.senderId !== this.user.clientId && payload.stroke) {
          this.callbacks.onLaserStroke?.(payload.stroke as LaserStroke);
        }
      })
      .on('presence', { event: 'sync' }, () => {
        if (!this.channel || this.destroyed) return;
        const state = this.channel.presenceState<{
          clientId: string;
          name: string;
          color: string;
          slideId: string;
        }>();
        const activeIds = new Set<string>();
        Object.values(state).forEach((entries) => {
          entries.forEach((entry) => {
            if (entry.clientId === this.user.clientId) return;
            activeIds.add(entry.clientId);
            const prev = this.peersMap.get(entry.clientId);
            this.peersMap.set(entry.clientId, {
              clientId: entry.clientId,
              name: entry.name,
              color: entry.color,
              slideId: entry.slideId,
              cursor: prev?.cursor,
              lastSeen: Date.now(),
            });
          });
        });
        for (const id of Array.from(this.peersMap.keys())) {
          if (!activeIds.has(id)) {
            this.peersMap.delete(id);
          }
        }
        this.emitPeers();
      });

    this.channel.subscribe(async (status) => {
      if (this.destroyed) return;
      if (status === 'SUBSCRIBED') {
        this.callbacks.onStatusChange('connected', 'supabase');
        await this.channel?.track({
          clientId: this.user.clientId,
          name: this.user.name,
          color: this.user.color,
          slideId: this.currentSlideId,
        });
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        this.callbacks.onStatusChange('error', 'supabase', `Realtime接続状態: ${status}`);
      }
    });

    return project;
  }

  public updateUserProfile(user: UserProfile): void {
    this.user = user;
    if (this.mode === 'supabase' && this.channel) {
      this.channel.track({
        clientId: this.user.clientId,
        name: this.user.name,
        color: this.user.color,
        slideId: this.currentSlideId,
      });
    } else {
      this.broadcastLocalPresence();
    }
  }

  public setActiveSlide(slideId: string): void {
    this.currentSlideId = slideId;
    if (this.mode === 'supabase' && this.channel) {
      this.channel.track({
        clientId: this.user.clientId,
        name: this.user.name,
        color: this.user.color,
        slideId: this.currentSlideId,
      });
    } else {
      this.broadcastLocalPresence();
    }
  }

  public broadcastProject(project: RaidProject): void {
    this.saveLocalProject(project);

    if (this.mode === 'supabase') {
      this.channel?.send({
        type: 'broadcast',
        event: 'project_update',
        payload: {
          senderId: this.user.clientId,
          project,
        },
      });
      this.scheduleSupabasePersist(project);
    } else {
      this.broadcastChannel?.postMessage({
        type: 'project_update',
        senderId: this.user.clientId,
        project,
      });
    }
  }

  private scheduleSupabasePersist(project: RaidProject): void {
    if (!this.supabase) return;
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
    }
    this.persistTimer = window.setTimeout(async () => {
      if (!this.supabase || this.destroyed) return;
      await this.supabase.from('raid_rooms').upsert({
        id: this.roomId,
        data: project,
        updated_at: new Date().toISOString(),
      });
    }, 800);
  }

  public broadcastCursor(cursor?: { x: number; y: number }): void {
    const now = Date.now();
    if (cursor && now - this.lastCursorSent < 40) return; // throttle ~25fps
    this.lastCursorSent = now;

    if (this.mode === 'supabase') {
      this.channel?.send({
        type: 'broadcast',
        event: 'cursor_move',
        payload: {
          clientId: this.user.clientId,
          name: this.user.name,
          color: this.user.color,
          slideId: this.currentSlideId,
          cursor,
        },
      });
    } else {
      this.broadcastLocalPresence(cursor);
    }
  }

  public broadcastLaser(stroke: LaserStroke): void {
    if (this.mode === 'supabase') {
      this.channel?.send({
        type: 'broadcast',
        event: 'laser_stroke',
        payload: {
          senderId: this.user.clientId,
          stroke,
        },
      });
    } else {
      this.broadcastChannel?.postMessage({
        type: 'laser_stroke',
        senderId: this.user.clientId,
        stroke,
      });
    }
  }

  private emitPeers(): void {
    this.callbacks.onPeersUpdate(Array.from(this.peersMap.values()));
  }

  public disconnect(): void {
    this.destroyed = true;
    if (this.persistTimer !== null) window.clearTimeout(this.persistTimer);
    if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);

    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({
          type: 'leave',
          senderId: this.user.clientId,
          clientId: this.user.clientId,
        });
        this.broadcastChannel.close();
      } catch {
        // ignore
      }
      this.broadcastChannel = null;
    }

    if (this.channel && this.supabase) {
      this.supabase.removeChannel(this.channel);
      this.channel = null;
    }
  }
}
