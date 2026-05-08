# @carely/1c-mcp

Read-only MCP server for 1C OData.

Configure with `.env` or environment variables from the repository `.env.example`.

## Attachment Bytes

`onec_get_attachment_content` and `onec_download_attachment` try OData stream reads first. If `ONEC_ATTACHMENT_HTTP_BASE_URL` is set, they then call that read-only 1C HTTP service as:

```text
GET <ONEC_ATTACHMENT_HTTP_BASE_URL>?entitySet=<entitySet>&key=<Ref_Key>&streamField=<streamField>&maxBytes=<maxBytes>
```

For composite keys, the client sends `keyFields=<json>` instead of `key`. The request reuses the configured 1C Basic auth credentials and expects raw attachment bytes in the response body.
