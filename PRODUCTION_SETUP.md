# SIP Dashboard - Quick Setup Guide for Production

## 📋 Overview

Your SIP Dashboard can monitor real SIP trunks using SIP OPTIONS ping. This guide will help you deploy it to monitor:
- **Voice Server**: 23.239.24.12
- **Twilio SIP Trunk**: termination.twilio.com
- **Dashboard Host**: 172.105.154.225

## 🚀 Quick Start

### 1. Configure Your Trunks

Edit `trunks.json` with your actual SIP endpoints:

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

### 2. Create Environment Configuration

Copy the example file:
```bash
cp .env.example .env
```

Edit `.env` to enable real monitoring:
```env
# Switch to real SIP monitoring
MONITOR_MODE=real

# Server configuration
PORT=3001

# Monitoring settings
MONITOR_INTERVAL=5000    # Check every 5 seconds
MONITOR_TIMEOUT=3000     # 3 second timeout
```

### 3. Install Dependencies

```bash
npm install dotenv
```

### 4. Test Locally First

```bash
# Start backend with real monitoring
npm run dev
```

You should see: `🔍 Starting Real SIP Monitor...`

### 5. Deploy to Production (172.105.154.225)

#### Option A: Using PM2 (Recommended)

```bash
# Install PM2
npm install -g pm2

# Start backend
pm2 start server.js --name sip-dashboard

# Build frontend
cd client
npm run build

# Serve frontend
npm install -g serve
pm2 start "serve -s dist -l 80" --name sip-dashboard-frontend

# Save configuration
pm2 save
pm2 startup
```

#### Option B: Using systemd

Create `/etc/systemd/system/sip-dashboard.service`:

```ini
[Unit]
Description=SIP Dashboard Backend
After=network.target

[Service]
Type=simple
User=youruser
WorkingDirectory=/path/to/sip_dashboard
ExecStart=/usr/bin/node server.js
Restart=on-failure
Environment=NODE_ENV=production
Environment=MONITOR_MODE=real

[Install]
WantedBy=multi-user.target
```

Enable and start:
```bash
sudo systemctl enable sip-dashboard
sudo systemctl start sip-dashboard
```

## 🔧 How It Works

### Real SIP Monitoring

The `sipMonitor.js` module:

1. **Sends SIP OPTIONS** requests to each trunk every 5 seconds
2. **Measures latency** from request to response
3. **Determines status**:
   - **Up**: Response received, latency < 150ms
   - **Lag**: Response received, latency > 150ms  
   - **Down**: No response or timeout
4. **Emits updates** via WebSocket to the dashboard

### Example SIP OPTIONS Request

```
OPTIONS sip:23.239.24.12:5060 SIP/2.0
Via: SIP/2.0/UDP 172.105.154.225:5060;branch=z9hG4bK-abc123
Max-Forwards: 70
To: <sip:23.239.24.12:5060>
From: <sip:monitor@dashboard>;tag=xyz789
Call-ID: 1234567890-abc@dashboard
CSeq: 1 OPTIONS
User-Agent: SIP-Dashboard-Monitor/1.0
Content-Length: 0
```

## 🌐 Network Requirements

### Firewall Rules

Your dashboard server (172.105.154.225) needs to:

1. **Send UDP packets** to monitored trunks:
   - Destination: 23.239.24.12:5060 (UDP)
   - Destination: termination.twilio.com:5060 (UDP)

2. **Receive UDP responses** from trunks:
   - Source: 23.239.24.12:5060 (UDP)
   - Source: Twilio IPs:5060 (UDP)

### Twilio IP Addresses

Twilio uses multiple IPs. Get the current list:
```bash
nslookup termination.twilio.com
```

Or check: https://www.twilio.com/docs/sip-trunking/ip-addresses

## 📊 Monitoring Modes

### Simulator Mode (Default - Testing)
```env
MONITOR_MODE=simulator
```
- Generates fake data
- Good for testing the dashboard UI
- No network requirements

### Real Mode (Production)
```env
MONITOR_MODE=real
```
- Sends actual SIP OPTIONS requests
- Measures real latency
- Requires network access to SIP trunks

## 🔍 Troubleshooting

### Trunk Shows "Down" But Is Actually Up

**Possible causes:**
1. Firewall blocking UDP port 5060
2. SIP provider doesn't respond to OPTIONS
3. Network latency > timeout (3 seconds)

**Solutions:**
```bash
# Test UDP connectivity
nc -u 23.239.24.12 5060

# Check firewall
sudo iptables -L -n | grep 5060

# Increase timeout in .env
MONITOR_TIMEOUT=5000
```

### DNS Resolution Fails for Twilio

**Error**: `DNS resolution failed for termination.twilio.com`

**Solution**: Use Twilio's IP addresses directly:
```json
{
  "ip": "54.172.60.0",  // Example Twilio IP
  "port": "5060"
}
```

### High Latency Readings

**Causes:**
- Geographic distance
- Network congestion
- Provider throttling

**Check network path:**
```bash
traceroute 23.239.24.12
mtr 23.239.24.12
```

## 📈 Advanced: Integration with FreeSWITCH/Asterisk

For more detailed metrics (active calls, call quality), integrate with your PBX:

### FreeSWITCH ESL
```javascript
// Add to sipMonitor.js
const ESL = require('modesl');
// Query: sofia status profile external
```

### Asterisk AMI
```javascript
// Add to sipMonitor.js  
const ami = require('asterisk-manager');
// Query: sip show peers
```

## 🔐 Security Best Practices

1. **Use HTTPS** in production (Let's Encrypt)
2. **Add authentication** to the dashboard
3. **Restrict CORS** to your domain only
4. **Use environment variables** for sensitive data
5. **Enable firewall** rules (only allow necessary ports)

## 📝 Logs

View logs:
```bash
# PM2
pm2 logs sip-dashboard

# systemd
journalctl -u sip-dashboard -f

# Direct
tail -f /var/log/sip-dashboard.log
```

## 🆘 Support

For issues:
1. Check logs for errors
2. Verify network connectivity
3. Test with simulator mode first
4. Check firewall rules

## 📚 Additional Resources

- [SIP RFC 3261](https://tools.ietf.org/html/rfc3261)
- [Twilio SIP Trunking Docs](https://www.twilio.com/docs/sip-trunking)
- [PM2 Documentation](https://pm2.keymetrics.io/)
