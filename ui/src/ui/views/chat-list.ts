import { html, nothing } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { parseAgentSessionKey } from "../../../../src/sessions/session-key-utils.js";
import { icons } from "../icons.ts";
import type { GatewaySessionRow, SessionsListResult } from "../types.ts";
import type { AppViewState } from "../app-view-state.ts";
import {
  isCronSessionKey,
  resolveSessionDisplayName,
  switchChatSession,
} from "../app-render.helpers.ts";
import { deleteSessionAndRefresh, patchSession } from "../controllers/sessions.ts";

type ChatListItem = {
  key: string;
  title: string;
  updatedAt: number | null;
};

type TimeBucket = {
  label: string;
  items: ChatListItem[];
};

function relativeTime(ts: number | null): string {
  if (!ts) {
    return "";
  }
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) {
    return "now";
  }
  if (mins < 60) {
    return `${mins}m`;
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    return `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `${days}d`;
  }
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function groupByTimeBucket(items: ChatListItem[]): TimeBucket[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterday = today - 86_400_000;
  const weekAgo = today - 7 * 86_400_000;

  const buckets: TimeBucket[] = [
    { label: "Today", items: [] },
    { label: "Yesterday", items: [] },
    { label: "This Week", items: [] },
    { label: "Older", items: [] },
  ];

  for (const item of items) {
    const ts = item.updatedAt ?? 0;
    if (ts >= today) {
      buckets[0].items.push(item);
    } else if (ts >= yesterday) {
      buckets[1].items.push(item);
    } else if (ts >= weekAgo) {
      buckets[2].items.push(item);
    } else {
      buckets[3].items.push(item);
    }
  }

  return buckets.filter((b) => b.items.length > 0);
}

function buildChatListItems(
  sessions: SessionsListResult | null,
  hideCron: boolean,
  activeSessionKey: string,
): ChatListItem[] {
  const rows = sessions?.sessions ?? [];
  const items: ChatListItem[] = [];

  for (const row of rows) {
    if (hideCron && isCronSessionKey(row.key)) {
      continue;
    }
    items.push({
      key: row.key,
      title: resolveSessionDisplayName(row.key, row),
      updatedAt: row.updatedAt,
    });
  }

  // Sort by most recently updated
  items.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));

  return items;
}

const sidebarIcon = html`
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="2"></rect>
    <line x1="9" y1="3" x2="9" y2="21"></line>
  </svg>
`;

const plusIcon = html`
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <line x1="12" y1="5" x2="12" y2="19"></line>
    <line x1="5" y1="12" x2="19" y2="12"></line>
  </svg>
`;

const pencilIcon = html`
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
  </svg>
`;

const trashIcon = html`
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="3 6 5 6 21 6"></polyline>
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
  </svg>
`;

export function renderChatListToggle(state: AppViewState) {
  const isOpen = state.settings.chatListOpen;
  return html`
    <button
      class="chat-list-toggle ${isOpen ? "chat-list-toggle--active" : ""}"
      title=${isOpen ? "Hide chat list" : "Show chat list"}
      @click=${() => {
        state.applySettings({ ...state.settings, chatListOpen: !isOpen });
      }}
    >
      ${sidebarIcon}
    </button>
  `;
}

export function renderChatList(state: AppViewState) {
  if (!state.settings.chatListOpen) {
    return nothing;
  }

  const hideCron = state.sessionsHideCron ?? true;
  const allItems = buildChatListItems(state.sessionsResult, hideCron, state.sessionKey);

  // Filter by search query
  const query = state.chatListSearchQuery.trim().toLowerCase();
  const items = query ? allItems.filter((i) => i.title.toLowerCase().includes(query)) : allItems;

  const buckets = groupByTimeBucket(items);

  const handleNewChat = () => {
    // Parse current session to get agent ID
    const parsed = parseAgentSessionKey(state.sessionKey);
    const agentId = parsed?.agentId ?? "main";
    // Generate a unique session key with timestamp
    const ts = Date.now();
    const newKey = `agent:${agentId}:web:direct:new-${ts}`;
    switchChatSession(state, newKey);
  };

  const handleRenameStart = (key: string, currentTitle: string) => {
    state.renamingSessionKey = key;
    state.renameValue = currentTitle;
  };

  const handleRenameConfirm = async () => {
    const key = state.renamingSessionKey;
    if (!key) {
      return;
    }
    const label = state.renameValue.trim();
    state.renamingSessionKey = null;
    if (label) {
      await patchSession(
        state as unknown as Parameters<typeof patchSession>[0],
        key,
        { label },
      );
    }
  };

  const handleRenameCancel = () => {
    state.renamingSessionKey = null;
    state.renameValue = "";
  };

  const handleDelete = async (key: string) => {
    const deleted = await deleteSessionAndRefresh(
      state as unknown as Parameters<typeof deleteSessionAndRefresh>[0],
      key,
    );
    if (deleted && state.sessionKey === key) {
      // Switch to first available session or create new
      const remaining = (state.sessionsResult?.sessions ?? []).filter((s) => s.key !== key);
      if (remaining.length > 0) {
        switchChatSession(state, remaining[0].key);
      } else {
        handleNewChat();
      }
    }
  };

  const renderItem = (item: ChatListItem) => {
    const isActive = item.key === state.sessionKey;
    const isRenaming = state.renamingSessionKey === item.key;

    const titleContent = isRenaming
      ? html`
          <input
            class="chat-list__rename-input"
            .value=${state.renameValue}
            @input=${(e: Event) => {
              state.renameValue = (e.target as HTMLInputElement).value;
            }}
            @keydown=${(e: KeyboardEvent) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleRenameConfirm();
              } else if (e.key === "Escape") {
                e.preventDefault();
                handleRenameCancel();
              }
            }}
            @blur=${() => void handleRenameConfirm()}
          />
        `
      : html`<div class="chat-list__item-title">${item.title}</div>`;

    return html`
      <div
        class="chat-list__item ${isActive ? "chat-list__item--active" : ""}"
        @click=${() => {
          if (!isRenaming) {
            switchChatSession(state, item.key);
          }
        }}
      >
        <div class="chat-list__item-content">
          ${titleContent}
        </div>
        <span class="chat-list__item-time">${relativeTime(item.updatedAt)}</span>
        <div class="chat-list__item-actions">
          <button
            class="chat-list__action-btn"
            title="Rename"
            @click=${(e: Event) => {
              e.stopPropagation();
              handleRenameStart(item.key, item.title);
            }}
          >
            ${pencilIcon}
          </button>
          <button
            class="chat-list__action-btn"
            title="Delete"
            @click=${(e: Event) => {
              e.stopPropagation();
              void handleDelete(item.key);
            }}
          >
            ${trashIcon}
          </button>
        </div>
      </div>
    `;
  };

  return html`
    <div class="chat-list">
      <div class="chat-list__header">
        <button class="chat-list__new-btn" @click=${handleNewChat}>
          ${plusIcon} New Chat
        </button>
        <div class="chat-list__search">
          <svg class="chat-list__search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="text"
            placeholder="Search chats..."
            .value=${state.chatListSearchQuery}
            @input=${(e: Event) => {
              state.chatListSearchQuery = (e.target as HTMLInputElement).value;
            }}
          />
        </div>
      </div>
      <div class="chat-list__body">
        ${
          items.length === 0
            ? html`<div class="chat-list__empty">${query ? "No matching chats" : "No chats yet"}</div>`
            : repeat(
                buckets,
                (b) => b.label,
                (bucket) => html`
                  <div class="chat-list__group-label">${bucket.label}</div>
                  ${repeat(bucket.items, (i) => i.key, renderItem)}
                `,
              )
        }
      </div>
    </div>
  `;
}
