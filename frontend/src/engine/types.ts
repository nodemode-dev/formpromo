export type Aspect = '16:9' | '9:16' | '1:1' | '4:5' | '886:1920' | '3:4';
export const ASPECTS: Aspect[] = ['16:9', '9:16', '1:1', '4:5', '3:4', '886:1920'];

export type AssetKind = 'image' | 'video' | 'audio' | 'logo' | 'font' | 'take' | 'still-set' | 'session-log' | 'transcript';

export interface Asset {
  id: string;
  kind: AssetKind;
  path: string;
  role?: string;
  sha256?: string;
  bytes?: number;
  width?: number;
  height?: number;
  duration?: number;
  fps?: number;
  licence: string;
  credit?: string;
  source_url?: string;
  hints?: Record<string, unknown>;
  missing?: boolean;
}

export type ClaimStatus = 'verified' | 'check' | 'cut';
export type SourceKind = 'doc' | 'url' | 'code' | 'measurement' | 'recording' | 'owner';

export type Evidence = 'measured' | 'target' | 'sample';

export interface ChartPoint {
  label: string;
  value: number;
  shown?: string;
}

export interface ChartData {
  title?: string;
  unit?: string;
  points: ChartPoint[];
}

export interface Claim {
  id: string;
  text: string;
  source: { kind: SourceKind; ref: string; note?: string };
  status: ClaimStatus;
  drafted?: boolean;
  evidence?: Evidence;
  data?: ChartData;
}

export interface FeatureCut {
  bars?: number;
  order?: number;
  ideal?: number;
  min?: number;
}

export interface Feature {
  id: string;
  title: string;
  sub?: string;
  claim?: string;
  kind?: 'take' | 'wall';
  take: string;
  wide?: boolean;
  retitle?: { text: string; at_event: string };
  cuts: Record<string, FeatureCut>;
}

export interface Info {
  product: { name: string; by?: string; tagline?: string; url?: string; repository?: string; licence?: string; logo?: string };
  claims: Claim[];
  copy?: Record<string, string | string[]>;
  features?: Feature[];
  platforms?: string[];
  cta?: { text: string; url?: string };
}

export type MotionProfile = 'calm' | 'crisp' | 'lively';
export type SafePreset = 'feed' | 'stories' | 'youtube' | 'app-store';

export interface Style {
  palette: Record<string, string>;
  type: { display: string; body?: string; mono?: string };
  motion?: { character?: 'calm' | 'steady' | 'punchy'; profile?: MotionProfile; max_speed?: number; dissolve_frames?: number };
  safe_area?: { x?: number; y?: number; preset?: SafePreset };
}

export interface Bed {
  asset?: string;
  seconds: number;
  bar_seconds?: number;
  markers: Record<string, number>;
}

export interface Track {
  id: string;
  asset: string;
  title?: string;
  bpm: number;
  beds?: Record<string, Bed>;
}

export interface Target {
  id: string;
  cut: string;
  aspect: Aspect;
  track?: string;
  fps?: number;
  width?: number;
  height?: number;
}

export interface Kit {
  format?: string;
  format_version?: number | string;
  id: string;
  name: string;
  description?: string;
  created?: string;
  info: Info;
  style: Style;
  assets: Asset[];
  music: Track[];
  targets: Target[];
}

export interface KitRow {
  id: string;
  name: string;
  product: string;
  assets: number;
  claims: number;
  path: string;
  cover?: string | null;
  updated?: number;
}

export interface KitCheck {
  valid: boolean;
  errors: string[];
  notes: string[];
}

export type TemplateSection = 'info' | 'style' | 'music' | 'targets';

export interface TemplateRow {
  id: string;
  name: string;
  origin: 'builtin' | 'user';
  version: string;
  wave?: number | null;
  cuts: string[];
  aspects: Aspect[];
  hosts: string[];
  description?: string;
  tags?: string[];
  poster?: boolean;
  needs?: unknown;
  scene_types?: string[];
}

export interface Binding {
  [key: string]: unknown;
}

export interface Scene {
  type: string;
  act?: string;
  label?: string;
  in?: number;
  out?: number;
  params?: Record<string, unknown>;
  slots?: Record<string, Binding>;
  [key: string]: unknown;
}

export interface Step {
  scene: string;
  each?: string;
  scene_for?: Record<string, string>;
  timing: Record<string, unknown>;
  start_at?: { marker: string; offset_bars?: number };
  per_item?: Record<string, unknown>;
  limit?: number;
  skip?: number;
  optional?: boolean;
  requires?: unknown;
  [key: string]: unknown;
}

