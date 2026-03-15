import { html, nothing } from "lit";
import { formatRelativeTimestamp } from "../format.ts";
import type {
  ChannelAccountSnapshot,
  ChannelUiMetaEntry,
  ChannelsStatusSnapshot,
  DiscordStatus,
  GoogleChatStatus,
  IMessageStatus,
  NostrProfile,
  NostrStatus,
  SignalStatus,
  SlackStatus,
  TelegramStatus,
  WhatsAppStatus,
} from "../types.ts";
import { renderChannelConfigSection } from "./channels.config.ts";
import { renderDiscordCard } from "./channels.discord.ts";
import { renderGoogleChatCard } from "./channels.googlechat.ts";
import { renderIMessageCard } from "./channels.imessage.ts";
import { renderNostrCard } from "./channels.nostr.ts";
import { channelEnabled, renderChannelAccountCount } from "./channels.shared.ts";
import { renderSignalCard } from "./channels.signal.ts";
import { renderSlackCard } from "./channels.slack.ts";
import { renderTelegramCard } from "./channels.telegram.ts";
import type { ChannelKey, ChannelsChannelData, ChannelsProps } from "./channels.types.ts";
import { renderWhatsAppCard } from "./channels.whatsapp.ts";

// ── Status derivation ────────────────────────────────────────────────────────

type AppStatus = "connected" | "running" | "configured" | "error" | "inactive";

function deriveAppStatus(
  key: ChannelKey,
  props: ChannelsProps,
  data: ChannelsChannelData,
): AppStatus {
  const channels = props.snapshot?.channels as Record<string, unknown> | null;
  const status = channels?.[key] as Record<string, unknown> | undefined;
  const accounts = data.channelAccounts?.[key] ?? [];

  const connected =
    status?.connected === true || accounts.some((a) => a.connected === true);
  const running =
    status?.running === true || accounts.some((a) => a.running === true);
  const configured =
    status?.configured === true || accounts.some((a) => a.configured === true);
  const hasError =
    typeof (status as { lastError?: unknown } | undefined)?.lastError === "string" ||
    accounts.some((a) => a.lastError);

  if (hasError) return "error";
  if (connected) return "connected";
  if (running) return "running";
  if (configured) return "configured";
  return "inactive";
}

function statusLabel(s: AppStatus): string {
  switch (s) {
    case "connected":
      return "Connected";
    case "running":
      return "Running";
    case "configured":
      return "Configured";
    case "error":
      return "Error";
    default:
      return "Not set up";
  }
}

// ── Channel metadata ─────────────────────────────────────────────────────────

const CHANNEL_DESCRIPTIONS: Record<string, string> = {
  whatsapp: "Link WhatsApp Web and monitor connection health.",
  telegram: "Bot status and channel configuration.",
  discord: "Bot status and channel configuration.",
  googlechat: "Chat API webhook status and channel configuration.",
  slack: "Bot and OAuth status.",
  signal: "Signal messenger connection.",
  imessage: "iMessage integration via macOS.",
  nostr: "Nostr protocol identity and relays.",
};

const CHANNEL_INITIALS: Record<string, string> = {
  whatsapp: "WA",
  telegram: "TG",
  discord: "DC",
  googlechat: "GC",
  slack: "SL",
  signal: "SI",
  imessage: "iM",
  nostr: "NS",
};

function resolveChannelMetaMap(
  snapshot: ChannelsStatusSnapshot | null,
): Record<string, ChannelUiMetaEntry> {
  if (!snapshot?.channelMeta?.length) return {};
  return Object.fromEntries(snapshot.channelMeta.map((entry) => [entry.id, entry]));
}

function resolveChannelLabel(snapshot: ChannelsStatusSnapshot | null, key: string): string {
  const meta = resolveChannelMetaMap(snapshot)[key];
  return meta?.label ?? snapshot?.channelLabels?.[key] ?? key;
}

function resolveChannelOrder(snapshot: ChannelsStatusSnapshot | null): ChannelKey[] {
  if (snapshot?.channelMeta?.length) return snapshot.channelMeta.map((e) => e.id);
  if (snapshot?.channelOrder?.length) return snapshot.channelOrder;
  return ["whatsapp", "telegram", "discord", "googlechat", "slack", "signal", "imessage", "nostr"];
}

