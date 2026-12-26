import { lookup } from "node:dns/promises";
import { ToolIpAddress } from "@tyforge/tools/ip-address.tool";

export class ToolNetworkSecurity {
  static isPrivateIp(ip: string): boolean {
    return ToolIpAddress.isPrivate(ip);
  }

  static async resolveAndValidate(
    hostname: string,
  ): Promise<{ valid: boolean; ip: string }> {
    // Localhost is exempt — development only
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return { valid: true, ip: hostname };
    }
    try {
      const result = await lookup(hostname);
      if (ToolNetworkSecurity.isPrivateIp(result.address)) {
        return { valid: false, ip: result.address };
      }
      return { valid: true, ip: result.address };
    } catch {
      return { valid: false, ip: "" };
    }
  }
}
