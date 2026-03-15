import { html, nothing } from "lit";
import { i18n, SUPPORTED_LOCALES, type Locale } from "../../i18n/index.ts";
import { icons } from "../icons.ts";
import type { UiSettings } from "../storage.ts";
import type { ThemeMode, ThemeName } from "../theme.ts";
import type { ThemeTransitionContext } from "../theme-transition.ts";

const REDACTED = "[redacted - click reveal to view]";

type KnownProvider = {
  name: string;
  label: string;
  description: string;
  placeholder: string;
  envVar: string;
  color: string;
};

const KNOWN_PROVIDERS: KnownProvider[] = [
  {
    name: "anthropic",
    label: "Anthropic",
    description: "Enables Claude models — claude-sonnet, claude-opus, etc.",
    placeholder: "sk-ant-api03-...",
    envVar: "ANTHROPIC_API_KEY",
    color: "#d97706",
  },
  {
    name: "openai",
    label: "OpenAI",
    description: "Enables GPT models — gpt-4o, gpt-4-turbo, etc.",
    placeholder: "sk-...",
    envVar: "OPENAI_API_KEY",
    color: "#10b981",
  },
];

export type SettingsProps = {
  connected: boolean;
  configLoading: boolean;
  configSaving: boolean;
  configForm: Record<string, unknown> | null;
  theme: ThemeName;
  themeMode: ThemeMode;
  settings: UiSettings;
  onConfigPatch: (path: Array<string | number>, value: unknown) => void;
  onConfigSave: () => void;
  setTheme: (theme: ThemeName, ctx?: ThemeTransitionContext) => void;
  setThemeMode: (mode: ThemeMode, ctx?: ThemeTransitionContext) => void;
  onSettingsChange: (next: UiSettings) => void;
  onNavigate: (tab: string) => void;
};

function getProviders(configForm: Record<string, unknown> | null): Record<string, unknown> {
  return (
    ((configForm?.models as Record<string, unknown> | undefined)
      ?.providers as Record<string, unknown>) ?? {}
  );
}

function isProviderConfigured(configForm: Record<string, unknown> | null, name: string): boolean {
  const providers = getProviders(configForm);
  const p = providers[name] as { apiKey?: string } | undefined;
  return Boolean(p?.apiKey && p.apiKey !== REDACTED);
}