// ── Main export ───────────────────────────────────────────────────────────────

export function renderChannels(props: ChannelsProps) {
  const channels = props.snapshot?.channels as Record<string, unknown> | null;
  const whatsapp = (channels?.whatsapp ?? undefined) as WhatsAppStatus | undefined;
  const telegram = (channels?.telegram ?? undefined) as TelegramStatus | undefined;
  const discord = (channels?.discord ?? null) as DiscordStatus | null;
  const googlechat = (channels?.googlechat ?? null) as GoogleChatStatus | null;
  const slack = (channels?.slack ?? null) as SlackStatus | null;
  const signal = (channels?.signal ?? null) as SignalStatus | null;
  const imessage = (channels?.imessage ?? null) as IMessageStatus | null;
  const nostr = (channels?.nostr ?? null) as NostrStatus | null;

  const allData: ChannelsChannelData = {
    whatsapp,
    telegram,
    discord,
    googlechat,
    slack,
    signal,
    imessage,
    nostr,
    channelAccounts: props.snapshot?.channelAccounts ?? null,
  };

  const channelOrder = resolveChannelOrder(props.snapshot);
  const orderedChannels = channelOrder
    .map((key, index) => ({
      key,
      enabled: channelEnabled(key, props),
      order: index,
    }))
    .toSorted((a, b) => {
      if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
      return a.order - b.order;
    });

  const selectedKey = props.selectedChannelKey;

  return html`
    <div class="apps-page">
      ${
        props.lastError
          ? html`<div class="callout danger" style="margin-bottom:16px;">${props.lastError}</div>`
          : nothing
      }

      <div class="apps-grid">
        ${orderedChannels.map((ch) =>
          renderAppCard(ch.key, props, allData),
        )}
      </div>

      ${selectedKey ? renderChannelModal(selectedKey, props, allData) : nothing}
    </div>
  `;
}

// ── App card (overview) ───────────────────────────────────────────────────────

function renderAppCard(key: ChannelKey, props: ChannelsProps, data: ChannelsChannelData) {
  const label = resolveChannelLabel(props.snapshot, key);
  const description =
    CHANNEL_DESCRIPTIONS[key] ?? props.snapshot?.channelLabels?.[key] ?? "Channel integration.";
  const initials = CHANNEL_INITIALS[key] ?? label.slice(0, 2).toUpperCase();
  const status = deriveAppStatus(key, props, data);
  const accountCount = (data.channelAccounts?.[key] ?? []).length;
  const isActive = status !== "inactive";
  const btnLabel = isActive ? "Manage" : "Set up";

  return html`
    <div
      class="app-card app-card--${status}"
      @click=${() => props.onOpenChannel(key)}
      role="button"
      tabindex="0"
      @keydown=${(e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") props.onOpenChannel(key); }}
    >
      <div class="app-card__header">
        <div class="app-card__avatar app-card__avatar--${key}">${initials}</div>
        <span class="app-card__badge app-card__badge--${status}">${statusLabel(status)}</span>
      </div>
      <div class="app-card__name">${label}</div>
      <div class="app-card__desc">${description}</div>
      ${accountCount >= 2 ? html`<div class="app-card__accounts">${accountCount} accounts</div>` : nothing}
      <div class="app-card__foot">
        <span class="app-card__btn">${btnLabel} →</span>
      </div>
    </div>
  `;
}

// ── Modal ─────────────────────────────────────────────────────────────────────

