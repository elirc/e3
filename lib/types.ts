export type Role = "Admin" | "Analyst" | "Engineer" | "Viewer";
export type TokenScope = "ingest-only" | "read-only analytics" | "admin";
export type NotificationProvider = "email" | "webhook";

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  createdAt: string;
}

export interface Organization {
  id: string;
  name: string;
  ownerUserId: string;
  createdAt: string;
  retentionDays: number;
}

export interface OrganizationMember {
  id: string;
  organizationId: string;
  userId: string;
  role: Role;
  invitedByUserId?: string;
  invitedAt?: string;
  acceptedAt?: string;
}

export interface Project {
  id: string;
  organizationId: string;
  name: string;
  token: string;
  timezone: string;
  retentionDays: number;
  createdAt: string;
}

export interface ApiToken {
  id: string;
  projectId: string;
  label: string;
  token: string;
  scope: TokenScope;
  createdAt: string;
}

export interface Session {
  id: string;
  userId: string;
  expiresAt: string;
  createdAt: string;
}

export interface Invite {
  id: string;
  organizationId: string;
  email: string;
  role: Role;
  invitedByUserId: string;
  token: string;
  createdAt: string;
  acceptedAt?: string;
}

export interface Person {
  id: string;
  projectId: string;
  canonicalDistinctId: string;
  identifiers: string[];
  properties: Record<string, string | number | boolean | null>;
  lastSeenAt: string;
  optedOut: boolean;
  createdAt: string;
  sessionIds: string[];
}

export interface PersonAlias {
  id: string;
  projectId: string;
  alias: string;
  canonicalDistinctId: string;
  createdAt: string;
}

export interface Group {
  id: string;
  projectId: string;
  groupType: string;
  groupKey: string;
  properties: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface SessionRecord {
  id: string;
  projectId: string;
  distinctId: string;
  startedAt: string;
  lastSeenAt: string;
}

export interface EventInput {
  event: string;
  distinct_id?: string;
  user_id?: string;
  timestamp: string;
  properties?: Record<string, unknown>;
  $set?: Record<string, string | number | boolean | null>;
  team_id?: string;
  project_token?: string;
  event_id?: string;
  session_id?: string;
  group_type?: string;
  group_key?: string;
}

export interface EventRaw {
  id: string;
  projectId: string;
  receivedAt: string;
  payload: EventInput;
  eventId?: string;
  status: "queued" | "processed" | "failed";
  errorCode?: string;
}

export interface EventRecord {
  id: string;
  projectId: string;
  event: string;
  distinctId: string;
  timestamp: string;
  properties: Record<string, unknown>;
  hotProperties: Record<string, string | number | boolean>;
  userProperties: Record<string, string | number | boolean | null>;
  sessionId?: string;
  eventId?: string;
  groupType?: string;
  groupKey?: string;
  rawEventId: string;
}

export interface ActionDefinition {
  id: string;
  projectId: string;
  name: string;
  eventName: string;
  propertyFilters: Array<{ key: string; value: string | number | boolean }>;
  createdAt: string;
}

export interface Insight {
  id: string;
  projectId: string;
  name: string;
  kind: "trend" | "funnel" | "retention" | "paths";
  query: Record<string, unknown>;
  createdByUserId: string;
  createdAt: string;
}

export interface CohortRule {
  id: string;
  type: "event" | "person_property";
  eventName?: string;
  propertyKey?: string;
  propertyValue?: string | number | boolean;
  withinDays?: number;
}

export interface Cohort {
  id: string;
  projectId: string;
  name: string;
  rules: CohortRule[];
  lastEvaluatedAt?: string;
  createdAt: string;
}

export interface CohortMembershipCache {
  id: string;
  cohortId: string;
  personId: string;
  projectId: string;
  refreshedAt: string;
}

export interface FeatureFlagCondition {
  id: string;
  propertyKey?: string;
  propertyValue?: string | number | boolean;
  rolloutPercentage?: number;
  variantKey?: string;
}

export interface FeatureFlagVariant {
  id: string;
  key: string;
  name: string;
  rolloutPercentage: number;
}

export interface FeatureFlag {
  id: string;
  projectId: string;
  key: string;
  name: string;
  description?: string;
  active: boolean;
  filters: FeatureFlagCondition[];
  variants: FeatureFlagVariant[];
  createdAt: string;
}

export interface FeatureFlagEvaluation {
  id: string;
  featureFlagId: string;
  projectId: string;
  distinctId: string;
  variantKey: string;
  evaluatedAt: string;
}

export interface ExperimentVariant {
  id: string;
  key: string;
  name: string;
  rolloutPercentage: number;
}

export interface ExperimentAssignment {
  id: string;
  experimentId: string;
  projectId: string;
  distinctId: string;
  variantKey: string;
  assignedAt: string;
}

export interface Experiment {
  id: string;
  projectId: string;
  name: string;
  metricEvent: string;
  status: "draft" | "running" | "paused" | "completed";
  variants: ExperimentVariant[];
  createdAt: string;
}

export interface DashboardWidget {
  id: string;
  insightId: string;
  title: string;
  position: number;
}

export interface Dashboard {
  id: string;
  projectId: string;
  name: string;
  widgetIds: string[];
  createdAt: string;
}

export interface Alert {
  id: string;
  projectId: string;
  name: string;
  type: "anomaly" | "conversion_drop" | "error_rate";
  eventName: string;
  threshold: number;
  enabled: boolean;
  provider: NotificationProvider;
  target: string;
  lastTriggeredAt?: string;
  createdAt: string;
}

export interface AlertDelivery {
  id: string;
  alertId: string;
  provider: NotificationProvider;
  target: string;
  success: boolean;
  createdAt: string;
  responseSummary: string;
}

export interface AuditEntry {
  id: string;
  organizationId?: string;
  projectId?: string;
  actorUserId?: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface RetentionPolicy {
  id: string;
  projectId: string;
  retentionDays: number;
  redactionAllowlist: string[];
  redactionBlocklist: string[];
  createdAt: string;
}

export interface Job {
  id: string;
  type: "ingest_event" | "cohort_refresh" | "alert_check" | "aggregation_refresh";
  status: "queued" | "processing" | "failed" | "completed";
  payload: Record<string, unknown>;
  attempts: number;
  lastError?: string;
  runAfter: string;
  createdAt: string;
}

export interface AppData {
  users: User[];
  organizations: Organization[];
  organizationMembers: OrganizationMember[];
  projects: Project[];
  apiTokens: ApiToken[];
  sessions: Session[];
  invites: Invite[];
  eventsRaw: EventRaw[];
  events: EventRecord[];
  persons: Person[];
  personAliases: PersonAlias[];
  groups: Group[];
  sessionsIndex: SessionRecord[];
  actions: ActionDefinition[];
  insights: Insight[];
  cohorts: Cohort[];
  cohortMembershipCache: CohortMembershipCache[];
  featureFlags: FeatureFlag[];
  featureFlagEvaluations: FeatureFlagEvaluation[];
  experiments: Experiment[];
  experimentAssignments: ExperimentAssignment[];
  dashboards: Dashboard[];
  dashboardWidgets: DashboardWidget[];
  alerts: Alert[];
  alertDeliveries: AlertDelivery[];
  audits: AuditEntry[];
  retentionPolicies: RetentionPolicy[];
  jobs: Job[];
}