export function renderSettings(props: SettingsProps) {
  const providers = getProviders(props.configForm);
  const extraProviders = Object.keys(providers).filter(
    (name) => !KNOWN_PROVIDERS.some((p) => p.name === name),
  );

  const renderProviderCard = (
    name: string,
    label: string,
    description: string,
    placeholder: string,
    envVar: string,
    color: string,
  ) => {
    const configured = isProviderConfigured(props.configForm, name);
    const inputId = `sp-key-${name}`;

    const saveKey = (e: Event) => {
      const root = (e.target as Element).closest("[data-sp-provider]") as HTMLElement | null;
      const input = root?.querySelector<HTMLInputElement>(`[data-sp-key-input]`);
      const val = input?.value?.trim() ?? "";
      if (!val) return;
      props.onConfigPatch(["models", "providers", name, "apiKey"], val);
      props.onConfigSave();
      if (input) input.value = "";
    };

    return html`
      <div class="sp-provider" data-sp-provider=${name}>
        <div class="sp-provider__head">
          <span class="sp-provider__avatar" style="--sp-color: ${color}">
            ${label[0].toUpperCase()}
          </span>
          <div class="sp-provider__meta">
            <span class="sp-provider__name">${label}</span>
            <span class="sp-provider__desc">${description}</span>
          </div>
          <span class="sp-badge ${configured ? "sp-badge--ok" : "sp-badge--warn"}">
            ${configured ? "Configured" : "Not set"}
          </span>
        </div>
        <div class="sp-provider__row">
          <input
            id=${inputId}
            type="password"
            class="sp-provider__input"
            placeholder=${configured ? "Update key…" : placeholder}
            autocomplete="off"
            data-sp-key-input
            @keydown=${(e: KeyboardEvent) => {
              if (e.key === "Enter") saveKey(e);
            }}
          />
          <button
            class="btn primary sp-provider__save"
            ?disabled=${props.configSaving || !props.connected}
            @click=${saveKey}
          >
            ${props.configSaving ? "Saving…" : configured ? "Update" : "Save"}
          </button>
        </div>
        <p class="sp-provider__hint">
          Alternative: set env var <code>${envVar}</code> in your server environment.
        </p>
      </div>
    `;
  };

  const currentLocale = i18n.getLocale();

  return html`
    <div class="sp-page">

      <!-- ── AI Providers ────────────────────────────────────────────── -->
      <section class="sp-section">
        <div class="sp-section__head">
          <div class="sp-section__icon">${icons.brain}</div>
          <div class="sp-section__copy">
            <div class="sp-section__title">AI Providers</div>
            <div class="sp-section__sub">
              Enter API keys to enable AI models. At least one provider is required to use chat.
            </div>
          </div>
        </div>
        <div class="sp-providers">
          ${KNOWN_PROVIDERS.map((p) =>
            renderProviderCard(p.name, p.label, p.description, p.placeholder, p.envVar, p.color),
          )}
          ${extraProviders.map((name) => {
            const p = providers[name] as Record<string, unknown>;
            const label = name.charAt(0).toUpperCase() + name.slice(1);
            return renderProviderCard(
              name,
              label,
              "Custom provider",
              "API key…",
              `${name.toUpperCase()}_API_KEY`,
              "#6366f1",
            );
          })}
        </div>
      </section>

      <!-- ── Appearance ─────────────────────────────────────────────── -->
      <section class="sp-section">
        <div class="sp-section__head">
          <div class="sp-section__icon">${icons.spark ?? icons.settings}</div>
          <div class="sp-section__copy">
            <div class="sp-section__title">Appearance</div>
            <div class="sp-section__sub">Theme and display preferences.</div>
          </div>
        </div>
        <div class="sp-fields">
          <div class="sp-field">
            <label class="sp-field__label">Color Mode</label>
            <div class="sp-segmented">
              ${(["light", "dark", "system"] as ThemeMode[]).map(
                (mode) => html`
                  <button
                    class="sp-segmented__btn ${props.themeMode === mode ? "sp-segmented__btn--active" : ""}"
                    @click=${() => props.setThemeMode(mode)}
                  >
                    ${mode === "light" ? icons.sun ?? nothing : nothing}
                    ${mode === "dark" ? icons.moon ?? nothing : nothing}
                    ${mode === "system" ? icons.monitor ?? nothing : nothing}
                    <span>${mode.charAt(0).toUpperCase() + mode.slice(1)}</span>
                  </button>
                `,
              )}
            </div>
          </div>
          <div class="sp-field">
            <label class="sp-field__label">Language</label>
            <select
              class="sp-field__select"
              @change=${(e: Event) => {
                const v = (e.target as HTMLSelectElement).value as Locale;
                void i18n.setLocale(v);
                props.onSettingsChange({ ...props.settings, locale: v });
              }}
            >
              ${SUPPORTED_LOCALES.map((loc) => {
                const key = loc.replace(/-([a-zA-Z])/g, (_, c: string) => c.toUpperCase());
                return html`<option value=${loc} ?selected=${loc === currentLocale}>${loc}</option>`;
              })}
            </select>
          </div>
        </div>
      </section>

      <!-- ── Advanced ───────────────────────────────────────────────── -->
      <section class="sp-section">
        <div class="sp-section__head">
          <div class="sp-section__icon">${icons.settings}</div>
          <div class="sp-section__copy">
            <div class="sp-section__title">Advanced</div>
            <div class="sp-section__sub">Full server configuration, environment, channels, and more.</div>
          </div>
        </div>
        <div class="sp-adv-grid">
          <button class="sp-adv-card" @click=${() => props.onNavigate("aiAgents")}>
            <div class="sp-adv-card__icon">${icons.brain}</div>
            <div class="sp-adv-card__copy">
              <div class="sp-adv-card__title">Models & Agents</div>
              <div class="sp-adv-card__sub">Model configs, prompts, memory, tools</div>
            </div>
            ${icons.chevronRight}
          </button>
          <button class="sp-adv-card" @click=${() => props.onNavigate("communications")}>
            <div class="sp-adv-card__icon">${icons.send}</div>
            <div class="sp-adv-card__copy">
              <div class="sp-adv-card__title">Communications</div>
              <div class="sp-adv-card__sub">Channels, messages, audio</div>
            </div>
            ${icons.chevronRight}
          </button>
          <button class="sp-adv-card" @click=${() => props.onNavigate("automation")}>
            <div class="sp-adv-card__icon">${icons.terminal}</div>
            <div class="sp-adv-card__copy">
              <div class="sp-adv-card__title">Automation</div>
              <div class="sp-adv-card__sub">Commands, hooks, plugins</div>
            </div>
            ${icons.chevronRight}
          </button>
          <button class="sp-adv-card" @click=${() => props.onNavigate("infrastructure")}>
            <div class="sp-adv-card__icon">${icons.globe}</div>
            <div class="sp-adv-card__copy">
              <div class="sp-adv-card__title">Infrastructure</div>
              <div class="sp-adv-card__sub">Gateway, web, media</div>
            </div>
            ${icons.chevronRight}
          </button>
          <button class="sp-adv-card" @click=${() => props.onNavigate("config")}>
            <div class="sp-adv-card__icon">${icons.fileText}</div>
            <div class="sp-adv-card__copy">
              <div class="sp-adv-card__title">Full Config</div>
              <div class="sp-adv-card__sub">Env vars, auth, logging, update</div>
            </div>
            ${icons.chevronRight}
          </button>
        </div>
      </section>

    </div>
  `;
}
