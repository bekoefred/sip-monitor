# SIP Dashboard Deployment Guide

## Overview
This guide explains how to deploy and configure your SIP Dashboard to monitor real SIP trunks in a production environment.

## Architecture

```
┌─────────────────────┐
│  Voice Server       │
│  23.239.24.12       │ ──┐
└─────────────────────┘   │
                          │  SIP Traffic
┌─────────────────────┐   │
│  Twilio SIP Trunk   │ ──┤
│  (termination.twilio│   │
│   .com)             │   │
└─────────────────────┘   │
                          ▼
                    ┌─────────────────────┐
                    │  SIP Dashboard      │
                    │  172.105.154.225    │
                    │                     │
                    │  - Backend (3001)   │
                    │  - Frontend (80/443)│
                    └─────────────────────┘
```

## Current Implementation (Simulator)

The current dashboard uses a **simulator** (`simulator.js`) that generates random metrics for demonstration. This needs to be replaced with real SIP monitoring.

## Production Deployment Options

### Option 1: SIP OPTIONS Ping Monitor (Recommended for Basic Monitoring)

This approach sends SIP OPTIONS requests to check trunk availability and measure latency.

**Pros:**
- Simple to implement
- Low resource usage
- Works with most SIP providers
- Measures basic connectivity and latency

**Cons:**
- Doesn't capture actual call metrics
- Limited to availability monitoring

### Option 2: SIP Proxy/B2BUA Integration (Advanced)

Integrate with your existing SIP infrastructure (FreeSWITCH, Asterisk, Kamailio, etc.) to capture real call metrics.

**Pros:**
- Real call metrics (active calls, call quality, etc.)
- Detailed CDR data
- Accurate monitoring

**Cons:**
- Requires integration with your SIP server
- More complex setup

### Option 3: Network Packet Capture (Passive Monitoring)

Use packet capture to monitor SIP traffic without active probing.

**Pros:**
- Non-intrusive
- Captures real traffic patterns
- Detailed protocol analysis

**Cons:**
- Requires network access
- Higher resource usage
- Complex parsing

## Recommended Setup for Your Environment

Based on your setup:
- **Voice Server**: 23.239.24.12
- **Twilio SIP Trunk**: termination.twilio.com (or your specific endpoint)
- **Dashboard Host**: 172.105.154.225

### Step 1: Install Required Dependencies

```bash
cd /path/to/sip_dashboard
npm install sip node-sip ping
```

### Step 2: Replace Simulator with Real Monitor

I'll create a `sipMonitor.js` file that uses SIP OPTIONS to monitor your trunks.

### Step 3: Configure Your Trunks

Add your trunks to `trunks.json`:

```json
[
  {
    "id": "trunk_voice_server",
    "name": "Voice Server",
    "provider": "Internal",
    "ip": "23.239.24.12",
    "port": "5060",
    "status": "Unknown"
  },
  {
    "id": "trunk_twilio",
    "name": "Twilio SIP Trunk",
    "provider": "Twilio",
    "ip": "termination.twilio.com",
    "port": "5060",
    "status": "Unknown"
  }
]
```

### Step 4: Environment Configuration

Create a `.env` file:

```env
# Server Configuration
PORT=3001
NODE_ENV=production

# Frontend URL (for CORS)
FRONTEND_URL=http://172.105.154.225

# Monitoring Interval (milliseconds)
MONITOR_INTERVAL=5000

# SIP Configuration
SIP_USER_AGENT=SIP-Dashboard-Monitor
```

### Step 5: Production Deployment

#### Using PM2 (Recommended)

```bash
# Install PM2
npm install -g pm2

# Start backend
pm2 start server.js --name sip-dashboard-backend

# Build frontend
cd client
npm run build

# Serve frontend with nginx or serve
npm install -g serve
pm2 start "serve -s dist -l 80" --name sip-dashboard-frontend

# Save PM2 configuration
pm2 save
pm2 startup
```

#### Using Docker

```bash
# Build and run with Docker Compose
docker-compose up -d
```

### Step 6: Nginx Configuration (Optional)

If you want to serve both frontend and backend through nginx:

```nginx
server {
    listen 80;
    server_name 172.105.154.225;

    # Frontend
    location / {
        root /path/to/sip_dashboard/client/dist;
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # WebSocket
    location /socket.io {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
    }
}
```

## Monitoring Methods Explained

### Method 1: SIP OPTIONS Ping

The `sipMonitor.js` I'm creating will:
1. Send SIP OPTIONS requests to each trunk every 5 seconds
2. Measure response time (latency)
3. Determine status (Up/Down/Lag based on response)
4. Emit updates via WebSocket to the dashboard

### Method 2: Integration with FreeSWITCH/Asterisk

If you're using FreeSWITCH or Asterisk, you can query their APIs:

**FreeSWITCH ESL:**
```javascript
// Connect to FreeSWITCH Event Socket
// Query: sofia status profile external
// Parse active calls and trunk status
```

**Asterisk AMI:**
```javascript
// Connect to Asterisk Manager Interface
// Query: sip show peers
// Parse trunk status and call counts
```

## Security Considerations

1. **Firewall Rules**: Ensure 172.105.154.225 can reach 23.239.24.12:5060
2. **Authentication**: Add authentication to your dashboard
3. **HTTPS**: Use SSL/TLS for production (Let's Encrypt)
4. **Rate Limiting**: Prevent abuse of the API
5. **Network Isolation**: Consider VPN for sensitive monitoring

## Troubleshooting

### Trunk Shows as "Down" but is Working
- Check firewall rules
- Verify SIP OPTIONS is allowed by provider
- Check if provider requires authentication

### High Latency Readings
- Network congestion
- Geographic distance
- Provider throttling

### No Metrics Updating
- Check WebSocket connection in browser console
- Verify backend is running: `pm2 status`
- Check logs: `pm2 logs sip-dashboard-backend`

## Next Steps

1. I'll create the `sipMonitor.js` file with real SIP monitoring
2. Update `server.js` to use the real monitor instead of simulator
3. Add configuration for your specific environment
4. Create deployment scripts

Would you like me to proceed with creating the real SIP monitor implementation?