export interface Cut {
  id: string;
  label?: string;
  seconds?: number;
  sequence: Step[];
  [key: string]: unknown;
}

export interface Template {
  format?: string;
  format_version?: number | string;
  id: string;
  name: string;
  description?: string;
  origin: 'builtin' | 'user';
  version: string;
  wave?: number | null;
  based_on?: string;
  tags?: string[];
  hosts: string[];
  aspects: Aspect[];
  poster?: string;
  needs?: unknown;
  scenes: Record<string, Scene>;
  cuts: Cut[];
}

export interface Shot {
  id: string;
  scene: string;
  type: string;
  start: number;
  frames: number;
}

export interface PreviewResult {
  key: string;
  base: string;
  entry: string;
  frames: number;
  fps: number;
  width: number;
  height: number;
  markers: Record<string, number>;
  bed_url: string | null;
  shots: Shot[];
  claims_under_check: Array<string | { id: string; text: string; source?: unknown }>;
  notes: string[];
}

export type JobState = 'queued' | 'running' | 'done' | 'error' | 'cancelled';

export interface Job {
  id: string;
  kind: string;
  params: Record<string, unknown>;
  state: JobState;
  progress: number | null;
  message: string;
  started: number | null;
  ended: number | null;
  result: Record<string, unknown> | null;
  error: string | null;
}

export interface OutputStatus {
  name: string;
  label: string;
  makes: string;
  available: boolean;
  running: boolean;
  url?: string;
  version?: string;
  found?: string;
  canStart?: boolean;
  frames?: number;
  reason?: string;
  fix?: string;
  busy?: boolean;
  last: { job: string; state: JobState; file?: string; at: number } | null;
}

export interface EncoderPreset {
  id: string;
  name: string;
  category?: string;
  format?: string;
  frameSize?: string;
  frameRate?: string;
  system?: boolean;
}

export interface EncoderPresets {
  running: boolean;
  url: string | null;
  presets: EncoderPreset[];
  defaults: Record<string, string>;
  reason?: string;
}

export interface BuildDocument {
  key: string;
  cut: string;
  track?: string;
  aspect?: string;
  template: string;
  path: string;
  mtime: number;
}

export interface BuildsInfo {
  builds: unknown[];
  documents: BuildDocument[];
  projects: unknown[];
  sheets: unknown[];
  deliver: unknown[];
}

export interface BootInfo {
  app: string;
  version: string;
  window: boolean;
  roots: { workspace: string; kits: string; templates_user: string; film: string; data?: string; data_source?: string; agent?: string };
  tools: { ffmpeg: boolean; chromium: boolean; terminal: boolean };
  kits: KitRow[];
  templates: TemplateRow[];
  policy: AgentPolicy;
  windows: number;
  open?: string | null;
}

export type AgentPolicy = 'ask' | 'allowed' | 'blocked';

export interface ActivityEntry {
  at: number;
  client: string;
  tool: string;
  outcome: 'ok' | 'error' | 'refused' | string;
}

export interface ClientInstall {
  installed: boolean;
  mcp: boolean;
  skill: boolean;
}

export interface AgentsState {
  policy: AgentPolicy;
  forced: boolean;
  session: string[];
  remembered: string[];
  asking: number;
  windows: number;
  clients: Record<string, boolean>;
  activity: ActivityEntry[];
}

export interface Workspace {
  folder: string;
  mcp: { command: string; args: string[] };
  http: string;
  skills: string[];
  clients: Record<string, ClientInstall>;
  claude: { installed: boolean; version?: string; path?: string };
  terminal: boolean;
}

export interface ConsentAsk {
  id: number;
  client: string;
  tool: string;
  detail?: string;
  always_asks?: boolean;
  [key: string]: unknown;
}

export interface TermInfo {
  id: string;
  title?: string;
  kind?: string;
  alive?: boolean;
  cols?: number;
  rows?: number;
  owner?: string;
}

export interface TermStatus {
  agents?: Record<string, boolean>;
  [key: string]: unknown;
}

export interface SceneTypeInfo {
  slots: string[];
  params: string[];
  used_by: string[];
  sample?: Scene;
}

export interface SceneCatalogue {
  types: Record<string, SceneTypeInfo>;
  roles: string[];
  markers: string[];
  hosts: string[];
  aspects: Aspect[];
}

export interface Selection {
  cut: string | null;
  aspect: Aspect | null;
  track: string | null;
}

export type PreviewState = 'idle' | 'building' | 'ready' | 'error';

export interface PreviewSlice {
  state: PreviewState;
  key: string | null;
  result: PreviewResult | null;
  error: string | null;
}
