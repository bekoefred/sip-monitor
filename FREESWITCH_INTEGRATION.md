# FreeSWITCH Integration Guide for Active Call Metrics

## Overview

To get **active call counts** on your SIP trunks, the dashboard needs to query FreeSWITCH's Event Socket Layer (ESL). This guide shows you how to configure both FreeSWITCH and the dashboard.

## Architecture

```
┌─────────────────────┐
│  SIP Dashboard      │
│  172.105.154.225    │
└──────┬──────────────┘
       │
       ├─── UDP 5060 ───► SIP OPTIONS (availability check)
       │
       └─── TCP 8021 ───► ESL Connection (call metrics)
                          ▼
                    ┌─────────────────┐
                    │  FreeSWITCH     │
                    │  23.239.24.12   │
                    │                 │
                    │  Port 5060: SIP │
                    │  Port 8021: ESL │
                    └─────────────────┘
```

## Step 1: Configure FreeSWITCH Event Socket

### 1.1 Enable Event Socket Layer (ESL)

Edit `/etc/freeswitch/autoload_configs/event_socket.conf.xml`:

```xml
<configuration name="event_socket.conf" description="Socket Client">
  <settings>
    <param name="nat-map" value="false"/>
    <param name="listen-ip" value="0.0.0.0"/>
    <param name="listen-port" value="8021"/>
    <param name="password" value="YOUR_SECURE_PASSWORD"/>
    
    <!-- Optional: Restrict to dashboard IP only -->
    <param name="apply-inbound-acl" value="dashboard"/>
  </settings>
</configuration>
```

**Security Note**: Change `YOUR_SECURE_PASSWORD` to a strong password!

### 1.2 Configure ACL (Optional but Recommended)

Edit `/etc/freeswitch/autoload_configs/acl.conf.xml`:

```xml
<list name="dashboard" default="deny">
  <node type="allow" cidr="172.105.154.225/32"/>
</list>
```

### 1.3 Reload Configuration

```bash
fs_cli -x "reloadxml"
fs_cli -x "reload mod_event_socket"
```

### 1.4 Verify ESL is Running

```bash
# Check if port 8021 is listening
netstat -tlnp | grep 8021

# Test connection
telnet localhost 8021
```

You should see:
```
Content-Type: auth/request
```

## Step 2: Configure Firewall

### On FreeSWITCH Server (23.239.24.12)

Allow dashboard to connect to ESL:

```bash
# iptables
sudo iptables -A INPUT -p tcp --dport 8021 -s 172.105.154.225 -j ACCEPT

# UFW
sudo ufw allow from 172.105.154.225 to any port 8021 proto tcp

# AWS Security Group
# Add inbound rule: TCP 8021 from 172.105.154.225/32
```

## Step 3: Update Dashboard Configuration

### 3.1 Update trunks.json

Add ESL configuration to your trunks:

```json
[
  {
    "id": "trunk_voice_server",
    "name": "Voice Server",
    "provider": "Internal",
    "ip": "23.239.24.12",
    "port": "5060",
    "status": "Unknown",
    
    "eslPort": 8021,
    "eslPassword": "YOUR_SECURE_PASSWORD",
    "gatewayName": "twilio_trunk"
  }
]
```

**Configuration Fields**:
- `eslPort`: FreeSWITCH ESL port (default: 8021)
- `eslPassword`: Password from event_socket.conf.xml
- `gatewayName`: (Optional) Name of the gateway to filter calls. If omitted, shows total calls.

### 3.2 Find Your Gateway Name

To get the gateway name from FreeSWITCH:

```bash
fs_cli -x "sofia status gateway"
```

Output example:
```
Gateway                 Status    Profile
twilio_trunk            UP        external
bandwidth_trunk         UP        external
```

Use the gateway name (e.g., `twilio_trunk`) in your trunk configuration.

## Step 4: Test the Integration

### 4.1 Test ESL Connection Manually

```bash
# Connect to ESL
telnet 23.239.24.12 8021

# You'll see: Content-Type: auth/request
# Type:
auth YOUR_SECURE_PASSWORD

# You'll see: Reply-Text: +OK accepted
# Now query calls:
api show calls count

# Or for specific gateway:
api show calls as json where gateway_name = twilio_trunk
```

### 4.2 Start Dashboard with Real Monitoring

Update `.env`:
```env
MONITOR_MODE=real
PORT=3001
MONITOR_INTERVAL=5000
MONITOR_TIMEOUT=3000
```

Restart the dashboard:
```bash
npm run dev
```

Check logs for:
```
🔍 Starting Real SIP Monitor...
```

## How It Works

### Call Count Query Process

