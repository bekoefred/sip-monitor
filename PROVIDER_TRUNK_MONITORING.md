# Monitoring External SIP Provider Trunks

## Overview

This guide explains how to monitor the status of your **SIP trunk terminations with external providers** (Twilio, Bandwidth, Telnyx, etc.) to know if they're registered and working.

## How It Works

The dashboard monitors external provider trunks using **FreeSWITCH gateway registration status**:

```
┌─────────────────────┐
│  SIP Dashboard      │
│  172.105.154.225    │
└──────┬──────────────┘
       │
       │ ESL Query: "sofia status gateway twilio_trunk"
       ▼
┌─────────────────────┐
│  FreeSWITCH         │
│  23.239.24.12       │
│                     │
│  Gateway Status:    │
│  State: REGED ✓     │
│  Status: UP ✓       │
└──────┬──────────────┘
       │
       │ SIP REGISTER
       ▼
┌─────────────────────┐
│  Twilio SIP         │
│  termination.twilio │
│  .com               │
└─────────────────────┘
```

## Gateway States

FreeSWITCH reports these gateway states:

| State | Meaning | Dashboard Status |
|-------|---------|------------------|
| **REGED** | Registered successfully | 🟢 Up |
| **NOREG** | Not registered (no auth required) | 🟡 Lag |
| **UNREGED** | Unregistered | 🔴 Down |
| **FAILED** | Registration failed | 🔴 Down |
| **FAIL_WAIT** | Waiting to retry after failure | 🔴 Down |
| **EXPIRED** | Registration expired | 🔴 Down |
| **TRYING** | Attempting to register | 🟡 Lag |

## Configuration

### Step 1: Configure FreeSWITCH Gateway

Your FreeSWITCH should already have gateways configured for external providers.

Example: `/etc/freeswitch/sip_profiles/external/twilio.xml`

```xml
<include>
  <gateway name="twilio_trunk">
    <param name="username" value="+1234567890"/>
    <param name="password" value="your_auth_token"/>
    <param name="realm" value="sip.twilio.com"/>
    <param name="proxy" value="sip.twilio.com"/>
    <param name="register" value="true"/>
    <param name="retry-seconds" value="30"/>
    <param name="expire-seconds" value="600"/>
    <param name="ping" value="25"/>
  </gateway>
</include>
```

**Key parameter**: `register="true"` - This makes FreeSWITCH register with the provider.

### Step 2: Verify Gateway is Registered

Check gateway status in FreeSWITCH:

```bash
fs_cli -x "sofia status gateway twilio_trunk"
```

Expected output:
```
Gateway twilio_trunk
================================================================================
Scheme: Digest
Realm: sip.twilio.com
Username: +1234567890
...
State: REGED
Status: UP
CallsIN: 0
CallsOUT: 0
```

**Important**: Look for `State: REGED` and `Status: UP`

### Step 3: Configure Dashboard

Add the gateway to `trunks.json`:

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

**Key fields**:
- `gatewayName`: Must match the gateway name in FreeSWITCH
- `eslPort`: FreeSWITCH Event Socket port
- `eslPassword`: ESL password

### Step 4: Start Dashboard

```bash
# Set to real monitoring mode
echo "MONITOR_MODE=real" > .env

# Start dashboard
npm run dev
```

## What Gets Monitored

For each trunk with a `gatewayName`, the dashboard checks:

1. **SIP Connectivity** (UDP 5060)
   - Sends SIP OPTIONS to FreeSWITCH
   - Measures latency

2. **Gateway Registration** (ESL)
   - Queries: `sofia status gateway <name>`
   - Checks if `State: REGED`
   - Verifies `Status: UP`

3. **Active Calls** (ESL)
   - Queries calls on this gateway
   - Shows inbound + outbound calls

## Status Logic

The dashboard determines trunk status using this logic:

```javascript
if (gateway.state === 'REGED' && gateway.status === 'UP') {
    status = 'Up';
} else if (gateway.state === 'TRYING' || gateway.state === 'NOREG') {
    status = 'Lag';
} else {
    status = 'Down';
}
```

## Example Configurations

### Twilio SIP Trunk

**FreeSWITCH Gateway** (`/etc/freeswitch/sip_profiles/external/twilio.xml`):
```xml
<gateway name="twilio_trunk">
  <param name="username" value="+15551234567"/>
  <param name="password" value="your_auth_token"/>
  <param name="realm" value="sip.twilio.com"/>
  <param name="proxy" value="sip.twilio.com"/>
  <param name="register" value="true"/>
  <param name="retry-seconds" value="30"/>
  <param name="expire-seconds" value="600"/>
</gateway>
```

**Dashboard Config** (`trunks.json`):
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

### Bandwidth SIP Trunk

**FreeSWITCH Gateway**:
```xml
<gateway name="bandwidth_trunk">
  <param name="username" value="your_username"/>
  <param name="password" value="your_password"/>
  <param name="realm" value="sip.bandwidth.com"/>
  <param name="proxy" value="sip.bandwidth.com"/>
  <param name="register" value="true"/>
</gateway>
```

**Dashboard Config**:
```json
{
  "id": "trunk_bandwidth",
  "name": "Bandwidth SIP",
  "provider": "Bandwidth",
  "ip": "23.239.24.12",
  "port": "5060",
  "eslPort": 8021,
  "eslPassword": "CL1vr_Is_Gr8",
  "gatewayName": "bandwidth_trunk"
}
```

