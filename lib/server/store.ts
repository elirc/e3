import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import { AppData } from "@/lib/types";

const dataDir = path.join(process.cwd(), ".data");
const dataFile = path.join(dataDir, "platform.json");

let lock = Promise.resolve();

export function createEmptyData(): AppData {
  return {
    users: [],
    organizations: [],
    organizationMembers: [],
    projects: [],
    apiTokens: [],
    sessions: [],
    invites: [],
    eventsRaw: [],
    events: [],
    persons: [],
    personAliases: [],
    groups: [],
    sessionsIndex: [],
    actions: [],
    insights: [],
    cohorts: [],
    cohortMembershipCache: [],
    featureFlags: [],
    featureFlagEvaluations: [],
    experiments: [],
    experimentAssignments: [],
    dashboards: [],
    dashboardWidgets: [],
    alerts: [],
    alertDeliveries: [],
    audits: [],
    retentionPolicies: [],
    jobs: [],
  };
}

async function ensureDataFile() {
  await mkdir(dataDir, { recursive: true });

  try {
    await readFile(dataFile, "utf8");
  } catch {
    await writeFile(dataFile, JSON.stringify(createEmptyData(), null, 2), "utf8");
  }
}

export async function readData(): Promise<AppData> {
  await ensureDataFile();
  const raw = await readFile(dataFile, "utf8");
  return JSON.parse(raw) as AppData;
}

async function writeData(data: AppData) {
  const tempFile = `${dataFile}.tmp`;
  await writeFile(tempFile, JSON.stringify(data, null, 2), "utf8");
  await rename(tempFile, dataFile);
}

export async function mutateData<T>(mutator: (data: AppData) => Promise<T> | T): Promise<T> {
  const previous = lock;
  let release: () => void = () => undefined;

  lock = new Promise<void>((resolve) => {
    release = resolve;
  });

  await previous;

  try {
    const data = await readData();
    const result = await mutator(data);
    await writeData(data);
    return result;
  } finally {
    release();
  }
}

export async function replaceData(nextData: AppData) {
  await ensureDataFile();
  await writeData(nextData);
}
