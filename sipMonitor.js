const EventEmitter = require('events');
const dgram = require('dgram');
const dns = require('dns').promises;

/**
 * Real SIP Monitor using SIP OPTIONS ping
 * Monitors SIP trunk availability and latency
 */
class SipMonitor extends EventEmitter {
    constructor(trunks, options = {}) {
        super();
        this.trunks = trunks;
        this.running = false;
        this.interval = options.interval || 5000; // Default 5 seconds
        this.timeout = options.timeout || 3000; // Default 3 second timeout
        this.userAgent = options.userAgent || 'SIP-Dashboard-Monitor/1.0';
        this.monitoringIntervals = new Map();
    }

    async start() {
        this.running = true;
        console.log('Starting SIP Monitor...');

        // Start monitoring each trunk
        for (const trunk of this.trunks) {
            this.startMonitoringTrunk(trunk);
        }
    }

    stop() {
        this.running = false;
        console.log('Stopping SIP Monitor...');

        // Clear all monitoring intervals
        for (const [trunkId, intervalId] of this.monitoringIntervals) {
            clearInterval(intervalId);
        }
        this.monitoringIntervals.clear();
    }

    startMonitoringTrunk(trunk) {
        // Initial check
        this.checkTrunk(trunk);

        // Schedule periodic checks
        const intervalId = setInterval(() => {
            this.checkTrunk(trunk);
        }, this.interval);

        this.monitoringIntervals.set(trunk.id, intervalId);
    }

    async checkTrunk(trunk) {
        try {
            // Resolve hostname to IP if needed
            let targetIp = trunk.ip;
            if (!this.isValidIP(trunk.ip)) {
                try {
                    const addresses = await dns.resolve4(trunk.ip);
                    targetIp = addresses[0];
                } catch (dnsError) {
                    console.error(`DNS resolution failed for ${trunk.ip}:`, dnsError.message);
                    this.emitUpdate(trunk.id, {
                        type: 'status',
                        value: 'Down',
                        latency: 'N/A',
                        error: 'DNS resolution failed'
                    });
                    return;
                }
            }

            const startTime = Date.now();
            const result = await this.sendOptionsRequest(targetIp, trunk.port);
            const latency = Date.now() - startTime;

            if (result.success) {
                // Determine status based on latency
                let status = 'Up';
                if (latency > 150) {
                    status = 'Lag';
                }

                this.emitUpdate(trunk.id, {
                    type: 'status',
                    value: status,
                    latency: `${latency}ms`,
                    responseCode: result.code
                });
            } else {
                this.emitUpdate(trunk.id, {
                    type: 'status',
                    value: 'Down',
                    latency: 'N/A',
                    error: result.error
                });
            }
        } catch (error) {
            console.error(`Error checking trunk ${trunk.name}:`, error.message);
            this.emitUpdate(trunk.id, {
                type: 'status',
                value: 'Down',
                latency: 'N/A',
                error: error.message
            });
        }
    }

    sendOptionsRequest(ip, port) {
        return new Promise((resolve) => {
            const socket = dgram.createSocket('udp4');
            const callId = this.generateCallId();
            const branch = this.generateBranch();

            // Build SIP OPTIONS request
            const sipRequest = this.buildOptionsRequest(ip, port, callId, branch);

            let timeoutId;
            let resolved = false;

            // Set timeout
            timeoutId = setTimeout(() => {
                if (!resolved) {
                    resolved = true;
                    socket.close();
                    resolve({ success: false, error: 'Timeout' });
                }
            }, this.timeout);

            // Handle response
            socket.on('message', (msg) => {
                if (!resolved) {
                    resolved = true;
                    clearTimeout(timeoutId);
                    socket.close();

                    const response = msg.toString();
                    const statusLine = response.split('\r\n')[0];
                    const statusCode = parseInt(statusLine.split(' ')[1]);

                    // SIP 200 OK or other 2xx responses indicate success
                    if (statusCode >= 200 && statusCode < 300) {
                        resolve({ success: true, code: statusCode });
                    } else {
                        resolve({ success: false, error: `SIP ${statusCode}` });
                    }
                }
            });

            socket.on('error', (err) => {
                if (!resolved) {
                    resolved = true;
                    clearTimeout(timeoutId);
                    socket.close();
                    resolve({ success: false, error: err.message });
                }
            });

            // Send the request
            try {
                socket.send(sipRequest, port, ip);
            } catch (err) {
                if (!resolved) {
                    resolved = true;
                    clearTimeout(timeoutId);
                    socket.close();
                    resolve({ success: false, error: err.message });
                }
            }
        });
    }

    buildOptionsRequest(ip, port, callId, branch) {
        const fromTag = this.generateTag();
        const cseq = Math.floor(Math.random() * 10000);

        return [
            `OPTIONS sip:${ip}:${port} SIP/2.0`,
            `Via: SIP/2.0/UDP ${this.getLocalIP()}:5060;branch=${branch}`,
            `Max-Forwards: 70`,
            `To: <sip:${ip}:${port}>`,
            `From: <sip:monitor@dashboard>;tag=${fromTag}`,
            `Call-ID: ${callId}`,
            `CSeq: ${cseq} OPTIONS`,
            `Contact: <sip:monitor@${this.getLocalIP()}:5060>`,
            `Accept: application/sdp`,
            `User-Agent: ${this.userAgent}`,
            `Content-Length: 0`,
            '',
            ''
        ].join('\r\n');
    }

    emitUpdate(trunkId, data) {
        this.emit('update', {
            trunkId,
            ...data,
            timestamp: new Date().toISOString()
        });
    }

    updateTrunks(newTrunks) {
        // Stop monitoring removed trunks
        const newTrunkIds = new Set(newTrunks.map(t => t.id));
        for (const [trunkId, intervalId] of this.monitoringIntervals) {
            if (!newTrunkIds.has(trunkId)) {
                clearInterval(intervalId);
                this.monitoringIntervals.delete(trunkId);
            }
        }

        // Start monitoring new trunks
        const existingTrunkIds = new Set(this.trunks.map(t => t.id));
        for (const trunk of newTrunks) {
            if (!existingTrunkIds.has(trunk.id)) {
                this.startMonitoringTrunk(trunk);
            }
        }

        this.trunks = newTrunks;
    }

    // Utility functions
    generateCallId() {
        return `${Date.now()}-${Math.random().toString(36).substring(7)}@dashboard`;
    }

    generateBranch() {
        return `z9hG4bK-${Math.random().toString(36).substring(7)}`;
    }

    generateTag() {
        return Math.random().toString(36).substring(7);
    }

    getLocalIP() {
        const { networkInterfaces } = require('os');
        const nets = networkInterfaces();

        for (const name of Object.keys(nets)) {
            for (const net of nets[name]) {
                // Skip internal and non-IPv4 addresses
                if (net.family === 'IPv4' && !net.internal) {
                    return net.address;
                }
            }
        }

        return '127.0.0.1';
    }

    isValidIP(str) {
        const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/;
        return ipv4Regex.test(str);
    }
}

module.exports = SipMonitor;
