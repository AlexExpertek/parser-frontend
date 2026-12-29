export const RUN_STATUSES = ['queued', 'running', 'completed', 'failed', 'cancelled'] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

export const LOG_LEVELS = ['info', 'warning', 'error'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export type ExportFormat = 'csv' | 'xlsx';

export type RunKind = 'crawl' | 'company_search' | 'full';

export type CompanySearchProvider = 'checko' | 'productcenter' | 'proizvoditel_rf' | 'google';

export interface CompanySearchRequest {
  providers: CompanySearchProvider[];
  okved_codes: string[];
  keywords?: string[];
  regions?: string[];
  active_only?: boolean;
}

export type UserRole = 'admin' | 'superadmin';

export interface User {
  id: number;
  username: string;
  role: UserRole;
}

export interface LoginRequest {
  username: string;
  password: string;
  remember?: boolean;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface RunResponse {
  id: number;
  kind: RunKind;
  status: RunStatus;
  trigger: string;
  cancel_requested: boolean;
  pages_processed: number;
  items_found: number;
  errors_count: number;
  error_message: string | null;
  params: Record<string, unknown>;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export interface RunCreateRequest {
  source_keys?: string[];
  search_config?: SearchConfig;
  kind?: RunKind;
  company_search?: CompanySearchRequest;
}

export interface RunLogResponse {
  id: number;
  run_id: number;
  level: LogLevel;
  message: string;
  created_at: string;
}

export interface IndustryBrief {
  id: number;
  name: string;
}

export interface IndustryResponse {
  id: number;
  parent_id: number | null;
  name: string;
  description: string | null;
  keywords: string[];
  items_count: number;
  children: IndustryResponse[];
  created_at: string;
  updated_at: string;
}

export interface IndustryPayload {
  name: string;
  parent_id: number | null;
  description: string | null;
  keywords: string[];
}

export type IndustryCreateRequest = IndustryPayload;
export type IndustryUpdateRequest = IndustryPayload;

export interface ItemResponse {
  id: number;
  run_id: number;
  source_id: number;
  page_id: number | null;
  url: string;
  name: string | null;
  article: string | null;
  email: string | null;
  phone: string | null;
  emails: string[];
  phones: string[];
  description: string | null;
  characteristics: Record<string, unknown>;
  keywords: string[];
  score: number;
  industries: IndustryBrief[];
  created_at: string;
}

export type SourceMode = 'auto' | 'http' | 'browser';

export interface SourcePayload {
  key?: string;
  name: string;
  base_url: string;
  start_urls: string[];
  mode: SourceMode;
  max_pages: number | null;
  max_depth: number | null;
  delay_seconds: number | null;
  obey_robots: boolean;
  include_patterns: string[];
  exclude_patterns: string[];
  product_link_patterns: string[];
  selectors: Record<string, unknown>;
  auth: Record<string, unknown>;
  enabled: boolean;
}

export type SourceCreateRequest = SourcePayload;
export type SourceUpdateRequest = SourcePayload;

export interface SourceResponse {
  id: number;
  key: string;
  name: string;
  base_url: string;
  start_urls: string[];
  mode: string;
  max_pages: number | null;
  max_depth: number | null;
  delay_seconds: number | null;
  obey_robots: boolean;
  include_patterns: string[];
  exclude_patterns: string[];
  product_link_patterns: string[];
  selectors: Record<string, unknown>;
  auth: Record<string, unknown>;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompanyOrigin {
  provider: string;
  external_id?: string | null;
  url?: string | null;
}

export interface CompanyResponse {
  id: number;
  inn: string | null;
  ogrn: string | null;
  name: string;
  full_name: string | null;
  status: string | null;
  okved_main: string | null;
  okved_codes: string[];
  region: string | null;
  region_code: string | null;
  city: string | null;
  address: string | null;
  website: string | null;
  website_domain: string | null;
  emails: string[];
  phones: string[];
  origins: CompanyOrigin[];
  source_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface CompanyListResponse {
  items: CompanyResponse[];
  total: number;
  limit: number;
  offset: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export type RunListResponse = PaginatedResponse<RunResponse>;
export type RunLogListResponse = { items: RunLogResponse[]; total: number };
export type ItemListResponse = PaginatedResponse<ItemResponse>;

export interface ItemsQuery {
  run_id?: number;
  source_id?: number;
  q?: string;
  industry_id?: number;
  sort_by?:
    | 'name'
    | 'article'
    | 'contacts'
    | 'source'
    | 'keywords'
    | 'industries'
    | 'created_at'
    | 'id';
  sort_order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface ContactResponse {
  id: number;
  run_id: number | null;
  company_id: number | null;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  source_type: string;
  source_url: string | null;
  context_name: string | null;
  industries: IndustryBrief[];
  created_at: string;
}

export type ContactListResponse = PaginatedResponse<ContactResponse>;

export interface ContactsQuery {
  run_id?: number;
  company_id?: number;
  q?: string;
  source_type?: string;
  email_only?: boolean;
  industry_id?: number;
  limit?: number;
  offset?: number;
}

export interface WeightedPhrase {
  term: string;
  weight: number;
}

export interface SearchConfig {
  terms?: string[];
  stop_words?: string[];
  priority_phrases: WeightedPhrase[];
  material_terms: string[];
  product_terms: string[];
  material_product_weight: number;
  boost_terms: string[];
  boost_weight: number;
}

export interface SearchSettingsResponse {
  id: number;
  version: number;
  config: SearchConfig;
  comment: string | null;
  created_by: string | null;
  created_at: string;
  is_active: boolean;
}

export interface SearchSettingsHistoryResponse {
  items: SearchSettingsResponse[];
  total: number;
}

export interface SearchSettingsSaveRequest {
  config: SearchConfig;
  comment?: string | null;
}

export interface SearchSettingsPreviewRequest {
  name: string;
  description: string;
  characteristics: Record<string, unknown>;
  config?: SearchConfig;
}

export interface SearchSettingsPreviewResponse {
  keywords: string[];
  score: number;
  matched: boolean;
}

export type MailingStatus =
  | 'draft'
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type MailingAction = 'send' | 'draft';

export type MailingContentFilter = 'products' | 'companies' | 'both';

export interface BitrixRecipient {
  id: number;
  bitrix_id: string;
  name: string;
  email: string;
  department: string | null;
}

export interface MailingCreateRequest {
  title: string;
  subject: string;
  body?: string | null;
  contact_ids: number[];
  emails: string[];
  attachment_ids: number[];
  item_ids: number[];
  company_ids: number[];
  action: MailingAction;
}

export interface MailingAttachmentInfo {
  id: number;
  filename: string;
  content_type: string | null;
  size: number;
  created_at: string;
}

export interface MailingAttachmentUploadRequest {
  filename: string;
  content_type?: string | null;
  data_base64: string;
}

export interface MailingImageUploadRequest {
  filename: string;
  content_type?: string | null;
  data_base64: string;
}

export interface MailingImageInfo {
  id: number;
  url: string;
}

export interface MailingPreviewResponse {
  html: string;
}

export interface MailingRecipient {
  id: number;
  bitrix_id: string;
  name: string;
  email: string;
  department: string | null;
  status: string;
  error: string | null;
  sent_at: string | null;
}

export interface MailingProductItem {
  id: number;
  item_id: number | null;
  position: number;
  name: string | null;
  article: string | null;
  url: string | null;
  characteristics: Record<string, unknown>;
}

export interface MailingCompanySnapshot {
  id: number;
  company_id: number | null;
  position: number;
  name: string;
  inn: string | null;
  website: string | null;
  region: string | null;
  emails: string[];
  phones: string[];
}

export interface MailingLog {
  id: number;
  level: string;
  message: string;
  created_at: string;
}

export interface MailingResponse {
  id: number;
  title: string;
  subject: string;
  body: string | null;
  status: MailingStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  finished_at: string | null;
  recipients_count: number;
  sent_count: number;
  error_count: number;
  error_message: string | null;
  items_count: number;
  companies_count: number;
  attachments_count: number;
}

export interface MailingDetailResponse extends MailingResponse {
  recipients: MailingRecipient[];
  items: MailingProductItem[];
  companies: MailingCompanySnapshot[];
  attachments: MailingAttachmentInfo[];
  logs: MailingLog[];
}

export interface MailingListResponse {
  items: MailingResponse[];
  total: number;
  limit: number;
  offset: number;
}

export interface MonitoringCheck {
  key: string;
  name: string;
  status: 'ok' | 'error';
  detail: string | null;
}

export interface MonitoringSystem {
  status: 'ok' | 'degraded';
  checks: MonitoringCheck[];
  queue_size: number;
}

export interface MonitoringPeriodStats {
  runs_total: number;
  runs_completed: number;
  runs_failed: number;
  runs_cancelled: number;
  runs_active: number;
  pages_processed: number;
  items_found: number;
  errors_count: number;
  avg_duration_seconds: number | null;
}

export interface MonitoringActiveTask {
  id: number;
  kind: RunKind;
  status: RunStatus;
  trigger: string;
  pages_processed: number;
  items_found: number;
  errors_count: number;
  created_at: string;
  started_at: string | null;
  last_log_at: string | null;
  stale: boolean;
}

export interface MonitoringLogEntry {
  id: number;
  run_id: number;
  level: LogLevel;
  message: string;
  created_at: string;
}

export interface MonitoringVolumes {
  items_total: number;
  items_24h: number;
  items_7d: number;
  companies_total: number;
  companies_24h: number;
  companies_7d: number;
  mailings_total: number;
  mailings_draft: number;
  mailings_sent: number;
  mailings_errors: number;
}

export interface MonitoringSourceProblem {
  id: number;
  key: string;
  name: string;
  items_total: number;
  last_item_at: string | null;
}

export interface MonitoringSources {
  total: number;
  enabled: number;
  without_items_7d: MonitoringSourceProblem[];
}

export interface MonitoringOverviewResponse {
  generated_at: string;
  system: MonitoringSystem;
  active_tasks: MonitoringActiveTask[];
  stats_24h: MonitoringPeriodStats;
  stats_7d: MonitoringPeriodStats;
  recent_errors: MonitoringLogEntry[];
  volumes: MonitoringVolumes;
  sources: MonitoringSources;
}