### Non-Registered Trunk (IP Authentication)

Some providers use IP authentication instead of registration (e.g., some Twilio configurations):

**FreeSWITCH Gateway**:
```xml
<gateway name="twilio_ip_auth">
  <param name="realm" value="sip.twilio.com"/>
  <param name="proxy" value="sip.twilio.com"/>
  <param name="register" value="false"/>
  <param name="ping" value="25"/>
</gateway>
```

**Dashboard Config**:
```json
{
  "id": "trunk_twilio_ip",
  "name": "Twilio IP Auth",
  "provider": "Twilio",
  "ip": "23.239.24.12",
  "port": "5060",
  "eslPort": 8021,
  "eslPassword": "CL1vr_Is_Gr8",
  "gatewayName": "twilio_ip_auth"
}
```

**Note**: For non-registered trunks, the state will be `NOREG` which the dashboard treats as "Up" if the gateway is responding to pings.

## Troubleshooting

### Dashboard Shows "Down" But Gateway is Registered

**Check FreeSWITCH**:
```bash
fs_cli -x "sofia status gateway twilio_trunk"
```

If it shows `State: REGED`, but dashboard shows Down:

1. **Check ESL connection**:
   ```bash
   telnet 23.239.24.12 8021
   auth YOUR_PASSWORD
   api sofia status gateway twilio_trunk
   ```

2. **Check gateway name matches**:
   - Gateway name in FreeSWITCH
   - `gatewayName` in `trunks.json`
   - Names are case-sensitive!

3. **Check dashboard logs**:
   ```bash
   # Look for ESL errors
   npm run dev
   ```

### Gateway Shows "FAILED" or "UNREGED"

**Common causes**:

1. **Wrong credentials**:
   - Check username/password in gateway config
   - Verify with provider

2. **Network issues**:
   - Firewall blocking outbound SIP (UDP 5060)
   - DNS resolution failing

3. **Provider issues**:
   - Provider's SIP server is down
   - Account suspended
   - IP not whitelisted

**Debug**:
```bash
# Check FreeSWITCH logs
tail -f /var/log/freeswitch/freeswitch.log | grep twilio_trunk

# Enable SIP trace
fs_cli -x "sofia global siptrace on"
fs_cli -x "sofia profile external restart"
```

### Gateway Flapping (Up/Down/Up)

**Causes**:
- Network instability
- Provider throttling registrations
- Firewall dropping packets

**Solutions**:
1. Increase retry interval:
   ```xml
   <param name="retry-seconds" value="60"/>
   ```

2. Increase expire time:
   ```xml
   <param name="expire-seconds" value="1800"/>
   ```

3. Check network path:
   ```bash
   mtr sip.twilio.com
   ```

## Advanced: Multiple Gateways per Provider

You can monitor multiple gateways for the same provider (e.g., different regions):

```json
[
  {
    "id": "trunk_twilio_us_east",
    "name": "Twilio US East",
    "provider": "Twilio",
    "ip": "23.239.24.12",
    "port": "5060",
    "eslPort": 8021,
    "eslPassword": "CL1vr_Is_Gr8",
    "gatewayName": "twilio_us_east"
  },
  {
    "id": "trunk_twilio_us_west",
    "name": "Twilio US West",
    "provider": "Twilio",
    "ip": "23.239.24.12",
    "port": "5060",
    "eslPort": 8021,
    "eslPassword": "CL1vr_Is_Gr8",
    "gatewayName": "twilio_us_west"
  }
]
```

## Monitoring Without FreeSWITCH

If you want to monitor provider trunks **directly** (without FreeSWITCH):

### Option 1: SIP OPTIONS to Provider

**Pros**: Simple, no FreeSWITCH needed
**Cons**: Only checks if provider is reachable, not if your account is working

**Config**:
```json
{
  "id": "trunk_twilio_direct",
  "name": "Twilio Direct",
  "provider": "Twilio",
  "ip": "termination.twilio.com",
  "port": "5060"
}
```

### Option 2: Provider APIs

Use provider-specific APIs:

**Twilio**:
```bash
curl -u ACCOUNT_SID:AUTH_TOKEN \
  https://api.twilio.com/2010-04-01/Accounts/ACCOUNT_SID/SIP/Trunks.json
```

**Bandwidth**:
```bash
curl -u USERNAME:PASSWORD \
  https://dashboard.bandwidth.com/api/accounts/ACCOUNT_ID/sippeers
```

## Best Practices

1. **Use registration when possible**: More reliable than IP auth
2. **Monitor multiple providers**: Don't rely on single trunk
3. **Set up alerts**: Get notified when trunks go down
4. **Check regularly**: Every 5-10 seconds is reasonable
5. **Keep credentials secure**: Use environment variables

## Summary

To monitor external provider trunks:

1. ✅ Configure FreeSWITCH gateways with `register="true"`
2. ✅ Verify gateways are registered (`sofia status gateway`)
3. ✅ Add `gatewayName` to dashboard `trunks.json`
4. ✅ Enable ESL access (`eslPort`, `eslPassword`)
5. ✅ Start dashboard with `MONITOR_MODE=real`

The dashboard will now show real-time status of your provider trunk registrations! 🎉
