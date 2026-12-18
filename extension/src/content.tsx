import React, { useEffect, useMemo, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { extensionRuntime } from './runtime'
import type {
  AnalysisState,
  AnalyzerRequest,
  CoachingState,
  ExecutionFailure,
  GiveUpResponse,
  HintResponse,
  PatternCount,
  RecommendationProblem,
  RuntimeMessage,
} from './types'

const ROOT_ID = 'lc-ai-analyzer-root'
const PANEL_WIDTH = 400
const PANEL_MIN_WIDTH = 300
const PANEL_MIN_HEIGHT = 260
const FLOATING_PILL_WIDTH = 188
const FLOATING_PILL_HEIGHT = 46

type DragState = {
  pointerId: number
  offsetX: number
  offsetY: number
  startX: number
  startY: number
  width: number
  height: number
}

const styles = `
  :host {
    all: initial;
  }

  * {
    box-sizing: border-box;
  }

  @keyframes lcai-panel-enter {
    from {
      opacity: 0;
      transform: translate3d(18px, 0, 0) scale(0.985);
    }
    to {
      opacity: 1;
      transform: translate3d(0, 0, 0) scale(1);
    }
  }

  @keyframes lcai-pill-enter {
    from {
      opacity: 0;
      transform: translate3d(0, 10px, 0) scale(0.96);
    }
    to {
      opacity: 1;
      transform: translate3d(0, 0, 0) scale(1);
    }
  }

  @keyframes lcai-card-enter {
    from {
      opacity: 0;
      transform: translate3d(0, 8px, 0);
    }
    to {
      opacity: 1;
      transform: translate3d(0, 0, 0);
    }
  }

  .lcai-panel {
    position: fixed;
    top: 56px;
    right: 16px;
    z-index: 2147483646;
    width: ${PANEL_WIDTH}px;
    max-height: calc(100vh - 72px);
    overflow: auto;
    min-width: ${PANEL_MIN_WIDTH}px;
    min-height: ${PANEL_MIN_HEIGHT}px;
    background:
      radial-gradient(circle at top left, rgba(62, 181, 143, 0.12), transparent 30%),
      linear-gradient(180deg, rgba(30, 33, 37, 0.98), rgba(22, 24, 28, 0.98));
    color: #eef3f1;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 18px;
    box-shadow: 0 28px 72px rgba(0, 0, 0, 0.34);
    font: 14px/1.5 "Segoe UI Variable Display", "Segoe UI Variable Text", "SF Pro Display", "Plus Jakarta Sans", "Manrope", "Inter", sans-serif;
    animation: lcai-panel-enter 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
    transition:
      box-shadow 180ms ease,
      border-color 180ms ease,
      transform 180ms ease,
      opacity 180ms ease;
    resize: both;
    scrollbar-width: thin;
    scrollbar-color: rgba(108, 135, 125, 0.45) transparent;
  }

  .lcai-panel.lcai-dragging {
    box-shadow: 0 34px 86px rgba(0, 0, 0, 0.42);
    border-color: rgba(74, 191, 153, 0.24);
    transform: scale(1.01);
  }

  .lcai-launcher,
  .lcai-minimized {
    position: fixed;
    z-index: 2147483646;
    display: flex;
    align-items: center;
    gap: 10px;
    width: ${FLOATING_PILL_WIDTH}px;
    min-height: ${FLOATING_PILL_HEIGHT}px;
    padding: 8px 10px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 999px;
    background:
      linear-gradient(180deg, rgba(36, 39, 43, 0.98), rgba(28, 31, 35, 0.98));
    color: #f1f5f3;
    box-shadow: 0 18px 42px rgba(0, 0, 0, 0.24);
    backdrop-filter: blur(14px);
    animation: lcai-pill-enter 180ms cubic-bezier(0.2, 0.8, 0.2, 1);
    transition:
      transform 180ms ease,
      border-color 180ms ease,
      box-shadow 180ms ease,
      background 180ms ease;
    user-select: none;
  }

  .lcai-launcher:hover,
  .lcai-minimized:hover {
    border-color: rgba(74, 191, 153, 0.22);
    box-shadow: 0 20px 44px rgba(0, 0, 0, 0.28);
    transform: translateY(-1px);
  }

  .lcai-floating-grip {
    flex: 1;
    min-width: 0;
    padding-left: 2px;
    color: #dce7e3;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.01em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: grab;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .lcai-floating-grip:active {
    cursor: grabbing;
  }

  .lcai-floating-dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: #4ac098;
    box-shadow: 0 0 0 4px rgba(74, 192, 152, 0.14);
    flex: 0 0 auto;
  }

  .lcai-floating-open {
    border: 1px solid rgba(74, 191, 153, 0.14);
    background: rgba(74, 191, 153, 0.14);
    color: #dcfff2;
    border-radius: 999px;
    padding: 7px 12px;
    font: 700 12px/1 "Segoe UI Variable Display", "Segoe UI Variable Text", "SF Pro Display", "Plus Jakarta Sans", "Manrope", "Inter", sans-serif;
    cursor: pointer;
    transition:
      transform 160ms ease,
      background 160ms ease,
      border-color 160ms ease;
  }

  .lcai-floating-open:hover {
    transform: translateY(-1px);
    background: rgba(74, 191, 153, 0.2);
    border-color: rgba(74, 191, 153, 0.24);
  }

  .lcai-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 20px 14px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    position: sticky;
    top: 0;
    background:
      linear-gradient(180deg, rgba(36, 39, 43, 0.76), rgba(28, 31, 35, 0.72));
    backdrop-filter: blur(14px);
    cursor: default;
  }

  .lcai-drag-handle {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    background: rgba(255, 255, 255, 0.04);
    color: #b7c5c0;
    border-radius: 999px;
    padding: 6px 10px;
    font: 600 11px/1 "Segoe UI Variable Display", "Segoe UI Variable Text", "SF Pro Display", "Plus Jakarta Sans", "Manrope", "Inter", sans-serif;
    letter-spacing: 0.01em;
    cursor: grab;
    transition:
      transform 160ms ease,
      background 160ms ease,
      border-color 160ms ease,
      color 160ms ease;
  }

  .lcai-drag-handle:hover {
    transform: translateY(-1px);
    background: rgba(74, 191, 153, 0.12);
    border-color: rgba(74, 191, 153, 0.18);
    color: #e8fff7;
  }

  .lcai-drag-handle:active {
    cursor: grabbing;
  }

  .lcai-drag-dots {
    width: 12px;
    height: 12px;
    border-radius: 999px;
    background:
      radial-gradient(circle, currentColor 1.2px, transparent 1.2px) 0 0 / 6px 6px;
    opacity: 0.84;
  }

  .lcai-drag-note {
    color: #8ca19a;
    font-size: 11px;
  }

  .lcai-header-copy {
    display: grid;
    gap: 4px;
  }

  .lcai-header-tools {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .lcai-title {
    margin: 0;
    font-size: 19px;
    font-weight: 750;
    letter-spacing: 0;
    color: #f4f7f6;
  }

  .lcai-subtitle {
    margin: 4px 0 0;
    color: #95a59f;
    font-size: 12px;
  }

  .lcai-topbar {
    display: grid;
    gap: 12px;
    padding: 0 18px 14px;
  }

  .lcai-problem-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  .lcai-problem-name {
    margin: 0;
    color: #f3f7f5;
    font-size: 22px;
    font-weight: 720;
    line-height: 1.15;
  }

  .lcai-meta-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .lcai-meta-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border-radius: 999px;
    padding: 6px 10px;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.07);
    color: #d9e7e2;
    font-size: 12px;
    font-weight: 600;
  }

  .lcai-meta-pill strong {
    color: #83e0bd;
    font-weight: 700;
  }

  .lcai-body {
    padding: 16px 18px 20px;
  }

  .lcai-card {
    margin-bottom: 14px;
    padding: 15px;
    border-radius: 12px;
    background:
      linear-gradient(180deg, rgba(39, 43, 47, 0.9), rgba(31, 34, 38, 0.9));
    border: 1px solid rgba(255, 255, 255, 0.06);
    animation: lcai-card-enter 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
    transition:
      border-color 180ms ease,
      transform 180ms ease,
      background 180ms ease,
      box-shadow 180ms ease;
  }

  .lcai-card:hover {
    border-color: rgba(74, 191, 153, 0.16);
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.16);
    transform: translateY(-1px);
  }

  .lcai-section-title {
    margin: 0 0 10px;
    color: #f4f7f6;
    font-size: 14px;
    font-weight: 720;
  }

  .lcai-grid {
    display: grid;
    gap: 10px;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .lcai-split-grid {
    display: grid;
    gap: 14px;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .lcai-grid-item {
    min-width: 0;
  }

  .lcai-label {
    display: block;
    margin-bottom: 4px;
    color: #95a59f;
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .lcai-value {
    margin: 0;
    color: #eef3f1;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .lcai-chip {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    color: #dce6e2;
    font-size: 12px;
    font-weight: 600;
    transition: transform 160ms ease, background 160ms ease, color 160ms ease;
  }

  .lcai-chip.ok {
    background: rgba(34, 197, 94, 0.15);
    color: #bbf7d0;
  }

  .lcai-chip.warn {
    background: rgba(245, 158, 11, 0.15);
    color: #fde68a;
  }

  .lcai-list {
    margin: 0;
    padding-left: 18px;
    color: #d6e1dc;
  }

  .lcai-list li + li {
    margin-top: 8px;
  }

  .lcai-problem-link {
    color: #87e3c0;
    text-decoration: none;
    font-weight: 600;
    transition: color 160ms ease;
  }

  .lcai-problem-link:hover {
    color: #c4ffea;
    text-decoration: underline;
  }

  .lcai-problem-meta {
    display: block;
    color: #8ea099;
    font-size: 12px;
  }

  .lcai-kv {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  }

  .lcai-kv:last-child {
    border-bottom: none;
  }

  .lcai-muted {
    color: #aab8b3;
  }

  .lcai-empty {
    padding: 8px 0 2px;
    color: #aab8b3;
  }

  .lcai-icon-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: none;
    background: transparent;
    color: #a0b0ab;
    font-size: 18px;
    border-radius: 999px;
    cursor: pointer;
    transition:
      color 160ms ease,
      background 160ms ease,
      transform 160ms ease;
  }

  .lcai-icon-button:hover {
    background: rgba(74, 191, 153, 0.12);
    color: #f3fff9;
    transform: translateY(-1px);
  }

  .lcai-icon-button:active,
  .lcai-floating-open:active,
  .lcai-button:active,
  .lcai-action-tile:active {
    transform: scale(0.98);
  }

  .lcai-header-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .lcai-actions {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    margin-top: 12px;
  }

  .lcai-button {
    border: 1px solid rgba(255, 255, 255, 0.08);
    background: rgba(255, 255, 255, 0.06);
    color: #edf3f0;
    border-radius: 10px;
    padding: 8px 12px;
    font: 600 12px/1.2 "Segoe UI Variable Display", "Segoe UI Variable Text", "SF Pro Display", "Plus Jakarta Sans", "Manrope", "Inter", sans-serif;
    cursor: pointer;
    transition:
      border-color 160ms ease,
      background 160ms ease,
      transform 160ms ease;
  }

  .lcai-button:hover:not(:disabled) {
    border-color: rgba(74, 191, 153, 0.18);
    background: rgba(255, 255, 255, 0.1);
    transform: translateY(-1px);
  }

  .lcai-button.secondary {
    background: rgba(255, 189, 104, 0.14);
    color: #ffd797;
  }

  .lcai-button:disabled {
    opacity: 0.6;
    cursor: default;
  }

  .lcai-code {
    margin: 0;
    padding: 12px;
    border-radius: 12px;
    background: rgba(18, 20, 22, 0.88);
    color: #edf7f1;
    overflow: auto;
    font: 12px/1.5 Consolas, monospace;
    border: 1px solid rgba(255, 255, 255, 0.05);
  }

  .lcai-row {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    padding: 6px 0;
  }

  .lcai-row + .lcai-row {
    border-top: 1px solid rgba(255, 255, 255, 0.06);
  }

  .lcai-inline-meta {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .lcai-summary-lead {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 12px;
  }

  .lcai-summary-title {
    display: grid;
    gap: 2px;
  }

  .lcai-summary-caption {
    color: #8ea099;
    font-size: 12px;
  }

  .lcai-stat-card {
    border-radius: 12px;
    padding: 12px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.05);
  }

  .lcai-stat-title {
    margin: 0 0 4px;
    color: #8ea099;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .lcai-stat-value {
    margin: 0;
    color: #f1f5f3;
    font-size: 15px;
    font-weight: 650;
  }

  .lcai-card-subtitle {
    margin: 2px 0 0;
    color: #91a39c;
    font-size: 12px;
  }

  .lcai-action-grid {
    display: grid;
    gap: 8px;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .lcai-action-tile {
    width: 100%;
    text-align: left;
    border: 1px solid rgba(255, 255, 255, 0.08);
    background: rgba(255, 255, 255, 0.05);
    color: #edf3f0;
    border-radius: 11px;
    padding: 10px 12px;
    font: 600 13px/1.3 "Segoe UI Variable Display", "Segoe UI Variable Text", "SF Pro Display", "Plus Jakarta Sans", "Manrope", "Inter", sans-serif;
    cursor: pointer;
    transition:
      transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1),
      border-color 180ms ease,
      background 180ms ease,
      box-shadow 180ms ease;
  }

  .lcai-action-title {
    display: block;
    margin-bottom: 4px;
    color: #f2f6f4;
    font-size: 13px;
    font-weight: 700;
  }

  .lcai-action-copy {
    display: block;
    color: #9eb0a9;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.35;
  }

  .lcai-section-band {
    margin-bottom: 10px;
  }

  .lcai-action-tile:hover:not(:disabled) {
    border-color: rgba(74, 191, 153, 0.18);
    background: rgba(255, 255, 255, 0.1);
    box-shadow: 0 8px 18px rgba(0, 0, 0, 0.16);
    transform: translateY(-2px);
  }

  .lcai-action-tile:disabled {
    opacity: 0.58;
    cursor: default;
  }

  .lcai-progress-group {
    display: grid;
    gap: 12px;
    margin-top: 10px;
  }

  .lcai-progress-row {
    display: grid;
    gap: 6px;
  }

  .lcai-progress-label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    color: #dce4df;
    font-size: 13px;
  }

  .lcai-progress-track {
    width: 100%;
    height: 8px;
    border-radius: 999px;
    background: rgba(67, 74, 71, 0.74);
    overflow: hidden;
  }

  .lcai-progress-fill {
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, #52c78c, #76d6c0);
    transition: width 260ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
`

function injectPageBridge(): void {
  if (document.getElementById('lc-ai-analyzer-bridge')) {
    return
  }

  const script = document.createElement('script')
  script.id = 'lc-ai-analyzer-bridge'
  script.src = extensionRuntime.runtime.getURL('injected.js')
  script.async = false
  script.onload = () => {
    console.debug('[lc-ai] injected page bridge loaded')
  }
  script.onerror = () => {
    console.error('[lc-ai] failed to load injected page bridge')
  }
  ;(document.head ?? document.documentElement).appendChild(script)
}

function createHost(): ShadowRoot {
  const host = document.createElement('div')
  host.id = ROOT_ID
  document.documentElement.appendChild(host)
  const shadowRoot = host.attachShadow({ mode: 'open' })
  const styleTag = document.createElement('style')
  styleTag.textContent = styles
  shadowRoot.appendChild(styleTag)
  return shadowRoot
}

function renderRecommendations(items: RecommendationProblem[]): React.JSX.Element {
  if (items.length === 0) {
    return <p className="lcai-empty">No local recommendations yet for this pattern.</p>
  }

  return (
    <ol className="lcai-list">
      {items.map((problem) => (
        <li key={problem.question_id}>
          <a className="lcai-problem-link" href={problem.url} target="_blank" rel="noreferrer">
            {problem.title}
          </a>
          <span className="lcai-problem-meta">
            #{problem.question_id} - {problem.difficulty}
          </span>
        </li>
      ))}
    </ol>
  )
}

function renderPatternCountList(items: PatternCount[]): React.JSX.Element {
  if (items.length === 0) {
    return <p className="lcai-empty">No missed optimal patterns recorded yet.</p>
  }

  return (
    <ol className="lcai-list">
      {items.map((item) => (
        <li key={item.pattern}>
          {item.pattern} ({item.count})
        </li>
      ))}
    </ol>
  )
}

function createInitialCoachingState(failure: ExecutionFailure): CoachingState {
  return {
    failure,
    hints: [],
    hintLevel: 0,
    maxHintLevel: 3,
  }
}

type PanelMode = 'open' | 'minimized' | 'closed'

type FloatingPosition = {
  x: number
  y: number
}

type DetailPanelsState = {
  showHint: boolean
  showExplanation: boolean
  showOptimalSolution: boolean
  showPatternBreakdown: boolean
  hint?: HintResponse
  optimalSolution?: GiveUpResponse
  loading?: 'hint' | 'optimal_solution'
}

const defaultDetailPanelsState = (): DetailPanelsState => ({
  showHint: false,
  showExplanation: false,
  showOptimalSolution: false,
  showPatternBreakdown: false,
})

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function isEmptyOrTemplateCode(code: string): boolean {
  const stripped = code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .replace(/#.*$/gm, '')
    .trim()

  if (!stripped) {
    return true
  }

  const compact = stripped.replace(/\s+/g, '')
  if (
    compact === 'classSolution{}' ||
    compact === 'classSolution{public:}' ||
    compact === 'classSolution{public:};' ||
    compact === 'classSolution{public:private:};' ||
    compact === 'pass'
  ) {
    return true
  }

  const normalized = stripped.replace(/\s+/g, ' ')
  const placeholderReturn =
    /return\s*(\{\s*\}|\[\s*\]|0|false|true|null|nullptr|None)?\s*;?\s*$/i.test(normalized) ||
    /pass\s*$/i.test(normalized)
  const meaningfulLogic =
    /\b(for|while|if|switch|dfs|bfs|sort|unordered_map|map|set|stack|queue|priority_queue|recurs|memo|dp)\b/i.test(
      normalized,
    )

  return placeholderReturn && !meaningfulLogic
}

function renderComplexityValue(value: string): React.JSX.Element {
  if (value === 'N/A') {
    return <p className="lcai-value">N/A</p>
  }

  if (value.includes('Average:') || value.includes('Worst:')) {
    return (
      <div className="lcai-value">
        {value.split(',').map((part) => (
          <div key={part.trim()}>{part.trim()}</div>
        ))}
      </div>
    )
  }

  return <p className="lcai-value">{value}</p>
}

function renderOptimality(optimal: boolean | null): React.JSX.Element {
  if (optimal === null) {
    return <span className="lcai-chip">N/A</span>
  }

  return <span className={`lcai-chip ${optimal ? 'ok' : 'warn'}`}>{optimal ? 'Optimal' : 'Suboptimal'}</span>
}

function renderProgressRows(summary: Record<string, number>): React.JSX.Element {
  const entries = Object.entries(summary).slice(0, 5)
  if (entries.length === 0) {
    return <p className="lcai-empty">No history yet.</p>
  }

  const maxCount = Math.max(...entries.map(([, count]) => count), 1)
  return (
    <div className="lcai-progress-group">
      {entries.map(([label, count]) => (
        <div className="lcai-progress-row" key={label}>
          <div className="lcai-progress-label">
            <span>{label}</span>
            <span>{count}</span>
          </div>
          <div className="lcai-progress-track">
            <div
              className="lcai-progress-fill"
              style={{ width: `${Math.max((count / maxCount) * 100, 12)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

function App(): React.JSX.Element {
  const [panelMode, setPanelMode] = useState<PanelMode>('open')
  const [state, setState] = useState<AnalysisState>({ status: 'idle' })
  const [detailPanels, setDetailPanels] = useState<DetailPanelsState>(defaultDetailPanelsState)
  const [position, setPosition] = useState<FloatingPosition>({
    x: Math.max(16, window.innerWidth - PANEL_WIDTH - 18),
    y: 56,
  })
  const [isDragging, setIsDragging] = useState(false)
  const [dragState, setDragState] = useState<DragState | null>(null)
  const dragMovedRef = useRef(false)
  const panelRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const clampToViewport = () => {
      const panelBounds =
        panelMode === 'open'
          ? {
              width: panelRef.current?.offsetWidth ?? PANEL_WIDTH,
              height: panelRef.current?.offsetHeight ?? PANEL_MIN_HEIGHT,
            }
          : {
              width: FLOATING_PILL_WIDTH,
              height: FLOATING_PILL_HEIGHT,
            }

      setPosition((current) => ({
        x: clamp(current.x, 12, Math.max(12, window.innerWidth - panelBounds.width - 12)),
        y: clamp(current.y, 12, Math.max(12, window.innerHeight - panelBounds.height - 12)),
      }))
    }

    clampToViewport()
    window.addEventListener('resize', clampToViewport)
    return () => window.removeEventListener('resize', clampToViewport)
  }, [panelMode])

  useEffect(() => {
    if (!dragState) {
      return
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (dragState.pointerId !== event.pointerId) {
        return
      }

      const deltaX = event.clientX - dragState.startX
      const deltaY = event.clientY - dragState.startY

      if (!dragMovedRef.current) {
        if (Math.hypot(deltaX, deltaY) < 8) {
          return
        }

        dragMovedRef.current = true
        setIsDragging(true)
      }

      setPosition({
        x: clamp(
          event.clientX - dragState.offsetX,
          12,
          Math.max(12, window.innerWidth - dragState.width - 12),
        ),
        y: clamp(
          event.clientY - dragState.offsetY,
          12,
          Math.max(12, window.innerHeight - dragState.height - 12),
        ),
      })
    }

    const handlePointerUp = (event: PointerEvent) => {
      if (dragState.pointerId !== event.pointerId) {
        return
      }

      setDragState(null)
      setIsDragging(false)
      dragMovedRef.current = false
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerUp)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
    }
  }, [dragState])

  useEffect(() => {
    setDetailPanels(defaultDetailPanelsState())
  }, [state.request?.requestId, state.status])

  useEffect(() => {
    const onWindowMessage = (event: MessageEvent) => {
      if (event.source !== window) {
        return
      }

      if (event.data?.type === 'LC_ANALYZER_CAPTURED') {
        const payload = event.data.payload as AnalyzerRequest
        console.debug('[lc-ai] captured LeetCode request in content script', payload)
        setState({ status: 'loading', request: payload })
        void extensionRuntime.runtime.sendMessage({
          type: 'analyze_solution',
          payload,
        } satisfies RuntimeMessage)
      }

      if (event.data?.type === 'LC_ANALYZER_EXECUTION_FAILED') {
        const payload = event.data.payload as AnalyzerRequest
        const failure = event.data.failure as ExecutionFailure
        console.debug('[lc-ai] execution failed in content script', failure)
        if (isEmptyOrTemplateCode(payload.code)) {
          setState({ status: 'loading', request: payload })
          void extensionRuntime.runtime.sendMessage({
            type: 'analyze_solution',
            payload,
          } satisfies RuntimeMessage)
        } else {
          setState({
            status: 'failed',
            request: payload,
            coaching: createInitialCoachingState(failure),
          })
        }
      }
    }

    const onRuntimeMessage = (message: RuntimeMessage) => {
      if (!('payload' in message)) {
        return
      }

      setState((currentState) => {
        if (
          currentState.request?.requestId &&
          currentState.request.requestId !== message.payload.requestId
        ) {
          return currentState
        }

        if (message.type === 'analysis_started') {
          return { status: 'loading', request: message.payload }
        }

        if (message.type === 'analysis_result') {
          return {
            status: 'success',
            request: message.payload,
            result: message.result,
          }
        }

        if (message.type === 'hint_started') {
          if (currentState.status === 'success') {
            setDetailPanels((details) => ({
              ...details,
              showHint: true,
              loading: 'hint',
            }))
            return currentState
          }

          return {
            ...currentState,
            status: 'failed',
            coaching: currentState.coaching
              ? {
                  ...currentState.coaching,
                  actionLoading: 'hint',
                }
              : currentState.coaching,
          }
        }

        if (message.type === 'hint_result') {
          if (currentState.status === 'success') {
            setDetailPanels((details) => ({
              ...details,
              showHint: true,
              hint: message.result,
              loading: undefined,
            }))
            return currentState
          }

          const existingHints = currentState.coaching?.hints ?? []
          return {
            status: 'failed',
            request: message.payload,
            coaching: {
              failure:
                currentState.coaching?.failure ?? {
                  reason: 'failed',
                  summary: 'This attempt did not pass.',
                },
              hints: [...existingHints, message.result.hint],
              encouragement: message.result.encouragement,
              hintLevel: message.result.hint_level,
              maxHintLevel: message.result.max_hint_level,
              actionLoading: undefined,
            },
          }
        }

        if (message.type === 'give_up_started') {
          if (currentState.status === 'success') {
            setDetailPanels((details) => ({
              ...details,
              showOptimalSolution: true,
              loading: 'optimal_solution',
            }))
            return currentState
          }

          return {
            ...currentState,
            status: 'failed',
            coaching: currentState.coaching
              ? {
                  ...currentState.coaching,
                  actionLoading: 'give_up',
                }
              : currentState.coaching,
          }
        }

        if (message.type === 'give_up_result') {
          if (currentState.status === 'success') {
            setDetailPanels((details) => ({
              ...details,
              showOptimalSolution: true,
              optimalSolution: message.result,
              loading: undefined,
            }))
            return currentState
          }

          return {
            status: 'failed',
            request: message.payload,
            coaching: currentState.coaching
              ? {
                  ...currentState.coaching,
                  giveUp: message.result,
                  actionLoading: undefined,
                }
              : {
                  ...createInitialCoachingState({
                    reason: 'failed',
                    summary: 'This attempt did not pass.',
                  }),
                  giveUp: message.result,
                },
          }
        }

        if (message.type === 'analysis_error') {
          return {
            status: 'error',
            request: message.payload,
            error: message.error,
          }
        }

        return currentState
      })
    }

    window.addEventListener('message', onWindowMessage)
    extensionRuntime.runtime.onMessage.addListener(onRuntimeMessage)

    return () => {
      window.removeEventListener('message', onWindowMessage)
      extensionRuntime.runtime.onMessage.removeListener(onRuntimeMessage)
    }
  }, [])

  const subtitle = useMemo(() => {
    if (state.status === 'success' && state.result) {
      return `${state.result.title} - ${state.result.difficulty}`
    }

    if (state.status === 'failed' && state.request) {
      return `${state.request.lang.toUpperCase()} - Question ${state.request.question_id}`
    }

    if (!state.request) {
      return 'Waiting for Run Code or Submit'
    }

    return `${state.request.lang.toUpperCase()} - Question ${state.request.question_id}`
  }, [state.request, state.result, state.status])

  const problemTitle = state.status === 'success' && state.result
    ? state.result.title
    : state.request
      ? `Question ${state.request.question_id}`
      : 'AI Analysis'

  const languageLabel = state.request?.lang?.toUpperCase() ?? 'Ready'
  const showProblemSummary = Boolean(state.request || (state.status === 'success' && state.result))

  const requestNextHint = () => {
    if (!state.request) {
      return
    }

    if (state.status === 'success' && state.result && !state.result.is_placeholder_analysis) {
      const nextHintLevel = Math.min((detailPanels.hint?.hint_level ?? 0) + 1, 3)
      void extensionRuntime.runtime.sendMessage({
        type: 'request_hint',
        payload: state.request,
        failure: {
          reason: 'failed',
          summary: 'The user requested a progressive hint after reviewing their solution.',
        },
        hintLevel: nextHintLevel,
      } satisfies RuntimeMessage)
      return
    }

    if (state.status !== 'failed' || !state.coaching) {
      return
    }

    void extensionRuntime.runtime.sendMessage({
      type: 'request_hint',
      payload: state.request,
      failure: state.coaching.failure,
      hintLevel: state.coaching.hintLevel + 1,
    } satisfies RuntimeMessage)
  }

  const requestGiveUp = () => {
    if (!state.request) {
      return
    }

    if (state.status === 'success' && state.result && !state.result.is_placeholder_analysis) {
      void extensionRuntime.runtime.sendMessage({
        type: 'request_give_up',
        payload: state.request,
        failure: {
          reason: 'failed',
          summary: 'The user requested the full optimal solution after reviewing their solution.',
        },
      } satisfies RuntimeMessage)
      return
    }

    if (state.status !== 'failed' || !state.coaching) {
      return
    }

    void extensionRuntime.runtime.sendMessage({
      type: 'request_give_up',
      payload: state.request,
      failure: state.coaching.failure,
    } satisfies RuntimeMessage)
  }

  const beginDrag = (
    event: React.PointerEvent<HTMLElement>,
    bounds: DOMRect,
    dragSize: { width: number; height: number },
  ) => {
    if (event.button !== 0) {
      return
    }

    event.preventDefault()
    event.stopPropagation()
    dragMovedRef.current = false
    setDragState({
      pointerId: event.pointerId,
      offsetX: event.clientX - bounds.left,
      offsetY: event.clientY - bounds.top,
      startX: event.clientX,
      startY: event.clientY,
      width: dragSize.width,
      height: dragSize.height,
    })
  }

  const floatingStyle = {
    left: `${position.x}px`,
    top: `${position.y}px`,
    right: 'auto',
  }

  if (panelMode === 'closed') {
    return (
      <div
        className="lcai-launcher"
        style={floatingStyle}
        onPointerDown={(event) => {
          const target = event.target as HTMLElement
          if (target.closest('button')) {
            return
          }

          beginDrag(event, event.currentTarget.getBoundingClientRect(), {
            width: FLOATING_PILL_WIDTH,
            height: FLOATING_PILL_HEIGHT,
          })
        }}
      >
        <span className="lcai-floating-grip">
          <span className="lcai-floating-dot" />
          AI Analysis
        </span>
        <button className="lcai-floating-open" type="button" onClick={() => setPanelMode('open')}>
          Open
        </button>
      </div>
    )
  }

  if (panelMode === 'minimized') {
    return (
      <div
        className="lcai-minimized"
        style={floatingStyle}
        onPointerDown={(event) => {
          const target = event.target as HTMLElement
          if (target.closest('button')) {
            return
          }

          beginDrag(event, event.currentTarget.getBoundingClientRect(), {
            width: FLOATING_PILL_WIDTH,
            height: FLOATING_PILL_HEIGHT,
          })
        }}
      >
        <span className="lcai-floating-grip">
          <span className="lcai-floating-dot" />
          {subtitle}
        </span>
        <button className="lcai-floating-open" type="button" onClick={() => setPanelMode('open')}>
          Open
        </button>
        <button className="lcai-icon-button" type="button" onClick={() => setPanelMode('closed')} aria-label="Close AI Analysis">
          x
        </button>
      </div>
    )
  }

  return (
    <aside
      ref={panelRef}
      className={`lcai-panel ${isDragging ? 'lcai-dragging' : ''}`}
      style={floatingStyle}
    >
      <div className="lcai-header">
        <div className="lcai-header-copy">
          <h2 className="lcai-title">AI Analysis</h2>
          <p className="lcai-subtitle">Review your latest run</p>
        </div>
        <div className="lcai-header-tools">
          <button
            className="lcai-drag-handle"
            type="button"
            onPointerDown={(event) =>
              beginDrag(
                event,
                (event.currentTarget.parentElement!.parentElement as HTMLElement).getBoundingClientRect(),
                {
                  width: panelRef.current?.offsetWidth ?? PANEL_WIDTH,
                  height: panelRef.current?.offsetHeight ?? PANEL_MIN_HEIGHT,
                },
              )
            }
          >
            <span className="lcai-drag-dots" />
            Move
          </button>
          <div className="lcai-header-actions">
          <button className="lcai-icon-button" type="button" onClick={() => setPanelMode('minimized')} aria-label="Minimize AI Analysis">
            -
          </button>
          <button className="lcai-icon-button" type="button" onClick={() => setPanelMode('closed')} aria-label="Close AI Analysis">
            x
          </button>
          </div>
        </div>
      </div>
      {showProblemSummary ? (
        <div className="lcai-topbar">
          <div className="lcai-problem-head">
            <div>
              <h3 className="lcai-problem-name">{problemTitle}</h3>
              <p className="lcai-subtitle">{subtitle}</p>
            </div>
          </div>
          <div className="lcai-meta-row">
            <span className="lcai-meta-pill"><strong>Language</strong>{languageLabel}</span>
            {state.status === 'success' && state.result ? (
              <>
                <span className="lcai-meta-pill"><strong>Correctness</strong>{state.result.correctness}</span>
                <span className="lcai-meta-pill">
                  <strong>Optimality</strong>
                  {state.result.optimal === null ? 'N/A' : state.result.optimal ? 'Optimal' : 'Suboptimal'}
                </span>
              </>
            ) : null}
            {state.status === 'failed' && state.coaching ? (
              <span className="lcai-meta-pill"><strong>Status</strong>Try again</span>
            ) : null}
          </div>
        </div>
      ) : null}
      <div className="lcai-body">
        {state.status === 'idle' ? <p className="lcai-empty">Run your code to start an analysis.</p> : null}

        {state.status === 'loading' ? (
          <div className="lcai-card">
            <span className="lcai-chip">Analyzing...</span>
          </div>
        ) : null}

        {state.status === 'error' ? (
          <div className="lcai-card">
            <span className="lcai-chip warn">{state.error ?? 'Analysis unavailable.'}</span>
          </div>
        ) : null}

        {state.status === 'failed' && state.coaching ? (
          <>
            <section className="lcai-card">
              <h3 className="lcai-section-title">Try Again</h3>
              <span className="lcai-chip warn">{state.coaching.failure.reason.replaceAll('_', ' ')}</span>
              <p className="lcai-value" style={{ marginTop: '10px' }}>
                {state.coaching.failure.summary}
              </p>
              {state.coaching.failure.details ? (
                <p className="lcai-value lcai-muted" style={{ marginTop: '10px' }}>
                  {state.coaching.failure.details}
                </p>
              ) : null}
              <div className="lcai-actions">
                <button
                  className="lcai-button"
                  type="button"
                  disabled={
                    state.coaching.actionLoading === 'hint' ||
                    state.coaching.hintLevel >= state.coaching.maxHintLevel
                  }
                  onClick={requestNextHint}
                >
                  {state.coaching.hintLevel === 0 ? 'Show Hint' : `Show Hint ${state.coaching.hintLevel + 1}`}
                </button>
                <button
                  className="lcai-button secondary"
                  type="button"
                  disabled={state.coaching.actionLoading === 'give_up'}
                  onClick={requestGiveUp}
                >
                  I Give Up
                </button>
              </div>
            </section>

            {state.coaching.encouragement ? (
              <section className="lcai-card">
                <h3 className="lcai-section-title">Coach Note</h3>
                <p className="lcai-value">{state.coaching.encouragement}</p>
              </section>
            ) : null}

            {state.coaching.hints.length > 0 ? (
              <section className="lcai-card">
                <h3 className="lcai-section-title">Progressive Hints</h3>
                <ol className="lcai-list">
                  {state.coaching.hints.map((hint, index) => (
                    <li key={`${index}-${hint}`}>
                      <strong>Hint {index + 1}:</strong> {hint}
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}

            {state.coaching.giveUp ? (
              <>
                <section className="lcai-card">
                  <h3 className="lcai-section-title">Reference Solution</h3>
                  <div className="lcai-grid">
                    <div className="lcai-grid-item">
                      <span className="lcai-label">User Pattern</span>
                      <p className="lcai-value">{state.coaching.giveUp.user_pattern}</p>
                    </div>
                    <div className="lcai-grid-item">
                      <span className="lcai-label">Optimal Pattern</span>
                      <p className="lcai-value">{state.coaching.giveUp.optimal_pattern}</p>
                    </div>
                    <div className="lcai-grid-item">
                      <span className="lcai-label">Time Complexity</span>
                      {renderComplexityValue(state.coaching.giveUp.time_complexity)}
                    </div>
                    <div className="lcai-grid-item">
                      <span className="lcai-label">Space Complexity</span>
                      {renderComplexityValue(state.coaching.giveUp.space_complexity)}
                    </div>
                  </div>
                </section>

                <section className="lcai-card">
                  <h3 className="lcai-section-title">Key Steps</h3>
                  <ol className="lcai-list">
                    {state.coaching.giveUp.key_steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </section>

                <section className="lcai-card">
                  <h3 className="lcai-section-title">Solution Explanation</h3>
                  <p className="lcai-value lcai-muted">{state.coaching.giveUp.solution_explanation}</p>
                </section>

                <section className="lcai-card">
                  <h3 className="lcai-section-title">Reference Code</h3>
                  <pre className="lcai-code">{state.coaching.giveUp.solution_code}</pre>
                </section>
              </>
            ) : null}
          </>
        ) : null}

        {state.status === 'success' && state.result ? (
          <>
            <section className="lcai-card">
              <div className="lcai-summary-lead">
                <div className="lcai-summary-title">
                  <h3 className="lcai-section-title" style={{ margin: 0 }}>Your Solution</h3>
                  <span className="lcai-summary-caption">Measured from the code you just ran</span>
                </div>
                {renderOptimality(state.result.optimal)}
              </div>
              <div className="lcai-split-grid" style={{ marginTop: '12px' }}>
                <div className="lcai-stat-card">
                  <p className="lcai-stat-title">Pattern Used</p>
                  <p className="lcai-stat-value">{state.result.user_pattern}</p>
                </div>
                <div className="lcai-stat-card">
                  <p className="lcai-stat-title">Correctness</p>
                  <p className="lcai-stat-value">{state.result.correctness}</p>
                </div>
                <div className="lcai-stat-card">
                  <p className="lcai-stat-title">Time Complexity</p>
                  {renderComplexityValue(state.result.time_complexity)}
                </div>
                <div className="lcai-stat-card">
                  <p className="lcai-stat-title">Space Complexity</p>
                  {renderComplexityValue(state.result.space_complexity)}
                </div>
                <div className="lcai-stat-card">
                  <p className="lcai-stat-title">Optimality</p>
                  {renderOptimality(state.result.optimal)}
                </div>
                <div className="lcai-stat-card">
                  <p className="lcai-stat-title">Confidence</p>
                  <p className="lcai-stat-value">
                    {state.result.is_placeholder_analysis ? 'N/A' : `${Math.round(state.result.confidence * 100)}%`}
                  </p>
                </div>
              </div>
            </section>

            {!state.result.is_placeholder_analysis ? (
              <>
                <section className="lcai-card">
                  <h3 className="lcai-section-title">Compare</h3>
                  <p className="lcai-card-subtitle">
                    {state.result.user_pattern === state.result.optimal_pattern
                      ? 'Your current approach matches the expected optimal pattern.'
                      : 'Your current approach works, but it differs from the usual optimal interview pattern.'}
                  </p>
                  <div className="lcai-split-grid" style={{ marginTop: '12px' }}>
                    <div className="lcai-stat-card">
                      <p className="lcai-stat-title">Your Pattern</p>
                      <p className="lcai-stat-value">{state.result.user_pattern}</p>
                    </div>
                    <div className="lcai-stat-card">
                      <p className="lcai-stat-title">Optimal Pattern</p>
                      <p className="lcai-stat-value">{state.result.optimal_pattern}</p>
                    </div>
                  </div>
                </section>

                <section className="lcai-card">
                  <h3 className="lcai-section-title">Actions</h3>
                  <div className="lcai-action-grid">
                    <button
                      className="lcai-action-tile"
                      type="button"
                      disabled={detailPanels.loading === 'hint' || detailPanels.hint?.hint_level === 3}
                      onClick={requestNextHint}
                    >
                      <span className="lcai-action-title">
                        {detailPanels.loading === 'hint' ? 'Loading Hint...' : 'Show Hint'}
                      </span>
                      <span className="lcai-action-copy">Get a progressive nudge without revealing the full idea.</span>
                    </button>
                    <button
                      className="lcai-action-tile"
                      type="button"
                      onClick={() => setDetailPanels((details) => ({ ...details, showExplanation: !details.showExplanation }))}
                    >
                      <span className="lcai-action-title">Show Explanation</span>
                      <span className="lcai-action-copy">Open the reasoning behind the detected pattern and tradeoffs.</span>
                    </button>
                    <button
                      className="lcai-action-tile"
                      type="button"
                      disabled={detailPanels.loading === 'optimal_solution'}
                      onClick={requestGiveUp}
                    >
                      <span className="lcai-action-title">
                        {detailPanels.loading === 'optimal_solution' ? 'Loading Solution...' : 'Show Optimal Solution'}
                      </span>
                      <span className="lcai-action-copy">Reveal a full reference implementation only when you need it.</span>
                    </button>
                    <button
                      className="lcai-action-tile"
                      type="button"
                      onClick={() =>
                        setDetailPanels((details) => ({
                          ...details,
                          showPatternBreakdown: !details.showPatternBreakdown,
                        }))
                      }
                    >
                      <span className="lcai-action-title">Show Pattern Breakdown</span>
                      <span className="lcai-action-copy">See the key insight, alternative approach, and practice direction.</span>
                    </button>
                  </div>
                </section>

                <section className="lcai-card">
                  <h3 className="lcai-section-title">Practice</h3>
                  <div className="lcai-split-grid">
                    <div className="lcai-section-band">
                      <p className="lcai-card-subtitle">Based on your current approach</p>
                      {renderRecommendations(state.result.recommended_problems_user_pattern)}
                    </div>
                    <div className="lcai-section-band">
                      <p className="lcai-card-subtitle">Based on the optimal approach</p>
                      {renderRecommendations(state.result.recommended_problems_optimal_pattern)}
                    </div>
                  </div>
                </section>
              </>
            ) : null}

            {detailPanels.showHint && detailPanels.hint ? (
              <section className="lcai-card">
                <h3 className="lcai-section-title">Hint {detailPanels.hint.hint_level}</h3>
                <p className="lcai-value">{detailPanels.hint.hint}</p>
                <p className="lcai-value lcai-muted" style={{ marginTop: '10px' }}>
                  {detailPanels.hint.encouragement}
                </p>
              </section>
            ) : null}

            {detailPanels.showExplanation ? (
              <section className="lcai-card">
                <h3 className="lcai-section-title">Explanation</h3>
                <p className="lcai-value lcai-muted">{state.result.explanation}</p>
              </section>
            ) : null}

            {detailPanels.showOptimalSolution && detailPanels.optimalSolution ? (
              <>
                <section className="lcai-card">
                  <h3 className="lcai-section-title">Optimal Solution</h3>
                  <div className="lcai-grid">
                    <div className="lcai-grid-item">
                      <span className="lcai-label">Optimal Pattern</span>
                      <p className="lcai-value">{detailPanels.optimalSolution.optimal_pattern}</p>
                    </div>
                    <div className="lcai-grid-item">
                      <span className="lcai-label">Time Complexity</span>
                      {renderComplexityValue(detailPanels.optimalSolution.time_complexity)}
                    </div>
                    <div className="lcai-grid-item">
                      <span className="lcai-label">Space Complexity</span>
                      {renderComplexityValue(detailPanels.optimalSolution.space_complexity)}
                    </div>
                  </div>
                </section>
                <section className="lcai-card">
                  <h3 className="lcai-section-title">Reference Code</h3>
                  <pre className="lcai-code">{detailPanels.optimalSolution.solution_code}</pre>
                </section>
              </>
            ) : null}

            {detailPanels.showPatternBreakdown ? (
              <>
                <section className="lcai-card">
                  <h3 className="lcai-section-title">Pattern Breakdown</h3>
                  <div className="lcai-row">
                    <span className="lcai-muted">User Pattern</span>
                    <span className="lcai-value">{state.result.user_pattern}</span>
                  </div>
                  <div className="lcai-row">
                    <span className="lcai-muted">Optimal Pattern</span>
                    <span className="lcai-value">{state.result.optimal_pattern}</span>
                  </div>
                  <div className="lcai-row">
                    <span className="lcai-muted">Key Insight</span>
                    <span className="lcai-value">{state.result.key_insight}</span>
                  </div>
                  <div className="lcai-row">
                    <span className="lcai-muted">Alternative</span>
                    <span className="lcai-value">{state.result.alternative_approach}</span>
                  </div>
                </section>

              </>
            ) : null}

            <section className="lcai-card">
              <h3 className="lcai-section-title">Pattern Progress</h3>
              <div className="lcai-kv">
                <span className="lcai-muted">Total Solved</span>
                <span className="lcai-value">{state.result.analytics.total_solved}</span>
              </div>
              <span className="lcai-label">Top Patterns Used</span>
              {renderProgressRows(state.result.analytics.pattern_usage)}
              <span className="lcai-label" style={{ marginTop: '14px' }}>Top Optimal Patterns</span>
              {renderProgressRows(state.result.analytics.optimal_pattern_distribution)}
            </section>

            {!state.result.is_placeholder_analysis ? (
              <>
                <section className="lcai-card">
                  <h3 className="lcai-section-title">Most Missed Optimal Patterns</h3>
                  {renderPatternCountList(state.result.analytics.most_missed_optimal_patterns)}
                </section>

                <section className="lcai-card">
                  <h3 className="lcai-section-title">Learning Insights</h3>
                  {state.result.analytics.learning_insights.length > 0 ? (
                    <ul className="lcai-list">
                      {state.result.analytics.learning_insights.map((insight) => (
                        <li key={insight}>{insight}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="lcai-empty">More runs will unlock pattern insights.</p>
                  )}
                </section>
              </>
            ) : null}
          </>
        ) : null}
      </div>
    </aside>
  )
}

injectPageBridge()

const shadowRoot = createHost()
const appRoot = document.createElement('div')
shadowRoot.appendChild(appRoot)
createRoot(appRoot).render(<App />)
