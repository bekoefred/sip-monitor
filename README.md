# 📊 SIP Dashboard

A real-time SIP trunk monitoring dashboard with WebSocket updates, built with React and Node.js. Monitor your SIP infrastructure with beautiful visualizations and live status updates.

![SIP Dashboard](https://img.shields.io/badge/SIP-Monitoring-blue)
![Node.js](https://img.shields.io/badge/Node.js-18+-green)
![React](https://img.shields.io/badge/React-19-blue)
![License](https://img.shields.io/badge/license-MIT-green)

## ✨ Features

- 🔴 **Real-time Status Monitoring** - Live SIP trunk status (Up/Down/Lag)
- 📈 **Latency Tracking** - Monitor response times and network performance
- 📞 **Active Call Metrics** - Track concurrent calls per trunk
- 🎨 **Modern UI** - Beautiful dark theme with glassmorphism effects
- ⚡ **WebSocket Updates** - Instant updates without page refresh
- 🔧 **Dual Monitoring Modes** - Simulator for testing, real SIP OPTIONS for production
- 📱 **Responsive Design** - Works on desktop, tablet, and mobile

## 🎯 Use Cases

- Monitor SIP trunks from providers (Twilio, Bandwidth, etc.)
- Track internal voice server availability
- Monitor FreeSWITCH/Asterisk trunk status
- Real-time SIP infrastructure health dashboard
- Network latency monitoring for VoIP systems

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ 
- npm or yarn
- Network access to SIP endpoints (for real monitoring)

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/yourusername/sip-dashboard.git
cd sip-dashboard
```

2. **Install backend dependencies**
```bash
npm install
```

3. **Install frontend dependencies**
```bash
cd client
npm install
cd ..
```

4. **Configure environment**
```bash
cp .env.example .env
```

Edit `.env` to set your monitoring mode:
```env
MONITOR_MODE=simulator  # Use 'real' for production
PORT=3001
```

5. **Start the application**

**Backend:**
```bash
npm run dev
```

**Frontend (in a new terminal):**
```bash
cd client
npm run dev
```

6. **Open your browser**
```
http://localhost:5173
```

## 📋 Configuration

### Adding SIP Trunks

Edit `trunks.json`:

```json
[
  {
    "id": "trunk_1",
    "name": "Twilio US East",
    "provider": "Twilio",
    "ip": "termination.twilio.com",
    "port": "5060",
    "status": "Unknown"
  },
  {
    "id": "trunk_2",
    "name": "Voice Server",
    "provider": "Internal",
    "ip": "192.168.1.100",
    "port": "5060",
    "status": "Unknown"
  }
]
```

### Monitoring Modes

#### Simulator Mode (Default)
Perfect for testing and development:
```env
MONITOR_MODE=simulator
```
- Generates random metrics
- No network requirements
- Great for UI testing

#### Real Mode (Production)
Monitors actual SIP trunks:
```env
MONITOR_MODE=real
MONITOR_INTERVAL=5000    # Check every 5 seconds
MONITOR_TIMEOUT=3000     # 3 second timeout
```
- Sends SIP OPTIONS requests
- Measures real latency
- Requires UDP port 5060 access

## 🏗️ Architecture

```
┌─────────────────────┐
│   React Frontend    │
│   (Vite + Tailwind) │
│   Port: 5173        │
└──────────┬──────────┘
           │ WebSocket
           │
┌──────────▼──────────┐
│   Node.js Backend   │
│   (Express + WS)    │
│   Port: 3001        │
└──────────┬──────────┘
           │
    ┌──────┴──────┐
    │             │
┌───▼────┐  ┌────▼─────┐
│Simulator│  │SIP Monitor│
│  Mode   │  │   Mode    │
└─────────┘  └────┬─────┘
                  │
           ┌──────▼──────┐
           │ SIP OPTIONS │
           │   Requests  │
           └──────┬──────┘
                  │
        ┌─────────▼─────────┐
        │   SIP Trunks      │
        │ (Twilio, etc.)    │
        └───────────────────┘
```

## 📊 How It Works

### Real SIP Monitoring

1. **SIP OPTIONS Ping**: Sends periodic SIP OPTIONS requests to each trunk
2. **Latency Measurement**: Tracks response time from request to reply
3. **Status Determination**:
   - 🟢 **Up**: Response < 150ms
   - 🟡 **Lag**: Response > 150ms
   - 🔴 **Down**: No response or timeout
4. **WebSocket Broadcast**: Updates pushed to all connected clients in real-time

### Example SIP OPTIONS Request
```
OPTIONS sip:trunk.example.com:5060 SIP/2.0
Via: SIP/2.0/UDP 192.168.1.1:5060;branch=z9hG4bK-abc123
Max-Forwards: 70
To: <sip:trunk.example.com:5060>
From: <sip:monitor@dashboard>;tag=xyz789
Call-ID: 1234567890@dashboard
CSeq: 1 OPTIONS
User-Agent: SIP-Dashboard-Monitor/1.0
Content-Length: 0
```

## 🚢 Production Deployment

See [PRODUCTION_SETUP.md](PRODUCTION_SETUP.md) for detailed deployment instructions.

### Quick Deploy with PM2

```bash
# Install PM2
npm install -g pm2

# Start backend
pm2 start server.js --name sip-dashboard

# Build and serve frontend
cd client
npm run build
pm2 start "npx serve -s dist -l 80" --name sip-frontend

# Save configuration
pm2 save
pm2 startup
```

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `MONITOR_MODE` | `simulator` | Monitoring mode: `simulator` or `real` |
| `PORT` | `3001` | Backend server port |
| `MONITOR_INTERVAL` | `5000` | Check interval in milliseconds |
| `MONITOR_TIMEOUT` | `3000` | SIP OPTIONS timeout in milliseconds |
| `SIP_USER_AGENT` | `SIP-Dashboard-Monitor/1.0` | User-Agent header for SIP requests |

## 🛠️ Tech Stack

### Frontend
- **React 19** - UI framework
- **Vite** - Build tool and dev server
- **Tailwind CSS v4** - Styling
- **Socket.io Client** - WebSocket communication
- **Lucide React** - Icons

### Backend
- **Node.js** - Runtime
- **Express** - Web framework
- **Socket.io** - WebSocket server
- **dgram** - UDP socket for SIP communication

## 📖 Documentation

- [Production Setup Guide](PRODUCTION_SETUP.md) - Deployment instructions
- [Deployment Guide](DEPLOYMENT_GUIDE.md) - Advanced deployment options
- [Environment Configuration](.env.example) - Configuration template

## 🔧 Development

### Project Structure

```
sip-dashboard/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── App.jsx        # Main app component
│   │   └── index.css      # Tailwind styles
│   └── package.json
├── server.js              # Express backend
├── sipMonitor.js          # Real SIP monitoring
├── simulator.js           # Test data simulator
├── trunks.json           # Trunk configuration
└── package.json
```

### Available Scripts

**Backend:**
- `npm run dev` - Start development server with nodemon

**Frontend:**
- `npm run dev` - Start Vite dev server
- `npm run build` - Build for production
- `npm run preview` - Preview production build

## 🐛 Troubleshooting

### Trunk Shows "Down" But Is Working

**Possible causes:**
- Firewall blocking UDP port 5060
- SIP provider doesn't respond to OPTIONS
- Network timeout too short

**Solutions:**
```bash
# Test UDP connectivity
nc -u trunk.example.com 5060

# Increase timeout
MONITOR_TIMEOUT=5000
```

### WebSocket Connection Failed

**Check:**
1. Backend is running on port 3001
2. CORS settings in `server.js`
3. Firewall allows WebSocket connections

### DNS Resolution Fails

**Solution:** Use IP addresses instead of hostnames in `trunks.json`

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Built with modern web technologies
- Inspired by the need for simple SIP monitoring
- Community feedback and contributions

## 📧 Support

For issues and questions:
- Open an issue on GitHub
- Check the [troubleshooting guide](PRODUCTION_SETUP.md#-troubleshooting)
- Review the [documentation](DEPLOYMENT_GUIDE.md)

---

**Made with ❤️ for the VoIP community**
