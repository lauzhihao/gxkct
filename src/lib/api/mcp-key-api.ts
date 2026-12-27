import { HttpAdapter } from "./http-adapter"
import type { ApiResponse } from "./types"

export type McpApiKeyStatus = "none" | "active" | "expired" | "revoked"

export interface McpApiKeyStatusVO {
  hasActiveKey: boolean
  status: McpApiKeyStatus
  keyPrefix: string | null
  expiresAt: string | null
  lastUsedAt: string | null
  createdAt: string | null
  ttlDays: number
}

export interface McpApiKeyIssuedVO extends McpApiKeyStatusVO {
  apiKey: string
}

/**
 * 个人只读 MCP API Key 管理接口
 * 对应后端 McpApiKeyController (/api/v5/mcp-api-key)
 */
export class McpKeyApi {
  private http = new HttpAdapter()

  /** GET /api/v5/mcp-api-key */
  getStatus(): Promise<ApiResponse<McpApiKeyStatusVO | null>> {
    return this.http.get<McpApiKeyStatusVO>("/api/v5/mcp-api-key")
  }

  /** POST /api/v5/mcp-api-key */
  issueOrRotate(): Promise<ApiResponse<McpApiKeyIssuedVO | null>> {
    return this.http.post<McpApiKeyIssuedVO>("/api/v5/mcp-api-key")
  }

  /** DELETE /api/v5/mcp-api-key */
  revoke(): Promise<ApiResponse<McpApiKeyStatusVO | null>> {
    return this.http.delete<McpApiKeyStatusVO>("/api/v5/mcp-api-key")
  }
}

export const mcpKeyApi = new McpKeyApi()
