import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { URL } from 'node:url';
import { BadRequestException, Injectable } from '@nestjs/common';
import { WEBHOOK_MAX_RESPONSE_BYTES, WEBHOOK_TIMEOUT_MS } from '../integrations-api.constants.js';
import type { SsrfValidationResult } from '../integrations-api.types.js';

interface IpRange {
  start: bigint;
  end: bigint;
  description: string;
}

function ipv4ToBigInt(ip: string): bigint {
  return ip.split('.').reduce((acc, octet) => (acc << 8n) + BigInt(parseInt(octet, 10)), 0n);
}

function parseCidrV4(cidr: string): { start: bigint; end: bigint } {
  const [ip, bitsStr] = cidr.split('/');
  const bits = bitsStr ? parseInt(bitsStr, 10) : 32;
  const ipBig = ipv4ToBigInt(ip!);
  const mask = bits === 0 ? 0n : ((1n << BigInt(bits)) - 1n) << BigInt(32 - bits);
  const start = ipBig & mask;
  const end = start + (1n << BigInt(32 - bits)) - 1n;
  return { start, end };
}

const BLOCKED_IPV4_RANGES: IpRange[] = [
  { ...parseCidrV4('0.0.0.0/8'), description: 'Current network (RFC 1122)' },
  { ...parseCidrV4('10.0.0.0/8'), description: 'Private network (RFC 1918)' },
  { ...parseCidrV4('100.64.0.0/10'), description: 'Carrier-grade NAT (RFC 6598)' },
  { ...parseCidrV4('127.0.0.0/8'), description: 'Loopback (RFC 1122)' },
  { ...parseCidrV4('169.254.0.0/16'), description: 'Link-local / Cloud Metadata (RFC 3927)' },
  { ...parseCidrV4('172.16.0.0/12'), description: 'Private network (RFC 1918)' },
  { ...parseCidrV4('192.0.0.0/24'), description: 'IETF Protocol Assignments (RFC 6890)' },
  { ...parseCidrV4('192.0.2.0/24'), description: 'TEST-NET-1 (RFC 5737)' },
  { ...parseCidrV4('192.168.0.0/16'), description: 'Private network (RFC 1918)' },
  { ...parseCidrV4('198.18.0.0/15'), description: 'Benchmarking (RFC 2544)' },
  { ...parseCidrV4('198.51.100.0/24'), description: 'TEST-NET-2 (RFC 5737)' },
  { ...parseCidrV4('203.0.113.0/24'), description: 'TEST-NET-3 (RFC 5737)' },
  { ...parseCidrV4('224.0.0.0/4'), description: 'Multicast (RFC 5771)' },
  { ...parseCidrV4('240.0.0.0/4'), description: 'Reserved for future use (RFC 1112)' },
  { ...parseCidrV4('255.255.255.255/32'), description: 'Limited broadcast' },
];

@Injectable()
export class SsrfProtectionService {
  /**
   * Validates target URL against SSRF threats:
   * 1. Protocol check: HTTPS only (unless in test environment).
   * 2. Host check: non-empty, no localhost names.
   * 3. DNS resolution and IP range validation.
   */
  async validateUrl(targetUrl: string, allowHttpForTesting = false): Promise<SsrfValidationResult> {
    let parsed: URL;
    try {
      parsed = new URL(targetUrl);
    } catch {
      return { isAllowed: false, error: 'Malformed URL' };
    }

    // Protocol check
    const isHttps = parsed.protocol === 'https:';
    const isHttp = parsed.protocol === 'http:';
    if (!isHttps && (!isHttp || !allowHttpForTesting)) {
      return {
        isAllowed: false,
        error: `Insecure protocol '${parsed.protocol}'. Outgoing webhooks must use HTTPS.`,
      };
    }

    const hostname = parsed.hostname.toLowerCase();
    if (
      hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal')
    ) {
      return {
        isAllowed: false,
        error: `Blocked target host '${hostname}': internal hostnames are prohibited.`,
      };
    }

    // Resolve DNS (IPv4 & IPv6)
    let ip = hostname;
    if (!net.isIP(hostname)) {
      try {
        const lookupResult = await dns.lookup(hostname, { all: true });
        if (!lookupResult || lookupResult.length === 0) {
          return { isAllowed: false, error: `DNS lookup failed for host '${hostname}'` };
        }

        // Verify ALL resolved addresses to prevent split-horizon DNS tricks
        for (const record of lookupResult) {
          const check = this.checkIp(record.address);
          if (!check.isAllowed) {
            return check;
          }
        }
        ip = lookupResult[0]!.address;
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        return { isAllowed: false, error: `DNS resolution failed: ${message}` };
      }
    } else {
      const check = this.checkIp(ip);
      if (!check.isAllowed) {
        return check;
      }
    }

    return { isAllowed: true, resolvedIp: ip };
  }