1. **Every 5 seconds** (configurable):
   - Dashboard sends SIP OPTIONS to check trunk availability
   - Dashboard connects to ESL on port 8021
   - Authenticates with password
   - Sends command: `api show calls as json where gateway_name = twilio_trunk`
   - Parses response to get active call count
   - Updates dashboard in real-time via WebSocket

### ESL Commands Used

**Total calls on server**:
```
api show calls count
```

**Calls on specific gateway**:
```
api show calls as json where gateway_name = twilio_trunk
```

**Calls on specific profile**:
```
api show calls as json where sip_profile_name = external
```

## Example Trunk Configurations

### Internal FreeSWITCH Server
```json
{
  "id": "trunk_internal",
  "name": "Internal Voice Server",
  "provider": "FreeSWITCH",
  "ip": "23.239.24.12",
  "port": "5060",
  "eslPort": 8021,
  "eslPassword": "CL1vr_Is_Gr8",
  "gatewayName": null
}
```
*Shows total calls on the server*

### Twilio Gateway
```json
{
  "id": "trunk_twilio",
  "name": "Twilio US East",
  "provider": "Twilio",
  "ip": "23.239.24.12",
  "port": "5060",
  "eslPort": 8021,
  "eslPassword": "CL1vr_Is_Gr8",
  "gatewayName": "twilio_trunk"
}
```
*Shows only calls going through Twilio gateway*

### External SIP Provider (No ESL)
```json
{
  "id": "trunk_bandwidth",
  "name": "Bandwidth SIP",
  "provider": "Bandwidth",
  "ip": "sip.bandwidth.com",
  "port": "5060"
}
```
*Only shows Up/Down status, no call metrics*

## Troubleshooting

### Dashboard Shows 0 Calls But Calls Are Active

**Check**:
1. ESL connection is working:
   ```bash
   telnet 23.239.24.12 8021
   auth YOUR_PASSWORD
   api show calls count
   ```

2. Gateway name is correct:
   ```bash
   fs_cli -x "sofia status gateway"
   ```

3. Firewall allows TCP 8021 from dashboard IP

4. Check dashboard logs for ESL errors

### "ESL Connection Timeout" Error

**Causes**:
- Firewall blocking port 8021
- Wrong ESL password
- FreeSWITCH ESL not running

**Solutions**:
```bash
# Check if ESL is listening
netstat -tlnp | grep 8021

# Check FreeSWITCH logs
tail -f /var/log/freeswitch/freeswitch.log | grep event_socket

# Test from dashboard server
telnet 23.239.24.12 8021
```

### "Authentication Failed" Error

**Solution**: Verify password in both:
- `/etc/freeswitch/autoload_configs/event_socket.conf.xml`
- `trunks.json` in dashboard

### High CPU Usage

If querying calls every 5 seconds causes CPU issues:

1. Increase interval in `.env`:
   ```env
   MONITOR_INTERVAL=10000  # 10 seconds
   ```

2. Use `show calls count` instead of JSON format (faster)

## Security Best Practices

1. **Use Strong ESL Password**:
   ```bash
   # Generate random password
   openssl rand -base64 32
   ```

2. **Restrict ESL Access**:
   - Use ACL to allow only dashboard IP
   - Use firewall rules
   - Don't expose port 8021 to internet

3. **Use VPN** (Recommended):
   - Put dashboard and FreeSWITCH on same VPN
   - Only allow ESL on VPN interface

4. **Monitor ESL Connections**:
   ```bash
   fs_cli -x "show channels"
   ```

## Alternative: HTTP API

If you prefer HTTP over ESL, you can use FreeSWITCH's XML-RPC:

### Enable mod_xml_rpc

Edit `/etc/freeswitch/autoload_configs/xml_rpc.conf.xml`:
```xml
<configuration name="xml_rpc.conf" description="XML RPC">
  <settings>
    <param name="http-port" value="8080"/>
    <param name="auth-realm" value="freeswitch"/>
    <param name="auth-user" value="admin"/>
    <param name="auth-pass" value="YOUR_PASSWORD"/>
  </settings>
</configuration>
```

Then query via HTTP:
```bash
curl -u admin:YOUR_PASSWORD \
  "http://23.239.24.12:8080/api/show?calls%20count"
```

## Performance Considerations

- **ESL is lightweight**: Minimal impact on FreeSWITCH
- **Query frequency**: 5-10 seconds is reasonable
- **Multiple trunks**: Each trunk gets its own ESL connection
- **Connection pooling**: Connections are reused when possible

## Next Steps

1. Configure FreeSWITCH ESL
2. Update firewall rules
3. Add ESL credentials to `trunks.json`
4. Restart dashboard with `MONITOR_MODE=real`
5. Monitor dashboard for call counts

---

**Need Help?** Check FreeSWITCH logs and dashboard console for detailed error messages.