function renderChannelModal(key: ChannelKey, props: ChannelsProps, data: ChannelsChannelData) {
  const label = resolveChannelLabel(props.snapshot, key);
  const description =
    CHANNEL_DESCRIPTIONS[key] ?? props.snapshot?.channelLabels?.[key] ?? "Channel integration.";
  const status = deriveAppStatus(key, props, data);
  const initials = CHANNEL_INITIALS[key] ?? label.slice(0, 2).toUpperCase();

  return html`
    <div
      class="channel-modal-backdrop"
      @click=${() => props.onCloseChannel()}
    >
      <div
        class="channel-modal"
        @click=${(e: Event) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="${label}"
      >
        <!-- Header -->
        <div class="channel-modal__header">
          <div class="channel-modal__title-row">
            <div class="app-card__avatar app-card__avatar--${key} app-card__avatar--lg">${initials}</div>
            <div>
              <div class="channel-modal__name">${label}</div>
              <div class="channel-modal__desc">${description}</div>
            </div>
          </div>
          <button
            class="channel-modal__close"
            @click=${() => props.onCloseChannel()}
            aria-label="Close"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <!-- Status -->
        <div class="channel-modal__section">
          <div class="channel-modal__section-label">Status</div>
          ${renderModalStatus(key, props, data, status)}
        </div>

        <!-- Channel-specific actions (WhatsApp) -->
        ${key === "whatsapp" ? renderModalWhatsAppActions(props, data.whatsapp) : nothing}

        <!-- Configuration -->
        <div class="channel-modal__section">
          <div class="channel-modal__section-label">Configuration</div>
          ${renderChannelConfigSection({ channelId: key, props })}
        </div>
      </div>
    </div>
  `;
}

function renderModalStatus(
  key: ChannelKey,
  props: ChannelsProps,
  data: ChannelsChannelData,
  status: AppStatus,
) {
  const channels = props.snapshot?.channels as Record<string, unknown> | null;
  const ch = channels?.[key] as Record<string, unknown> | undefined;
  const accounts = data.channelAccounts?.[key] ?? [];
  const lastError = typeof (ch as { lastError?: unknown } | undefined)?.lastError === "string"
    ? (ch as { lastError: string }).lastError
    : null;

  // WhatsApp has its own specific fields
  if (key === "whatsapp" && data.whatsapp) {
    const wa = data.whatsapp;
    return html`
      <div class="modal-status-grid">
        ${renderStatusRow("Status", html`<span class="app-card__badge app-card__badge--${status}">${statusLabel(status)}</span>`)}
        ${renderStatusRow("Configured", wa.configured ? "Yes" : "No")}
        ${renderStatusRow("Linked", wa.linked ? "Yes" : "No")}
        ${renderStatusRow("Running", wa.running ? "Yes" : "No")}
        ${renderStatusRow("Connected", wa.connected ? "Yes" : "No")}
        ${wa.lastConnectedAt ? renderStatusRow("Last connect", formatRelativeTimestamp(wa.lastConnectedAt)) : nothing}
        ${wa.lastMessageAt ? renderStatusRow("Last message", formatRelativeTimestamp(wa.lastMessageAt)) : nothing}
        ${lastError ? renderStatusRow("Error", html`<span style="color:var(--danger);font-size:12px;">${lastError}</span>`) : nothing}
      </div>
      ${props.whatsappQrDataUrl ? html`<div class="qr-wrap" style="margin-top:16px;"><img src=${props.whatsappQrDataUrl} alt="WhatsApp QR" /></div>` : nothing}
      ${props.whatsappMessage ? html`<div class="callout" style="margin-top:12px;">${props.whatsappMessage}</div>` : nothing}
    `;
  }

  // Accounts-based channels
  if (accounts.length > 0) {
    return html`
      <div class="modal-accounts">
        ${accounts.map((a) => renderModalAccount(a))}
      </div>
    `;
  }

  // Generic single-channel status
  const configured = typeof ch?.configured === "boolean" ? ch.configured : null;
  const running = typeof ch?.running === "boolean" ? ch.running : null;
  const connected = typeof ch?.connected === "boolean" ? ch.connected : null;

  return html`
    <div class="modal-status-grid">
      ${renderStatusRow("Status", html`<span class="app-card__badge app-card__badge--${status}">${statusLabel(status)}</span>`)}
      ${configured !== null ? renderStatusRow("Configured", configured ? "Yes" : "No") : nothing}
      ${running !== null ? renderStatusRow("Running", running ? "Yes" : "No") : nothing}
      ${connected !== null ? renderStatusRow("Connected", connected ? "Yes" : "No") : nothing}
      ${lastError ? renderStatusRow("Error", html`<span style="color:var(--danger);font-size:12px;">${lastError}</span>`) : nothing}
    </div>
  `;
}

function renderStatusRow(label: string, value: unknown) {
  return html`
    <div class="modal-status-row">
      <span class="modal-status-row__label">${label}</span>
      <span class="modal-status-row__value">${value}</span>
    </div>
  `;
}