  /**
   * Checks whether a specific IPv4 or IPv6 address belongs to a prohibited range.
   */
  checkIp(ip: string): SsrfValidationResult {
    const family = net.isIP(ip);
    if (!family) {
      return { isAllowed: false, error: `Invalid IP address '${ip}'` };
    }

    if (family === 4) {
      const ipBig = ipv4ToBigInt(ip);
      for (const range of BLOCKED_IPV4_RANGES) {
        if (ipBig >= range.start && ipBig <= range.end) {
          return {
            isAllowed: false,
            resolvedIp: ip,
            error: `Blocked private or link-local IPv4 range: ${range.description} (${ip})`,
          };
        }
      }
      return { isAllowed: true, resolvedIp: ip };
    }

    // IPv6 checks
    const lower = ip.toLowerCase();
    if (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fe80:') || // Link-local
      lower.startsWith('fc00:') || // Unique local
      lower.startsWith('fd00:') // Unique local
    ) {
      return {
        isAllowed: false,
        resolvedIp: ip,
        error: `Blocked private or loopback IPv6 address (${ip})`,
      };
    }

    // IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1, ::ffff:172.16.0.1)
    if (lower.startsWith('::ffff:')) {
      const mappedIpv4 = ip.slice(7);
      if (net.isIPv4(mappedIpv4)) {
        const v4Check = this.checkIp(mappedIpv4);
        if (!v4Check.isAllowed) {
          return {
            isAllowed: false,
            resolvedIp: ip,
            error: `Blocked IPv4-mapped IPv6 address pointing to restricted IPv4 range: ${v4Check.error}`,
          };
        }
      }
    }

    return { isAllowed: true, resolvedIp: ip };
  }

  /**
   * Safely dispatches an HTTP POST request to target URL with SSRF protections:
   * - DNS validation and pinning
   * - Strict timeout
   * - Enforces max response size limit (64KB)
   * - Blocks redirects to internal hosts
   */
  async safePost(
    targetUrl: string,
    headers: Record<string, string>,
    payloadJson: string,
    allowHttpForTesting = false,
  ): Promise<{ statusCode: number; responseDurationMs: number; responseBody: string }> {
    const validation = await this.validateUrl(targetUrl, allowHttpForTesting);
    if (!validation.isAllowed) {
      throw new BadRequestException(`SSRF Protection Block: ${validation.error}`);
    }

    const parsed = new URL(targetUrl);
    const isHttps = parsed.protocol === 'https:';
    const transport = isHttps ? https : http;
    const pinnedIp = validation.resolvedIp!;
    const ipFamily = net.isIP(pinnedIp);

    const startTime = Date.now();

    return new Promise((resolve, reject) => {
      const requestOptions: https.RequestOptions = {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (isHttps ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payloadJson),
          'User-Agent': 'SmartCampus-Webhook/1.0',
          Host: parsed.host,
          ...headers,
        },
        timeout: WEBHOOK_TIMEOUT_MS,
        // IP Pinning: strictly resolve socket to pre-validated IP to eliminate DNS rebinding / TOCTOU
        lookup: (_hostname, _opts, callback) => {
          callback(null, pinnedIp, ipFamily);
        },
        ...(isHttps ? { servername: parsed.hostname } : {}),
      };

      const req = transport.request(requestOptions, (res) => {
        // Reject redirect if status is 3xx to prevent redirect-based SSRF
        if (
          res.statusCode &&
          [301, 302, 303, 307, 308].includes(res.statusCode) &&
          res.headers.location
        ) {
          req.destroy();
          return reject(
            new BadRequestException(
              `SSRF Protection Block: Redirects are not permitted for webhook endpoints (${res.headers.location})`,
            ),
          );
        }

        let data = '';
        let bytesReceived = 0;

        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          bytesReceived += Buffer.byteLength(chunk);
          if (bytesReceived > WEBHOOK_MAX_RESPONSE_BYTES) {
            req.destroy();
            return reject(
              new BadRequestException(
                `Webhook response exceeded maximum limit of ${WEBHOOK_MAX_RESPONSE_BYTES} bytes`,
              ),
            );
          }
          data += chunk;
        });

        res.on('end', () => {
          const duration = Date.now() - startTime;
          resolve({
            statusCode: res.statusCode || 200,
            responseDurationMs: duration,
            responseBody: data,
          });
        });
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new BadRequestException(`Webhook request timed out after ${WEBHOOK_TIMEOUT_MS}ms`));
      });

      req.on('error', (err) => {
        reject(err);
      });

      req.write(payloadJson);
      req.end();
    });
  }
}
