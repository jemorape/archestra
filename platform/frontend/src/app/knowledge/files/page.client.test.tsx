import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const knowledgeFilesMock = vi.hoisted(() => ({
  files: [] as Array<Record<string, unknown>>,
}));

function createKnowledgeFile(overrides: Record<string, unknown> = {}) {
  return {
    id: "file-1",
    connectorId: "connector-1",
    originalName: "runbook.md",
    mimeType: "text/markdown",
    fileSize: 42,
    contentHash: "hash",
    createdAt: new Date("2026-01-01T00:00:00Z").toISOString(),
    processingStatus: "completed",
    processingError: null,
    embeddingStatus: "completed",
    embeddingError: null,
    visibility: "personal",
    teamIds: [],
    assignedAgents: [{ id: "agent-1", name: "Support", agentType: "agent" }],
    ...overrides,
  };
}

beforeAll(() => {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

vi.mock("@/app/knowledge/_parts/knowledge-page-layout", () => ({
  KnowledgePageLayout: ({
    title,
    description,
    createLabel,
    onCreateClick,
    children,
  }: {
    title: string;
    description: string;
    createLabel: string;
    onCreateClick: () => void;
    children: React.ReactNode;
  }) => (
    <div>
      <h1>{title}</h1>
      <p>{description}</p>
      <button type="button" onClick={onCreateClick}>
        {createLabel}
      </button>
      {children}
    </div>
  ),
}));

vi.mock("@/lib/knowledge/knowledge-files.query", () => ({
  formatFileSize: (bytes: number) => `${bytes} B`,
  useDeleteKnowledgeFile: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useKnowledgeFilesPaginated: () => ({
    data: {
      data: knowledgeFilesMock.files,
      pagination: {
        currentPage: 1,
        limit: 20,
        total: knowledgeFilesMock.files.length,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      },
    },
    isPending: false,
    isFetching: false,
  }),
  useKnowledgeFileUploadConfig: () => ({
    data: { maxFileSizeBytes: 10485760 },
  }),
  useUpdateKnowledgeFile: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUploadKnowledgeFiles: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("@/lib/agent.query", () => ({
  useProfiles: () => ({ data: [] }),
}));

vi.mock("@/lib/teams/team.query", () => ({
  useTeams: () => ({ data: [] }),
}));

vi.mock("@/lib/auth/auth.query", () => ({
  useHasPermissions: () => ({ data: true }),
  useMissingPermissions: () => [],
}));

import KnowledgeFilesPage from "./page.client";

describe("KnowledgeFilesPage", () => {
  beforeEach(() => {
    knowledgeFilesMock.files = [createKnowledgeFile()];
  });

  it("renders uploaded files with their assigned agents", () => {
    render(<KnowledgeFilesPage />);

    expect(screen.getByRole("heading", { name: "Files" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Upload Files" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Upload retrieval files, control who can access them, and choose which agents or MCP gateways can query them.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("runbook.md")).toBeInTheDocument();
    expect(screen.getByText("Support")).toBeInTheDocument();
    expect(screen.getByText("Indexed")).toBeInTheDocument();
    expect(screen.queryByText("42 B")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download" }),
    ).toBeInTheDocument();
  });

  it("shows a readable tooltip when embedding fails", async () => {
    const user = userEvent.setup();
    knowledgeFilesMock.files = [
      createKnowledgeFile({
        id: "file-2",
        originalName: "broken.pdf",
        embeddingStatus: "failed",
        embeddingError: "api_key_error",
      }),
    ];

    render(<KnowledgeFilesPage />);

    await user.hover(screen.getByText("Failed"));

    expect(
      await screen.findAllByText(
        "The embedding provider rejected the configured API key or permissions.",
      ),
    ).not.toHaveLength(0);
  });

  it("opens the upload dialog from the create button", async () => {
    const user = userEvent.setup();
    render(<KnowledgeFilesPage />);

    await user.click(screen.getByRole("button", { name: "Upload Files" }));

    expect(
      screen.getByRole("dialog", { name: "Upload Files" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /Drop files here or click to browse/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Agents / MCP Gateways")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Choose which agents and MCP gateways can retrieve this file, or make it available to all of them.",
      ),
    ).toBeInTheDocument();
  });
});