function renderModalAccount(account: ChannelAccountSnapshot) {
  const running = account.running ? "Yes" : account.lastInboundAt ? "Active" : "No";
  const connected = account.connected === true ? "Yes" : account.connected === false ? "No" : "n/a";
  return html`
    <div class="modal-account">
      <div class="modal-account__head">
        <span class="modal-account__name">${account.name ?? account.accountId}</span>
        ${account.accountId !== account.name ? html`<span class="modal-account__id">${account.accountId}</span>` : nothing}
      </div>
      <div class="modal-status-grid modal-status-grid--sm">
        ${renderStatusRow("Running", running)}
        ${renderStatusRow("Configured", account.configured ? "Yes" : "No")}
        ${renderStatusRow("Connected", connected)}
        ${account.lastInboundAt ? renderStatusRow("Last inbound", formatRelativeTimestamp(account.lastInboundAt)) : nothing}
      </div>
      ${account.lastError ? html`<div class="modal-account__error">${account.lastError}</div>` : nothing}
    </div>
  `;
}

function renderModalWhatsAppActions(props: ChannelsProps, _wa: WhatsAppStatus | undefined) {
  return html`
    <div class="channel-modal__section">
      <div class="channel-modal__section-label">Actions</div>
      <div class="row" style="flex-wrap:wrap;gap:8px;">
        <button class="btn primary" ?disabled=${props.whatsappBusy} @click=${() => props.onWhatsAppStart(false)}>
          ${props.whatsappBusy ? "Working…" : "Show QR"}
        </button>
        <button class="btn" ?disabled=${props.whatsappBusy} @click=${() => props.onWhatsAppStart(true)}>Relink</button>
        <button class="btn" ?disabled=${props.whatsappBusy} @click=${() => props.onWhatsAppWait()}>Wait for scan</button>
        <button class="btn danger" ?disabled=${props.whatsappBusy} @click=${() => props.onWhatsAppLogout()}>Logout</button>
        <button class="btn" @click=${() => props.onRefresh(true)}>Refresh</button>
      </div>
    </div>
  `;
}

// ── Unused legacy exports kept for backward compat ────────────────────────────

function renderChannel(key: ChannelKey, props: ChannelsProps, data: ChannelsChannelData) {
  const accountCountLabel = renderChannelAccountCount(key, data.channelAccounts);
  switch (key) {
    case "whatsapp":
      return renderWhatsAppCard({ props, whatsapp: data.whatsapp, accountCountLabel });
    case "telegram":
      return renderTelegramCard({
        props,
        telegram: data.telegram,
        telegramAccounts: data.channelAccounts?.telegram ?? [],
        accountCountLabel,
      });
    case "discord":
      return renderDiscordCard({ props, discord: data.discord, accountCountLabel });
    case "googlechat":
      return renderGoogleChatCard({ props, googleChat: data.googlechat, accountCountLabel });
    case "slack":
      return renderSlackCard({ props, slack: data.slack, accountCountLabel });
    case "signal":
      return renderSignalCard({ props, signal: data.signal, accountCountLabel });
    case "imessage":
      return renderIMessageCard({ props, imessage: data.imessage, accountCountLabel });
    case "nostr": {
      const nostrAccounts = data.channelAccounts?.nostr ?? [];
      const primaryAccount = nostrAccounts[0];
      const accountId = primaryAccount?.accountId ?? "default";
      const profile =
        (primaryAccount as { profile?: NostrProfile | null } | undefined)?.profile ?? null;
      const showForm =
        props.nostrProfileAccountId === accountId ? props.nostrProfileFormState : null;
      const profileFormCallbacks = showForm
        ? {
            onFieldChange: props.onNostrProfileFieldChange,
            onSave: props.onNostrProfileSave,
            onImport: props.onNostrProfileImport,
            onCancel: props.onNostrProfileCancel,
            onToggleAdvanced: props.onNostrProfileToggleAdvanced,
          }
        : null;
      return renderNostrCard({
        props,
        nostr: data.nostr,
        nostrAccounts,
        accountCountLabel,
        profileFormState: showForm,
        profileFormCallbacks,
        onEditProfile: () => props.onNostrProfileEdit(accountId, profile),
      });
    }
    default:
      return nothing;
  }
}

// suppress unused warning
void renderChannel;
