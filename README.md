# Natural Events Explorer

🌐 **Live Demo:** [View on Render](https://natural-events-explorer.onrender.com)

A full-stack natural event explorer built on a MERN-style architecture (MongoDB / Mongoose, Express, React, Node.js) with a light-themed interface, interactive 3D Earth canvas, and animated 2D telemetry charts.

## Choice of Public API

Instead of common weather endpoints, this project uses NASA's **[Earth Observatory Natural Event Tracker (EONET v3)](https://eonet.gsfc.nasa.gov/docs/v3)**:
- **Events Endpoint** (`https://eonet.gsfc.nasa.gov/api/v3/events`) delivers live satellite-monitored severe storms, wildfires, active volcanoes, sea/lake icebergs, floods, and dust/haze events worldwide.
- **No API key required**: Works immediately out of the box with zero registration or credential setup.

## Features

- **Interactive 3D Earth Canvas**: Orthographic 3D sphere rendered on HTML5 `<canvas>` with simplified continental outlines, drag-to-rotate controls, smooth target focus when selecting an event, pulsing active markers, and animated storm trajectories.
- **Animated 2D Observation Chart**: Multi-point events (such as tropical cyclones or tracked icebergs) render an animated SVG path showing intensity or progression over time.
- **Responsive Grid & List Views**: Toggle seamlessly between a multi-column card grid and a tabular list across mobile and desktop viewports.
- **Category, Status & Text Filtering**: Switch between active and recently closed events, filter by category, or search by keyword.
- **Persistent Watchlist**: Bookmark events to your watchlist, stored in MongoDB (via `mongoose` when `MONGODB_URI` is provided) or automatically in `data/watchlist.json` locally.
- **Loading, Empty & Error Recovery**: Skeleton placeholders while loading, clear empty states, and Retry buttons when network requests fail.

## Project Structure

```text
├── server.ts                       # Express server, API proxy routes, and Vite middleware
├── server/
│   ├── eonetService.ts             # NASA EONET v3 fetch & geometry normalization
│   └── watchlistStore.ts           # Mongoose Watchlist model + local JSON fallback
├── src/
│   ├── App.tsx                     # Main state, filters, layout, and watchlist controls
│   ├── index.css                   # Tailwind CSS v4 typography & theme setup
│   ├── types/eonet.ts              # Shared TypeScript interfaces
│   ├── lib/
│   │   ├── worldLand.ts            # Simplified continental coordinates for 3D Earth
│   │   └── eventMeta.ts            # Category styling, icons, and coordinate formatting
│   └── components/
│       ├── EarthGlobe.tsx          # Interactive 3D orthographic rotating Earth canvas
│       ├── EventDetailPanel.tsx    # Selected event inspection + animated 2D sparkline
│       └── EventsView.tsx          # Animated responsive Grid / List view + retry states
├── .env.example                    # Optional environment variable template
├── package.json                    # Project dependencies and npm scripts
└── README.md
```

---

## Step-by-Step Setup Guide (After Downloading the ZIP)

### Step 1: Install Prerequisites
Make sure **Node.js (`v20.19+` or `v22.12+` LTS)** and **npm** are installed on your PC:
1. Download Node.js from [https://nodejs.org/](https://nodejs.org/) (choose the **LTS** version).
2. Open your terminal (Command Prompt / PowerShell on Windows, or Terminal on macOS/Linux) and verify both commands work:
   ```bash
   node -v
   npm -v
   ```
   > You should see `v20.19.0+` or `v22.12.0+` (required by Vite 8).

---

### Step 2: Extract the ZIP and Open the Correct Folder
1. Right-click the downloaded `.zip` file and **Extract All** to a folder (for example, on your Desktop or `Documents/natural-events-explorer`).
2. **Important:** Make sure you open the inner folder that directly contains `package.json`.
3. Open your terminal inside that folder (in VS Code: **File → Open Folder**, select the extracted folder, then open **Terminal → New Terminal**).
4. Confirm you are in the right folder by listing files:
   - **Windows (CMD):** `dir`
   - **macOS / Linux / PowerShell:** `ls`
   
   You must see `package.json`, `server.ts`, and `src` in the output.

---

### Step 3: Install Project Dependencies
Run the following command in the project root folder:
```bash
npm install
```
Wait for it to finish downloading packages into `node_modules/`.

> **Tip:** If you see a peer dependency error on an older npm version, run:
> ```bash
> npm install --legacy-peer-deps
> ```

---

### Step 4: Environment Setup (Optional — Skip if Not Using MongoDB)
This project works **immediately without any `.env` file or API keys**. Watchlist items are saved automatically in `data/watchlist.json`.

Only do this step if you want to connect your own **MongoDB** database (local MongoDB or MongoDB Atlas):
1. Create a `.env` file from `.env.example`:
   - **macOS / Linux / PowerShell:**
     ```bash
     cp .env.example .env
     ```
   - **Windows Command Prompt (CMD):**
     ```cmd
     copy .env.example .env
     ```
2. Open `.env` and add your MongoDB connection string:
   ```env
   MONGODB_URI="mongodb://127.0.0.1:27017/natural-events-explorer"
   ```

---

### Step 5: Start the App Locally
Run the development server (this starts **both** the Express backend and the React Vite frontend on one port):
```bash
npm run dev
```
You should see:
```text
Natural Events Explorer server listening on http://localhost:3000 (local store)
```
*(Or `(mongodb store)` if you configured `MONGODB_URI`.)*

Open your browser and visit:
```text
http://localhost:3000
```

> **Note:** Do **not** run `vite` alone, because the frontend calls `/api/events` and `/api/watchlist` on the Express server. Always start the app with `npm run dev`.

---

### Step 6: Production Build (Optional)
To create an optimized frontend build and run in production mode:
```bash
npm run build
```
Then start the server with `tsx` (works on all Node 18/20/22+ versions):
- **macOS / Linux:**
  ```bash
  NODE_ENV=production npx tsx server.ts
  ```
- **Windows PowerShell:**
  ```powershell
  $env:NODE_ENV="production"; npx tsx server.ts
  ```
- **Windows Command Prompt (CMD):**
  ```cmd
  set NODE_ENV=production && npx tsx server.ts
  ```
*(If you have Node.js `v22.6+` or `v24+`, `npm start` also runs `node server.ts` directly.)*

---

## Troubleshooting Common Local Issues

| Problem | Cause | How to Fix |
| :--- | :--- | :--- |
| **`npm error enoent Could not read package.json`** | Terminal is outside the extracted project folder (or inside a parent folder after unzipping). | `cd` into the folder that directly contains `package.json` and run `npm install` again. |
| **`SyntaxError` or `Unknown file extension ".ts"` on `npm start`** | Your local Node.js version is older than `22.6`, so `node server.ts` cannot run TypeScript directly. | Use `npm run dev` (which uses `tsx`), or `npx tsx server.ts` for production. |
| **`Error: listen EADDRINUSE: address already in use :::3000`** | Another app on your PC is already using port `3000`. | Run on another port:<br>• macOS/Linux: `PORT=3001 npm run dev`<br>• PowerShell: `$env:PORT=3001; npm run dev`<br>• CMD: `set PORT=3001 && npm run dev` |
| **Events show `"Failed to fetch NASA EONET feed"`** | No internet access or a firewall/VPN is blocking `eonet.gsfc.nasa.gov`. | Check your internet connection or disable strict VPN/proxy rules, then click **Retry Request** in the UI. |
| **MongoDB connection warning in terminal** | `MONGODB_URI` is set in `.env`, but local MongoDB service is not running. | Start your MongoDB service, or remove/empty `MONGODB_URI` in `.env` to use the built-in `data/watchlist.json` store. |
