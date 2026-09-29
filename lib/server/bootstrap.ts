import { ApiError } from "@/lib/server/errors";
import { id, token } from "@/lib/server/ids";
import { nowIso } from "@/lib/server/clock";
import { mutateData, readData } from "@/lib/server/store";
import { ApiToken, Dashboard, Organization, OrganizationMember, Project, RetentionPolicy } from "@/lib/types";

export async function createOrganizationAndProject(params: {
  ownerUserId: string;
  organizationName: string;
  projectName: string;
  timezone?: string;
}) {
  const organization: Organization = {
    id: id(),
    name: params.organizationName,
    ownerUserId: params.ownerUserId,
    createdAt: nowIso(),
    retentionDays: 90,
  };

  const membership: OrganizationMember = {
    id: id(),
    organizationId: organization.id,
    userId: params.ownerUserId,
    role: "Admin",
    acceptedAt: nowIso(),
  };

  const project: Project = {
    id: id(),
    organizationId: organization.id,
    name: params.projectName,
    token: token("proj"),
    timezone: params.timezone || "UTC",
    retentionDays: 90,
    createdAt: nowIso(),
  };

  const tokens: ApiToken[] = [
    {
      id: id(),
      projectId: project.id,
      label: "Ingest SDK",
      token: token("ingest"),
      scope: "ingest-only",
      createdAt: nowIso(),
    },
    {
      id: id(),
      projectId: project.id,
      label: "Analytics Reader",
      token: token("read"),
      scope: "read-only analytics",
      createdAt: nowIso(),
    },
    {
      id: id(),
      projectId: project.id,
      label: "Project Admin",
      token: token("admin"),
      scope: "admin",
      createdAt: nowIso(),
    },
  ];

  const dashboard: Dashboard = {
    id: id(),
    projectId: project.id,
    name: "Overview",
    widgetIds: [],
    createdAt: nowIso(),
  };

  const retentionPolicy: RetentionPolicy = {
    id: id(),
    projectId: project.id,
    retentionDays: 90,
    redactionAllowlist: ["plan", "browser", "country", "utm_source"],
    redactionBlocklist: ["email", "phone", "ssn"],
    createdAt: nowIso(),
  };

  await mutateData((data) => {
    data.organizations.push(organization);
    data.organizationMembers.push(membership);
    data.projects.push(project);
    data.apiTokens.push(...tokens);
    data.dashboards.push(dashboard);
    data.retentionPolicies.push(retentionPolicy);
    data.audits.push({
      id: id(),
      organizationId: organization.id,
      projectId: project.id,
      actorUserId: params.ownerUserId,
      action: "bootstrap.created",
      metadata: {
        organizationName: organization.name,
        projectName: project.name,
      },
      createdAt: nowIso(),
    });
  });

  return { organization, project, tokens };
}

export async function getProjectByToken(projectToken: string) {
  const data = await readData();
  const project = data.projects.find((entry) => entry.token === projectToken);
  if (!project) {
    throw new ApiError(404, "project_not_found", "Unknown project token.");
  }
  return project;
}

export async function getProject(projectId: string) {
  const data = await readData();
  const project = data.projects.find((entry) => entry.id === projectId);
  if (!project) {
    throw new ApiError(404, "project_not_found", "Project not found.");
  }
  return project;
}
