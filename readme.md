# <img src="screenshots/icon.png" alt="Icon" width="50" /> Navidrome Wrapped 

A beautiful, Spotify Wrapped-inspired web application that generates comprehensive listening statistics from your Navidrome music server. Visualize your all-time music habits with interactive charts, top lists, and shareable summaries.

🔗 [Live Site](https://mdeik.github.io/Navidrome-Wrapped/)



<img src="screenshots/login.png" alt="Login Screenshot" width="400" />

*Connect to your Navidrome server to get started*

## ✨ Features

- **Comprehensive Analytics**: Track listening time, top artists, albums, songs, and genres
- **Interactive Visualizations**: Beautiful charts showing your music distribution across genres and decades
- **Diversity Scoring**: Measure how varied your listening habits are
- **Rating Analysis**: See how you rate music and discover patterns
- **Shareable Cards**: Generate beautiful 9:16 share cards of your stats
- **Privacy-First**: Everything runs locally in your browser
- **Demo Mode**: Try it out with sample data before connecting your server

<img src="screenshots/wrapped.png" alt="Wrapped Screenshot" width="400" />

*Interactive slideshow presentation of your music stats*

## 🔧 Technical Implementation

### Architecture
- **Pure Client-Side**: No backend server required - runs entirely in the browser
- **Responsive Design**: Mobile-first CSS with custom design tokens and fluid typography
- **Modern JavaScript**: ES6+ classes with modular architecture
- **Local Storage**: Caches your results for 90 days for quick revisits

### API Integration
The app connects directly to your Navidrome server using the Subsonic API:
- Secure authentication via token-based API calls
- Progressive data loading with real-time progress updates
- Efficient pagination for large music libraries
- Error handling for connection issues

### Privacy & Security
- **Local Processing**: All data processing happens in your browser
- **No Data Storage**: Credentials are never stored or transmitted to external servers
- **Direct API Calls**: Communication only with your specified Navidrome instance
- **Transparent Code**: Open-source implementation you can audit

## 🚀 Quick Start

1. **Clone or Download** the project files
2. **Open `index.html`** in a modern web browser
3. **Enter your Navidrome server details**:
   - Server URL (include http:// or https://)
   - Username
   - Password
4. **Click "Generate All-Time Wrapped"** and watch your stats come to life!

*Or try the **demo mode** to see sample data without connecting to a server*

## 🐳 Docker & Kubernetes

Pre-built multi-arch container images (`linux/amd64`, `linux/arm64`) are published to GitHub Container Registry (`ghcr.io/bencegyurus/navidrome-wrapped`) and scanned with Trivy before publishing. The container runs unprivileged (`UID 101`) on port `8080` and works with a read-only root filesystem.

### Docker

```bash
docker run -d --name navidrome-wrapped \
  -p 8080:8080 \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=16m \
  --tmpfs /var/cache/nginx:rw,noexec,nosuid,size=32m \
  --cap-drop=ALL \
  --security-opt=no-new-privileges:true \
  ghcr.io/bencegyurus/navidrome-wrapped:latest
```

Or using Docker Compose:

```bash
docker compose up -d
```

Then open `http://localhost:8080`.

### Kubernetes

Deploy directly using the manifests in [`k8s/`](k8s/):

```bash
kubectl apply -f k8s/
kubectl port-forward svc/navidrome-wrapped 8080:80
```

Optional Ingress and strict zero-egress NetworkPolicy templates are available in [`k8s/examples/`](k8s/examples/).

### Releases & Security

- Pushes to `main` and weekly scheduled runs build, Trivy-scan (CVE & misconfiguration gate), and publish `:latest` to GHCR with SLSA build provenance.
- Version tags (`v*.*.*`) also publish a GitHub Release with static bundle tarballs, version-pinned Kubernetes manifests, CycloneDX/SPDX SBOMs, and `SHA256SUMS.txt`.

## 🛠 Skills Demonstrated

This project showcases modern web development practices including:
- **Frontend Architecture**: Modular JavaScript with class-based components
- **API Design**: Clean abstraction layer for Navidrome Subsonic API
- **UI/UX Design**: Responsive layouts with CSS custom properties and design tokens
- **Data Visualization**: Interactive charts and progress indicators
- **Performance**: Efficient data handling and lazy loading techniques
- **Security**: Client-side encryption and secure API communication

## 📊 Sample Data Sections

- **Welcome Overview**: Library size and basic stats
- **Listening Time**: Genre and decade breakdowns with interactive charts
- **Top Artists/Albums/Songs**: Ranked lists with play counts and progress bars
- **Diversity Analysis**: How evenly you listen across artists
- **Rating Habits**: Distribution of your song ratings
- **Audio Quality**: Bitrate and format analysis for audiophiles
- **Summary**: Key highlights and shareable moments

<img src="screenshots/charts.png" alt="Chart Screenshot" width="400" />

*Interactive genre and decade distribution charts*

## 🔒 Privacy Notice

Your privacy is respected:
- Credentials are used only to generate an API token for your session
- All music data processing occurs locally in your browser
- No information is sent to any server except your Navidrome instance
- You can verify this by reviewing the open-source code
