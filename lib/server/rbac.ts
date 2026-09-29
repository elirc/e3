import { ApiError } from "@/lib/server/errors";
import { readData } from "@/lib/server/store";
import { Role, TokenScope } from "@/lib/types";

const roleRank: Record<Role, number> = {
  Viewer: 0,
  Engineer: 1,
  Analyst: 2,
  Admin: 3,
};

export async function requireProjectRole(userId: string, projectId: string, minimumRole: Role) {
  const data = await readData();
  const project = data.projects.find((entry) => entry.id === projectId);
  if (!project) {
    throw new ApiError(404, "project_not_found", "Project not found.");
  }

  const membership = data.organizationMembers.find(
    (entry) => entry.organizationId === project.organizationId && entry.userId === userId,
  );

  if (!membership || roleRank[membership.role] < roleRank[minimumRole]) {
    throw new ApiError(403, "forbidden", "You do not have access to this project.");
  }

  return { project, membership };
}

export async function getScopedProjectFromToken(tokenValue: string, requiredScope: TokenScope | "any") {
  const data = await readData();
  const apiToken = data.apiTokens.find((entry) => entry.token === tokenValue);
  if (!apiToken) {
    throw new ApiError(401, "invalid_token", "Invalid API token.");
  }

  if (requiredScope !== "any" && apiToken.scope !== requiredScope && apiToken.scope !== "admin") {
    throw new ApiError(403, "insufficient_scope", "The token does not have the required scope.");
  }

  const project = data.projects.find((entry) => entry.id === apiToken.projectId);
  if (!project) {
    throw new ApiError(404, "project_not_found", "Project not found.");
  }

  return { project, apiToken };
}
