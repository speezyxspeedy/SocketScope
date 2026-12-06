# SocketScope

**Real-Time WebSocket Inspector & Debugging Platform**

SocketScope is a browser-based WebSocket debugging and inspection workspace built with React, TypeScript, Vite, and Tailwind CSS. It connects directly to `ws://` and `wss://` endpoints using the browser's native WebSocket API, giving developers real-time message streaming, JSON validation, payload inspection, lifecycle event tracing, and session performance metrics.

---

## Features

- **Connection Manager**
  - Connect and disconnect from `ws://` and `wss://` endpoints with optional comma-separated subprotocols.
  - Inline URL validation, HTTPS mixed-content warnings, live connection status, uptime timer, and clear error/close-code diagnostics.
  - Configurable automatic reconnection (retry interval and maximum attempts) plus one-click manual reconnect.
- **Resizable Three-Panel Inspector Workspace**
  - **Left Panel**: Endpoint connection bar, reconnection controls, and quick-switch saved connection profiles.
  - **Center Panel**: Real-time incoming/outgoing/system message stream and embedded event timeline with live search, direction/format filters, auto-scroll, pause/resume buffering (no dropped frames while paused), and quick export.
  - **Right Panel**: Split Message Composer and Payload Inspector.
  - Collapsible and drag-resizable side panels on desktop; responsive pane switcher on smaller viewports.
- **Message Composer**
  - Compose formatted JSON or plain text messages with line numbers, Tab indentation, real-time JSON syntax validation, prettify/minify actions, and `Ctrl+Enter` / `Cmd+Enter` send shortcut.
  - Reusable message templates (create, load, and delete custom templates) and one-click copy/resend from any previous frame.
  - Prevents sending while disconnected.
- **Payload Inspector**
  - Syntax-highlighted Pretty JSON view, Raw wire view, and frame Details (ISO timestamp, UTF-8 byte size, format, endpoint, and measured RTT when available).
  - Graceful fallback when inspecting non-JSON or malformed JSON payloads.
- **Event Timeline**
  - Chronological log of connection handshakes, close codes, sent/received frames, errors, reconnection attempts, and ping measurements, with search, type filtering, and JSON export.
- **Performance Monitor**
  - Live connection uptime, incoming/outgoing message counts, total UTF-8 data transferred, average message size, per-second frame throughput chart, and application-level Ping/Pong round-trip latency (`performance.now()`).
  - Strictly distinguishes measured values from calculated values and never fabricates metrics.
- **Persistent Message History & Export**
  - Persists real connection history locally in `localStorage` with configurable retention caps.
  - Search by payload or endpoint, filter by direction/format/endpoint, inspect payloads, load back into the composer, and export filtered results to **JSON** or **CSV**.
- **Connection Collections**
  - Create, edit, search, load, and delete named WebSocket connection profiles with descriptions and subprotocols.
  - Includes configurable sample public echo profiles (`wss://echo.websocket.org` and `wss://ws.postman-echo.com/raw`).
- **Isolated Demo Mode**
  - Clearly labeled local sandbox that simulates realistic incoming WebSocket frames and echo/pong responses when no external WebSocket server is available.
  - Completely isolated from real connections—simulated frames are never saved into persistent real message history.
- **Dark & Light Themes**
  - Deep charcoal dark developer theme by default with a persistent Light/Dark mode toggle.

---

## Tech Stack

- **Framework**: React 19 + TypeScript
- **Build Tool**: Vite 8
- **Styling**: Tailwind CSS v4
- **Icons**: Lucide React
- **Networking**: Native Browser `WebSocket` API
- **Persistence**: `localStorage`

---

## Project Structure

```text
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── App.tsx                       # Main shell, navigation, and resizable 3-panel layout
    ├── main.tsx                      # React entry point
    ├── index.css                     # Tailwind CSS v4 config, dark variant, fonts, scrollbars
    ├── components/
    │   ├── ConnectionPanel.tsx       # Left panel: URL connect, reconnect controls, saved list
    │   ├── JsonHighlighter.tsx       # Token-based syntax highlighter for JSON payloads
    │   ├── LiveMessageStream.tsx     # Center panel: live stream, filters, pause buffer, timeline
    │   ├── RightInspectorPanel.tsx   # Right panel: message composer & payload inspector
    │   ├── Sidebar.tsx               # Collapsible sidebar navigation & mobile drawer
    │   └── TopBar.tsx                # Active connection header, status, duration, theme & demo
    ├── pages/
    │   ├── ConnectionsPage.tsx       # Full connection profiles manager
    │   ├── TimelinePage.tsx          # Full event timeline view
    │   ├── PerformancePage.tsx       # Real-time session metrics, RTT & throughput charts
    │   ├── HistoryPage.tsx           # Persistent searchable message archive & JSON/CSV export
    │   └── SettingsPage.tsx          # Theme, reconnect defaults, sample echo URL, storage tools
    ├── hooks/
    │   └── useSocketScope.ts         # Central application state & WebSocket lifecycle hook
    ├── services/
    │   └── webSocketService.ts       # Native WebSocket manager, auto-reconnect, ping RTT, demo mode
    ├── storage/
    │   └── localStore.ts             # Typed localStorage persistence layer
    ├── types/
    │   └── socket.ts                 # Shared TypeScript interfaces and domain types
    └── utils/
        └── formatters.ts             # URL/JSON validators, byte/time formatters, JSON/CSV export
```

---

## Getting Started

### Prerequisites

- Node.js 18+ (or Bun)

### Installation

```bash
npm install
```

### Run Development Server

```bash
npm run dev
```

The app runs on `http://localhost:3000`.

### Type Check

```bash
npm run lint
```

### Production Build

```bash
npm run build
```

---

## Testing & Usage Notes

- **Public Echo Testing**: Select **Public Echo Server (Sample)** (`wss://echo.websocket.org`) or **Postman Raw Echo** (`wss://ws.postman-echo.com/raw`) to test real connections immediately. You can customize the default sample echo endpoint in **Settings**.
- **Demo Mode**: If a public endpoint is unreachable or you do not have a local server running, click **Demo Mode** in the top navigation bar to test message inspection, JSON formatting, search/filtering, and Ping/Pong RTT charts using isolated simulated traffic.
- **Mixed Content (`ws://` vs `wss://`)**: When served over HTTPS, browsers block insecure `ws://` connections to non-localhost hosts. Use `wss://` for remote servers or run locally for `ws://localhost` testing.
- **Measurement Scope**: Payload sizes reflect UTF-8 payload bytes via `TextEncoder` (browsers do not expose low-level WebSocket frame headers or TLS overhead). Round-trip latency is measured strictly from application-level ping frames matched by an echo or pong response.
